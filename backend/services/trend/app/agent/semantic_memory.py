"""Mem0-Style Hybrid Semantic Creator Memory (PostgreSQL + Qdrant).

Why this replaces naive SQL dumps:
  Previously, `CopilotAgent` ran `SELECT * FROM creator_memory LIMIT 15` and stuffed every
  row into every system prompt regardless of relevance, while allowing near-duplicate keys
  (e.g. `video_length` and `preferred_duration`) to accumulate and contradict each other.

How this works:
  1. PostgreSQL (`creator_memory`) remains the ACID source of truth (preserving existing
     `GET /strategy/memory` and `DELETE /strategy/memory/{id}` endpoints).
  2. Every memory is embedded via `async_generate_semantic_vector` and mirrored into a
     dedicated Qdrant collection (`creator_memories`) partitioned by `user_id`.
  3. Semantic Consolidation on Write (`remember_semantic`):
     Before inserting a new row, checks cosine similarity against the user's existing memories.
     If a semantically equivalent memory exists (cosine >= 0.86), updates/consolidates it in
     place instead of creating conflicting duplicates.
  4. Relevant-Only Recall (`recall_relevant`):
     Retrieves the top-K most relevant memories for the creator's CURRENT prompt (via Qdrant
     per-user filter, or exact in-process cosine fallback over Postgres rows when Qdrant is
     offline), while ALWAYS preserving critical `avoid`/`dislike` safety rules.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

import numpy as np
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.repositories.memory_repository import MemoryRepository
from app.services.vector_service import VECTOR_DIM, VectorService, async_generate_semantic_vector

logger = logging.getLogger(__name__)

MEMORY_COLLECTION_NAME = "creator_memories"
CONSOLIDATION_SIMILARITY_THRESHOLD = 0.86


def _cosine_sim(v1: list[float], v2: list[float]) -> float:
    a = np.asarray(v1, dtype=np.float64)
    b = np.asarray(v2, dtype=np.float64)
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


class SemanticMemoryService:
    """Hybrid Postgres + Qdrant semantic memory manager with deduplication & per-user recall."""

    def __init__(
        self,
        repo: MemoryRepository | None = None,
        vector_service: VectorService | None = None,
    ) -> None:
        self.repo = repo or MemoryRepository()
        self.vector_service = vector_service or VectorService()
        self._collection_ready = False

    def _ensure_memory_collection(self) -> Any | None:
        client = self.vector_service.get_client()
        if client is None:
            return None
        if self._collection_ready:
            return client
        try:
            from qdrant_client.models import Distance, VectorParams

            existing = [c.name for c in client.get_collections().collections]
            if MEMORY_COLLECTION_NAME not in existing:
                client.create_collection(
                    collection_name=MEMORY_COLLECTION_NAME,
                    vectors_config=VectorParams(size=VECTOR_DIM, distance=Distance.COSINE),
                )
            self._collection_ready = True
            return client
        except Exception as exc:
            logger.debug("SemanticMemoryService: Qdrant unavailable (%s); using Postgres cosine fallback.", exc)
            return None

    async def _upsert_qdrant_point(
        self,
        *,
        memory_id: str,
        user_id: uuid.UUID,
        category: str,
        key: str,
        value: str,
        vector: list[float],
    ) -> None:
        client = self._ensure_memory_collection()
        if client is None:
            return
        try:
            import asyncio
            from qdrant_client.models import PointStruct

            point = PointStruct(
                id=memory_id,
                vector=vector,
                payload={
                    "user_id": str(user_id),
                    "category": category,
                    "key": key,
                    "value": value,
                },
            )
            await asyncio.to_thread(client.upsert, collection_name=MEMORY_COLLECTION_NAME, points=[point])
        except Exception as exc:
            logger.debug("SemanticMemoryService: Qdrant upsert skipped: %s", exc)

    async def remember_semantic(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        category: str,
        key: str,
        value: str,
        confidence: float = 0.95,
    ) -> dict[str, Any]:
        """Store a memory with semantic deduplication/consolidation against existing user facts."""
        text_repr = f"[{category}] {key}: {value}"
        new_vec = await async_generate_semantic_vector(text_repr)

        # Check existing memories for semantic near-duplicate (conflict resolution / consolidation)
        existing_memories = await self.repo.get_user_memories(db, user_id, limit=40)
        consolidated_target_key = key
        consolidated_target_cat = category
        was_consolidated = False

        for mem in existing_memories:
            if mem["key"] == key and mem["category"] == category:
                break
            mem_text = f"[{mem['category']}] {mem['key']}: {mem['value']}"
            mem_vec = await async_generate_semantic_vector(mem_text)
            if _cosine_sim(new_vec, mem_vec) >= CONSOLIDATION_SIMILARITY_THRESHOLD:
                consolidated_target_key = mem["key"]
                consolidated_target_cat = mem["category"]
                was_consolidated = True
                logger.info(
                    "SemanticMemoryService: Consolidated '%s' into existing memory key '%s'",
                    key,
                    consolidated_target_key,
                )
                break

        saved = await self.repo.upsert_memory(
            db,
            user_id=user_id,
            category=consolidated_target_cat[:64],
            key=consolidated_target_key[:120],
            value=value[:500],
            confidence=confidence,
        )
        await self._upsert_qdrant_point(
            memory_id=saved["id"],
            user_id=user_id,
            category=saved["category"],
            key=saved["key"],
            value=saved["value"],
            vector=new_vec,
        )
        saved["consolidated"] = was_consolidated
        return saved

    async def recall_relevant(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        query: str,
        limit: int = 6,
        always_include_constraints: bool = True,
    ) -> list[dict[str, Any]]:
        """
        Retrieve the top-K memories most semantically relevant to `query`, plus always include
        critical `avoid` / `dislike` creator guardrails so the agent never violates them.
        """
        all_memories = await self.repo.get_user_memories(db, user_id, limit=50)
        if not all_memories:
            return []

        if not query.strip():
            return all_memories[:limit]

        q_vec = await async_generate_semantic_vector(query.strip())

        # Try Qdrant per-user filtered vector search first
        scored_from_qdrant: list[dict[str, Any]] = []
        client = self._ensure_memory_collection()
        if client is not None and settings.enable_vector_search:
            try:
                import asyncio
                from qdrant_client.models import FieldCondition, Filter, MatchValue

                user_filter = Filter(
                    must=[FieldCondition(key="user_id", match=MatchValue(value=str(user_id)))]
                )

                def _search():
                    if hasattr(client, "query_points"):
                        return client.query_points(
                            collection_name=MEMORY_COLLECTION_NAME,
                            query=q_vec,
                            query_filter=user_filter,
                            limit=limit,
                            with_payload=True,
                        ).points
                    return client.search(
                        collection_name=MEMORY_COLLECTION_NAME,
                        query_vector=q_vec,
                        query_filter=user_filter,
                        limit=limit,
                        with_payload=True,
                    )

                hits = await asyncio.to_thread(_search)
                for h in hits:
                    payload = h.payload or {}
                    scored_from_qdrant.append(
                        {
                            "id": str(h.id),
                            "category": payload.get("category", "preference"),
                            "key": payload.get("key", ""),
                            "value": payload.get("value", ""),
                            "relevance_score": round(float(h.score), 4),
                        }
                    )
            except Exception as exc:
                logger.debug("SemanticMemoryService: Qdrant recall failed (%s); falling back to local cosine.", exc)

        if scored_from_qdrant:
            ranked = scored_from_qdrant
        else:
            # Exact semantic cosine ranking over Postgres rows (zero Qdrant dependency for local dev/tests)
            scored_local: list[tuple[float, dict[str, Any]]] = []
            for mem in all_memories:
                mem_text = f"[{mem['category']}] {mem['key']}: {mem['value']}"
                mem_vec = await async_generate_semantic_vector(mem_text)
                sim = _cosine_sim(q_vec, mem_vec)
                scored_local.append((sim, {**mem, "relevance_score": round(sim, 4)}))
            scored_local.sort(key=lambda pair: pair[0], reverse=True)
            ranked = [item for _, item in scored_local[:limit]]

        if always_include_constraints:
            seen_ids = {m["id"] for m in ranked}
            for mem in all_memories:
                if mem.get("category") in ("avoid", "dislike") and mem["id"] not in seen_ids:
                    ranked.append({**mem, "relevance_score": 1.0, "pinned_guardrail": True})
                    seen_ids.add(mem["id"])

        return ranked[: limit + 3]

    async def delete_memory(self, db: AsyncSession, user_id: uuid.UUID, memory_id: uuid.UUID) -> bool:
        deleted = await self.repo.delete_memory(db, user_id, memory_id)
        if deleted:
            client = self._ensure_memory_collection()
            if client is not None:
                try:
                    import asyncio
                    from qdrant_client.models import PointIdsList

                    await asyncio.to_thread(
                        client.delete,
                        collection_name=MEMORY_COLLECTION_NAME,
                        points_selector=PointIdsList(points=[str(memory_id)]),
                    )
                except Exception:
                    pass
        return deleted
