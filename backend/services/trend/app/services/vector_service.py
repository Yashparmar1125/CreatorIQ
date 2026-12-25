"""Qdrant Vector DB & Multilingual Hybrid Retrieval Service (Dense + BM25 + RRF).

Phase 3 Upgrades:
  1. Multilingual Embeddings:
     - Defaults to `intfloat/multilingual-e5-small` (384-dim, 100 languages including Hindi,
       Hinglish, Tamil, Telugu, Spanish, Japanese) — configurable via `EMBEDDING_MODEL` (e.g.
       `BAAI/bge-m3` with `EMBEDDING_DIM=1024`).
     - Handles E5 `query:` / `passage:` prefixes automatically for peak cosine precision.
     - Falls back gracefully to cached `all-MiniLM-L6-v2` or Unicode-aware char-trigram + token
       projection when offline (preserving cross-script Hinglish/Devanagari matching in local tests).
  2. True Hybrid Retrieval (Dense Semantic + Sparse BM25 + Reciprocal Rank Fusion):
     - `BM25Scorer` scores exact lexical matches (brand names, tickers like 'Suzlon', version
       numbers like 'Claude 4', Hindi/Hinglish terms) where pure dense embeddings blur details.
     - `hybrid_rrf_rank()` fuses Dense cosine rankings + BM25 rankings using standard
       Reciprocal Rank Fusion: RRF(d) = w_dense / (k + r_dense) + w_bm25 / (k + r_bm25), k=60.
  3. Non-Blocking Async API:
     - All CPU-bound encoding & Qdrant I/O have `async_*` wrappers using `asyncio.to_thread()`.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import math
import re
from collections import Counter
from typing import Any

import numpy as np

try:
    from qdrant_client import QdrantClient
    from qdrant_client.models import Distance, PointStruct, VectorParams

    HAS_QDRANT = True
except ImportError:
    QdrantClient = Any  # type: ignore[misc,assignment]
    Distance = Any  # type: ignore[misc,assignment]
    VectorParams = Any  # type: ignore[misc,assignment]
    PointStruct = Any  # type: ignore[misc,assignment]
    HAS_QDRANT = False

from app.core.config import settings

logger = logging.getLogger(__name__)

COLLECTION_NAME = "trend_concepts"
VECTOR_DIM = int(getattr(settings, "embedding_dim", 384) or 384)

_sentence_model = None
_loaded_model_name: str | None = None
_model_failed = False

_TOKEN_RE = re.compile(r"[\w]+", re.UNICODE)


def tokenize_multilingual(text: str) -> list[str]:
    """Unicode-aware tokenizer supporting Latin, Hinglish, Devanagari, and CJK scripts."""
    return [tok.lower() for tok in _TOKEN_RE.findall(text or "") if len(tok) >= 2]


def _get_model():
    """Lazy singleton for the configured multilingual SentenceTransformer encoder."""
    global _sentence_model, _loaded_model_name, _model_failed
    if _model_failed:
        return None
    if _sentence_model is None:
        try:
            from sentence_transformers import SentenceTransformer

            preferred = getattr(settings, "embedding_model", "intfloat/multilingual-e5-small")
            for candidate in [preferred, "all-MiniLM-L6-v2"]:
                try:
                    logger.info("Loading multilingual SentenceTransformer '%s'...", candidate)
                    _sentence_model = SentenceTransformer(candidate)
                    _loaded_model_name = candidate
                    logger.info("Loaded SentenceTransformer '%s' successfully.", candidate)
                    return _sentence_model
                except Exception as load_err:
                    logger.warning("Could not load encoder '%s' (%s); trying fallback.", candidate, load_err)
            _model_failed = True
            return None
        except Exception as exc:
            _model_failed = True
            logger.warning("SentenceTransformer unavailable (%s); using Unicode hash projection fallback.", exc)
            return None
    return _sentence_model


def generate_semantic_vector(
    text: str,
    tags: list[str] | None = None,
    *,
    is_query: bool = False,
) -> list[float]:
    """
    Generate a normalized semantic embedding vector using the multilingual encoder
    (with deterministic Unicode token + character trigram projection fallback when offline).
    """
    combined = (text + " " + " ".join(tags or [])).strip()
    if not combined:
        return [0.0] * VECTOR_DIM

    try:
        model = _get_model()
        if model is not None:
            input_text = combined
            if _loaded_model_name and "e5" in _loaded_model_name.lower():
                prefix = "query: " if is_query else "passage: "
                input_text = prefix + combined
            embedding = model.encode([input_text], normalize_embeddings=True)[0]
            vec_list = embedding.tolist()
            if len(vec_list) == VECTOR_DIM:
                return vec_list
    except Exception as exc:
        logger.warning("Embedding generation fallback: %s", exc)

    # Deterministic Unicode-aware token + char-trigram hash projection (works across Latin/Hindi/Hinglish)
    vec = [0.0] * VECTOR_DIM
    tokens = tokenize_multilingual(combined)
    features: list[str] = list(tokens)
    for tok in tokens:
        if len(tok) >= 4:
            for i in range(len(tok) - 2):
                features.append(f"3g:{tok[i : i + 3]}")

    for feat in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        weight = 1.0 if not feat.startswith("3g:") else 0.35
        for i in range(0, 16, 2):
            idx = ((digest[i] << 8) | digest[i + 1]) % VECTOR_DIM
            sign = 1.0 if (digest[(i + 16) % 32] & 1) == 0 else -1.0
            vec[idx] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def cosine_similarity(v1: list[float] | np.ndarray, v2: list[float] | np.ndarray) -> float:
    """Compute cosine similarity in [-1.0, 1.0] between two vectors."""
    a = np.asarray(v1, dtype=np.float64)
    b = np.asarray(v2, dtype=np.float64)
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


class BM25Scorer:
    """Okapi BM25 lexical scorer for hybrid sparse+dense retrieval over trend concepts."""

    def __init__(self, documents: list[str], *, k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b
        self.tokenized_docs = [tokenize_multilingual(d) for d in documents]
        self.n_docs = len(self.tokenized_docs)
        self.avgdl = (
            sum(len(doc) for doc in self.tokenized_docs) / max(1, self.n_docs)
            if self.n_docs
            else 1.0
        )
        self.doc_freqs: Counter[str] = Counter()
        self.term_freqs: list[Counter[str]] = []
        for doc in self.tokenized_docs:
            tf = Counter(doc)
            self.term_freqs.append(tf)
            for term in tf:
                self.doc_freqs[term] += 1

    def score_all(self, query: str) -> list[float]:
        if self.n_docs == 0:
            return []
        q_tokens = tokenize_multilingual(query)
        if not q_tokens:
            return [0.0] * self.n_docs

        scores = [0.0] * self.n_docs
        for term in q_tokens:
            df = self.doc_freqs.get(term, 0)
            if df == 0:
                continue
            idf = math.log(1.0 + (self.n_docs - df + 0.5) / (df + 0.5))
            for idx, tf_map in enumerate(self.term_freqs):
                f = tf_map.get(term, 0)
                if f == 0:
                    continue
                dl = len(self.tokenized_docs[idx])
                denom = f + self.k1 * (1.0 - self.b + self.b * (dl / max(1e-6, self.avgdl)))
                scores[idx] += idf * ((f * (self.k1 + 1.0)) / max(1e-6, denom))
        return scores


def hybrid_rrf_rank(
    query: str,
    candidates: list[dict[str, Any]],
    *,
    text_key: str = "title",
    tags_key: str = "niche_tags",
    dense_weight: float = 0.60,
    bm25_weight: float = 0.40,
    rrf_k: int = 60,
    limit: int = 20,
) -> list[dict[str, Any]]:
    """
    Fuse Dense semantic cosine similarity and Sparse Okapi BM25 scores via Reciprocal Rank Fusion.

    Each returned item carries:
      - `rrf_score`: combined rank fusion score
      - `dense_score`: normalized cosine similarity
      - `bm25_score`: Okapi BM25 lexical score
    """
    if not candidates:
        return []

    doc_texts = [
        f"{c.get(text_key, '')} {' '.join(c.get(tags_key) or [])}".strip()
        for c in candidates
    ]

    # 1. Dense semantic scores
    q_vec = generate_semantic_vector(query, is_query=True)
    dense_scores: list[float] = []
    for idx, cand in enumerate(candidates):
        if isinstance(cand.get("dense_score"), (int, float)):
            dense_scores.append(float(cand["dense_score"]))
        else:
            d_vec = generate_semantic_vector(doc_texts[idx], is_query=False)
            dense_scores.append(max(0.0, cosine_similarity(q_vec, d_vec)))

    # 2. Sparse BM25 lexical scores
    bm25 = BM25Scorer(doc_texts)
    bm25_scores = bm25.score_all(query)

    # 3. Convert both signals to 1-based ranks & fuse via Reciprocal Rank Fusion
    dense_order = sorted(range(len(candidates)), key=lambda i: dense_scores[i], reverse=True)
    bm25_order = sorted(range(len(candidates)), key=lambda i: bm25_scores[i], reverse=True)

    dense_rank = {idx: rank + 1 for rank, idx in enumerate(dense_order)}
    bm25_rank = {idx: rank + 1 for rank, idx in enumerate(bm25_order)}

    fused: list[dict[str, Any]] = []
    for idx, cand in enumerate(candidates):
        rrf = (
            dense_weight / (rrf_k + dense_rank[idx])
            + bm25_weight / (rrf_k + bm25_rank[idx])
        )
        fused.append(
            {
                **cand,
                "dense_score": round(dense_scores[idx], 4),
                "bm25_score": round(bm25_scores[idx], 4),
                "rrf_score": round(rrf, 6),
                "score": round(rrf, 6),
            }
        )

    fused.sort(key=lambda item: item["rrf_score"], reverse=True)
    return fused[:limit]


class VectorService:
    def __init__(self) -> None:
        self._client: Any = None
        self._initialized = False

    @classmethod
    def get_encoder(cls):
        return _get_model()

    def get_client(self) -> Any:
        if not HAS_QDRANT or not settings.enable_vector_search:
            return None
        if self._client is not None:
            return self._client
        try:
            self._client = QdrantClient(url=settings.qdrant_url, timeout=2.5, check_compatibility=False)
            return self._client
        except Exception as exc:
            logger.warning("Could not connect to Qdrant at %s: %s", settings.qdrant_url, exc)
            return None

    def ensure_collection(self) -> bool:
        client = self.get_client()
        if not client:
            return False
        try:
            existing = [c.name for c in client.get_collections().collections]

            if COLLECTION_NAME in existing:
                try:
                    info = client.get_collection(COLLECTION_NAME)
                    existing_dim = info.config.params.vectors.size
                    if existing_dim != VECTOR_DIM:
                        logger.warning(
                            "Qdrant collection '%s' has dim=%s != expected %s; recreating.",
                            COLLECTION_NAME,
                            existing_dim,
                            VECTOR_DIM,
                        )
                        client.delete_collection(COLLECTION_NAME)
                        existing = []
                except Exception as exc:
                    logger.warning("Could not inspect existing collection dim: %s", exc)

            if COLLECTION_NAME not in existing:
                client.create_collection(
                    collection_name=COLLECTION_NAME,
                    vectors_config=VectorParams(size=VECTOR_DIM, distance=Distance.COSINE),
                )
                logger.info("Created Qdrant collection '%s' (dim=%s)", COLLECTION_NAME, VECTOR_DIM)

            self._initialized = True
            return True
        except Exception as exc:
            logger.warning("Failed to ensure Qdrant collection: %s", exc)
            return False

    def upsert_concept_vector(
        self,
        concept_id: str,
        title: str,
        niche_tags: list[str],
        raw_momentum: float = 0.0,
    ) -> bool:
        client = self.get_client()
        if not client:
            return False
        try:
            if not self._initialized:
                self.ensure_collection()

            vector = generate_semantic_vector(title, niche_tags, is_query=False)
            point = PointStruct(
                id=concept_id,
                vector=vector,
                payload={
                    "title": title,
                    "niche_tags": niche_tags,
                    "raw_momentum": raw_momentum,
                },
            )
            client.upsert(collection_name=COLLECTION_NAME, points=[point])
            return True
        except Exception as exc:
            logger.exception("Failed to upsert vector for concept %s: %s", concept_id, exc)
            return False

    def delete_concept_vector(self, concept_id: str) -> bool:
        client = self.get_client()
        if not client:
            return False
        try:
            from qdrant_client.models import PointIdsList

            client.delete(
                collection_name=COLLECTION_NAME,
                points_selector=PointIdsList(points=[concept_id]),
            )
            return True
        except Exception as exc:
            logger.warning("Failed to delete vector for concept %s: %s", concept_id, exc)
            return False

    def search_similar(
        self,
        query_text: str,
        niche_tags: list[str] | None = None,
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        client = self.get_client()
        if not client:
            return []
        try:
            if not self._initialized:
                self.ensure_collection()

            query_vector = generate_semantic_vector(query_text, niche_tags, is_query=True)

            if hasattr(client, "search"):
                results = client.search(
                    collection_name=COLLECTION_NAME,
                    query_vector=query_vector,
                    limit=limit,
                    with_payload=True,
                )
            else:
                qp = client.query_points(
                    collection_name=COLLECTION_NAME,
                    query=query_vector,
                    limit=limit,
                    with_payload=True,
                )
                results = qp.points

            return [
                {
                    "concept_id": str(res.id),
                    "score": float(res.score),
                    "similarity": float(res.score),
                    "dense_score": float(res.score),
                    "title": res.payload.get("title", ""),
                    "niche_tags": res.payload.get("niche_tags", []),
                    "raw_momentum": res.payload.get("raw_momentum", 0.0),
                }
                for res in results
            ]
        except Exception as exc:
            logger.warning("Vector search failed: %s", exc)
            return []

    def hybrid_search(
        self,
        query_text: str,
        *,
        niche_tags: list[str] | None = None,
        fallback_candidates: list[dict[str, Any]] | None = None,
        limit: int = 15,
    ) -> list[dict[str, Any]]:
        """
        Hybrid Dense + BM25 RRF Search:
          1. Pulls top `max(40, limit * 3)` dense candidates from Qdrant (or uses `fallback_candidates`).
          2. Re-scores & fuses via Reciprocal Rank Fusion combining Dense semantic similarity and BM25.
        """
        dense_hits = self.search_similar(query_text, niche_tags=niche_tags, limit=max(40, limit * 3))
        pool = dense_hits if dense_hits else list(fallback_candidates or [])
        if not pool:
            return []
        full_query = f"{query_text} {' '.join(niche_tags or [])}".strip()
        return hybrid_rrf_rank(full_query, pool, limit=limit)

    def health(self) -> dict[str, Any]:
        client = self.get_client()
        if not client:
            return {
                "status": "unhealthy",
                "reason": "connection_failed",
                "embedding_model": _loaded_model_name or settings.embedding_model,
            }
        try:
            info = client.get_collection(COLLECTION_NAME)
            return {
                "status": "healthy",
                "collection": COLLECTION_NAME,
                "vectors_count": info.points_count,
                "vector_dim": VECTOR_DIM,
                "embedding_model": _loaded_model_name or settings.embedding_model,
                "retrieval_mode": "hybrid_dense_bm25_rrf",
            }
        except Exception:
            return {"status": "degraded", "reason": "collection_not_created"}

    async def async_upsert_concept_vector(
        self,
        concept_id: str,
        title: str,
        niche_tags: list[str],
        raw_momentum: float = 0.0,
    ) -> bool:
        return await asyncio.to_thread(
            self.upsert_concept_vector,
            concept_id,
            title,
            niche_tags,
            raw_momentum,
        )

    async def async_search_similar(
        self,
        query_text: str,
        niche_tags: list[str] | None = None,
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        return await asyncio.to_thread(
            self.search_similar,
            query_text,
            niche_tags,
            limit,
        )

    async def async_hybrid_search(
        self,
        query_text: str,
        *,
        niche_tags: list[str] | None = None,
        fallback_candidates: list[dict[str, Any]] | None = None,
        limit: int = 15,
    ) -> list[dict[str, Any]]:
        return await asyncio.to_thread(
            self.hybrid_search,
            query_text,
            niche_tags=niche_tags,
            fallback_candidates=fallback_candidates,
            limit=limit,
        )


async def async_generate_semantic_vector(
    text: str,
    tags: list[str] | None = None,
    *,
    is_query: bool = False,
) -> list[float]:
    """Non-blocking wrapper around `generate_semantic_vector` using `asyncio.to_thread`."""
    return await asyncio.to_thread(generate_semantic_vector, text, tags, is_query=is_query)
