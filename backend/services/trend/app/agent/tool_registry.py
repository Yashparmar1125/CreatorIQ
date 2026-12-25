"""Pydantic-Validated Typed Tool Registry backed by MCP Connectors & Semantic Memory.

Replaces the legacy 750-line hand-written JSON schema + raw `if/elif` dict dispatcher:
  1. `AGENT_TOOLS` is generated dynamically from `schemas.TOOL_SPECS` (single source of truth).
  2. Every invocation validates raw LLM arguments against the tool's Pydantic v2 `input_model`
     BEFORE execution, returning clean validation errors instead of silent crashes.
  3. External workspace actions (`calendar`, `drive/docs`, `notion`) route through
     `connector_bridge` (the shared MCP server bridge in `app/agent/mcp_server.py`).
  4. `remember` and `recall` delegate to `SemanticMemoryService` (Postgres + Qdrant semantic
     consolidation & relevant-only recall).
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Awaitable, Callable

import httpx
from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.mcp_server import connector_bridge
from app.agent.schemas import (
    TOOL_SPECS,
    AnalyzeVideoHookInput,
    EvaluatePackagingInput,
    ExportScriptToVaultInput,
    FindSmallChannelOutliersInput,
    GetCalendarScheduleInput,
    GetChannelOutliersInput,
    GetCompetitorBreakoutsInput,
    GetMyChannelInput,
    GetMySavedTrendsInput,
    GetTrendDetailInput,
    RecallInput,
    RememberInput,
    ScheduleContentMilestoneInput,
    SearchKnowledgeVaultInput,
    SearchTrendsInput,
    SearchWebInput,
    SearchYoutubeLiveInput,
    build_openai_tools,
)
from app.agent.semantic_memory import SemanticMemoryService
from app.core.key_pool import tavily_pool
from app.integrations.youtube_data_client import YouTubeDataClient
from app.models.concept_models import ConceptDailySignal, TrendConcept
from app.models.trend_models import SavedTrend, Trend
from app.repositories.memory_repository import MemoryRepository

logger = logging.getLogger(__name__)

# Backward-compatible export generated directly from Pydantic ToolSpecs
AGENT_TOOLS: list[dict[str, Any]] = [spec.to_openai_tool() for spec in TOOL_SPECS.values()]


ToolHandler = Callable[
    [AsyncSession, uuid.UUID, Any, dict[str, Any]],
    Awaitable[dict[str, Any]],
]


class ToolRegistry:
    """Typed, Pydantic-validated tool executor with MCP connector delegation."""

    def __init__(self, semantic_memory: SemanticMemoryService | None = None) -> None:
        self.memory_repo = MemoryRepository()
        self.semantic_memory = semantic_memory or SemanticMemoryService(repo=self.memory_repo)
        self._handlers: dict[str, ToolHandler] = {
            "get_my_channel": self._handle_get_my_channel,
            "get_channel_outliers": self._handle_get_channel_outliers,
            "get_my_saved_trends": self._handle_get_my_saved_trends,
            "search_trends": self._handle_search_trends,
            "get_trend_detail": self._handle_get_trend_detail,
            "find_small_channel_outliers": self._handle_find_small_channel_outliers,
            "remember": self._handle_remember,
            "recall": self._handle_recall,
            "search_web": self._handle_search_web,
            "get_calendar_schedule": self._handle_get_calendar_schedule,
            "schedule_content_milestone": self._handle_schedule_content_milestone,
            "search_knowledge_vault": self._handle_search_knowledge_vault,
            "export_script_to_vault": self._handle_export_script_to_vault,
            "search_youtube_live": self._handle_search_youtube_live,
            "get_competitor_breakouts": self._handle_get_competitor_breakouts,
            "analyze_video_hook": self._handle_analyze_video_hook,
            "evaluate_packaging": self._handle_evaluate_packaging,
        }

    def get_tools_for(
        self,
        *,
        active_connectors: list[str] | None = None,
        specialist: str | None = None,
    ) -> list[dict[str, Any]]:
        """Return Pydantic-derived OpenAI tool schemas filtered by connector & specialist node."""
        return build_openai_tools(active_connectors=active_connectors, specialist=specialist)

    def validate_arguments(self, tool_name: str, raw_arguments: dict[str, Any]) -> BaseModel:
        """Validate LLM tool arguments against the registered Pydantic input model."""
        spec = TOOL_SPECS.get(tool_name)
        if spec is None:
            raise KeyError(f"Unknown tool: {tool_name}")
        return spec.input_model.model_validate(raw_arguments or {})

    async def execute(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        tool_name: str,
        arguments: dict[str, Any],
        creator_context: dict[str, Any],
    ) -> dict[str, Any]:
        """Validate inputs with Pydantic and dispatch to the typed handler."""
        spec = TOOL_SPECS.get(tool_name)
        handler = self._handlers.get(tool_name)
        if spec is None or handler is None:
            return {"error": f"Unknown tool: {tool_name}"}

        try:
            validated_args = spec.input_model.model_validate(arguments or {})
        except ValidationError as verr:
            logger.warning("ToolRegistry validation failed for %s: %s", tool_name, verr)
            return {
                "error": f"Invalid arguments for '{tool_name}': {verr.errors()[0].get('msg', 'validation_error')}",
                "validation_errors": verr.errors(),
            }

        try:
            return await handler(db, user_id, validated_args, creator_context)
        except Exception as exc:
            logger.exception("Tool execution failed for %s: %s", tool_name, exc)
            return {"error": str(exc)}

    # ─────────────────────────────────────────────────────────────────────────
    # Typed Tool Handlers
    # ─────────────────────────────────────────────────────────────────────────
    async def _handle_get_my_channel(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetMyChannelInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        return {
            "channel_name": creator_context.get("channel_name"),
            "handle": creator_context.get("handle"),
            "subscriber_count": creator_context.get("subscriber_count", 0),
            "video_count": creator_context.get("video_count", 0),
            "view_count": creator_context.get("view_count", 0),
            "engagement_rate": creator_context.get("engagement_rate"),
            "median_reach_ratio": creator_context.get("median_reach_ratio", 0.35),
            "dominant_traffic_source": creator_context.get("dominant_traffic_source", "browse"),
            "speech_tempo_wpm": creator_context.get("speech_tempo_wpm", 155),
            "median_retention_30s_pct": creator_context.get("median_retention_30s_pct", 55.0),
            "niches": creator_context.get("niches", []),
            "tone": creator_context.get("tone", "conversational"),
            "content_formats": creator_context.get("content_formats", ["shorts", "long_form"]),
            "connected": bool(creator_context.get("channel_name")),
            "is_oauth_connected": bool(creator_context.get("is_oauth_connected", False)),
        }

    async def _handle_get_channel_outliers(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetChannelOutliersInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        outliers = creator_context.get("top_outliers", [])[: args.limit]
        baseline = float(creator_context.get("median_reach_ratio", 0.35))
        return {
            "count": len(outliers),
            "channel_median_reach_baseline": baseline,
            "outlier_threshold": round(baseline * 1.5, 3),
            "outlier_videos": outliers,
        }

    async def _handle_get_my_saved_trends(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetMySavedTrendsInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        res = await db.execute(
            select(SavedTrend, TrendConcept, Trend)
            .outerjoin(TrendConcept, SavedTrend.trend_id == TrendConcept.id)
            .outerjoin(Trend, SavedTrend.trend_id == Trend.id)
            .where(SavedTrend.user_id == user_id)
            .order_by(SavedTrend.created_at.desc())
            .limit(10)
        )
        saved_rows = res.all()
        return {
            "count": len(saved_rows),
            "saved_trends": [
                {
                    "trend_id": str(s.trend_id),
                    "topic": (
                        c.canonical_title
                        if c is not None
                        else (t.topic if t is not None else "Saved Concept")
                    ),
                    "opportunity_score": float(c.raw_momentum or 65.0) if c is not None else None,
                    "lifecycle": (
                        str(c.lifecycle.value if hasattr(c.lifecycle, "value") else c.lifecycle)
                        if c is not None and c.lifecycle
                        else None
                    ),
                    "why_trending": c.why_trending if c is not None else None,
                    "saved_at": s.created_at.isoformat() if s.created_at else None,
                }
                for s, c, t in saved_rows
            ],
        }

    async def _handle_search_trends(
        self, db: AsyncSession, user_id: uuid.UUID, args: SearchTrendsInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        query_str = args.query.strip()
        q = select(TrendConcept).where(TrendConcept.raw_momentum >= args.min_opportunity_score)
        if query_str:
            q = q.where(TrendConcept.canonical_title.ilike(f"%{query_str}%"))
        q = q.order_by(TrendConcept.raw_momentum.desc()).limit(args.limit)

        res = await db.execute(q)
        concepts = res.scalars().all()
        return {
            "query": query_str,
            "matched_count": len(concepts),
            "trends": [
                {
                    "id": str(c.id),
                    "topic": c.canonical_title,
                    "opportunity_score": float(c.raw_momentum or 60.0),
                    "lifecycle": str(c.lifecycle.value if hasattr(c.lifecycle, "value") else c.lifecycle),
                    "niches": c.niche_tags or [],
                    "why_trending": c.why_trending,
                    "key_indicator": c.key_indicator,
                }
                for c in concepts
            ],
        }

    async def _handle_get_trend_detail(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetTrendDetailInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        key = args.trend_id_or_topic.strip()
        concept = None
        try:
            concept_uuid = uuid.UUID(key)
            c_res = await db.execute(select(TrendConcept).where(TrendConcept.id == concept_uuid))
            concept = c_res.scalar_one_or_none()
        except ValueError:
            c_res = await db.execute(
                select(TrendConcept).where(TrendConcept.canonical_title.ilike(f"%{key}%")).limit(1)
            )
            concept = c_res.scalar_one_or_none()

        if not concept:
            return {"status": "not_found", "message": f"Trend '{key}' not found in active catalog."}

        sig_res = await db.execute(
            select(ConceptDailySignal)
            .where(ConceptDailySignal.concept_id == str(concept.id))
            .order_by(ConceptDailySignal.video_date.desc())
            .limit(1)
        )
        sig = sig_res.scalar_one_or_none()

        proof_vids = [
            {
                "title": v.get("title"),
                "channel": v.get("channel_title"),
                "views": v.get("view_count"),
                "subscribers": v.get("subscriber_count"),
                "reach_multiplier": f"{v.get('reach_ratio', 1.0):.1f}x",
            }
            for v in ((sig.population or [])[:4] if sig else [])
        ]
        streak = int(sig.outlier_streak or 0) if sig else 0
        score = float(concept.raw_momentum or 65.0)
        verdict = "Make It Now" if score >= 80 or streak >= 2 else "Test with a Short"

        return {
            "id": str(concept.id),
            "topic": concept.canonical_title,
            "verdict": verdict,
            "opportunity_score": score,
            "outlier_streak_days": streak,
            "proof_videos": proof_vids,
            "why_trending": concept.why_trending,
            "optimal_publishing_window": "Next 2–4 Days" if score >= 80 else "Next 3–6 Days",
        }

    async def _handle_find_small_channel_outliers(
        self, db: AsyncSession, user_id: uuid.UUID, args: FindSmallChannelOutliersInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        niche = args.niche.strip()
        if not niche:
            creator_niches = creator_context.get("niches") or []
            niche = creator_niches[0] if creator_niches else ""

        matching_concept_ids: list[str] = []
        concept_title_map: dict[str, str] = {}
        if niche:
            c_res = await db.execute(select(TrendConcept).order_by(TrendConcept.raw_momentum.desc()).limit(80))
            niche_lower = niche.lower()
            for c in c_res.scalars().all():
                tags_lower = [str(tag).lower() for tag in (c.niche_tags or [])]
                title_lower = (c.canonical_title or "").lower()
                if any(niche_lower in tag or tag in niche_lower for tag in tags_lower) or niche_lower in title_lower:
                    cid_str = str(c.id)
                    matching_concept_ids.append(cid_str)
                    concept_title_map[cid_str] = c.canonical_title

        q = select(ConceptDailySignal).where(ConceptDailySignal.population_size > 0)
        if matching_concept_ids:
            q = q.where(ConceptDailySignal.concept_id.in_(matching_concept_ids))
        q = q.order_by(ConceptDailySignal.video_date.desc()).limit(25)
        signals = list((await db.execute(q)).scalars().all())

        if not signals and matching_concept_ids:
            fallback_q = (
                select(ConceptDailySignal)
                .where(ConceptDailySignal.population_size > 0)
                .order_by(ConceptDailySignal.video_date.desc())
                .limit(15)
            )
            signals = list((await db.execute(fallback_q)).scalars().all())

        outlier_videos = []
        for s in signals:
            for v in (s.population or []):
                subs = int(v.get("subscriber_count") or 0)
                rr = float(v.get("reach_ratio") or 0.0)
                if 100 <= subs <= 50_000 and rr >= args.min_multiplier:
                    outlier_videos.append(
                        {
                            "title": v.get("title"),
                            "channel": v.get("channel_title"),
                            "subscribers": subs,
                            "views": v.get("view_count"),
                            "reach_multiplier": f"{rr:.1f}x",
                            "concept_name": concept_title_map.get(str(s.concept_id)) or s.concept_name,
                        }
                    )
                if len(outlier_videos) >= 6:
                    break
            if len(outlier_videos) >= 6:
                break

        return {
            "niche": niche or "All Niches",
            "matched_niche_concepts": len(matching_concept_ids),
            "outlier_count": len(outlier_videos),
            "outlier_videos": outlier_videos,
        }

    async def _handle_remember(
        self, db: AsyncSession, user_id: uuid.UUID, args: RememberInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        mem = await self.semantic_memory.remember_semantic(
            db,
            user_id,
            category=args.category,
            key=args.key,
            value=args.value.strip(),
        )
        return {"status": "saved", "memory": mem}

    async def _handle_recall(
        self, db: AsyncSession, user_id: uuid.UUID, args: RecallInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        mems = await self.semantic_memory.recall_relevant(
            db,
            user_id,
            query=args.query,
            limit=args.limit,
        )
        return {"memories": mems}

    async def _handle_search_web(
        self, db: AsyncSession, user_id: uuid.UUID, args: SearchWebInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        query = args.query.strip()
        all_keys = tavily_pool.get_all_keys()
        if not all_keys:
            return {"status": "skipped", "message": "No Tavily search API key configured."}

        for _ in range(len(all_keys)):
            key = await tavily_pool.get_active_key()
            if not key:
                break
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.post(
                        "https://api.tavily.com/search",
                        json={
                            "api_key": key,
                            "query": query,
                            "search_depth": "basic",
                            "max_results": 5,
                            "include_answer": True,
                        },
                    )
                    if resp.status_code == 200:
                        await tavily_pool.record_usage(key)
                        data = resp.json()
                        return {
                            "query": query,
                            "direct_answer": data.get("answer"),
                            "web_results": [
                                {
                                    "title": r.get("title"),
                                    "url": r.get("url"),
                                    "snippet": (r.get("content") or "")[:280],
                                }
                                for r in data.get("results", [])[:4]
                            ],
                        }
                    if resp.status_code in (401, 429, 432, 433):
                        await tavily_pool.mark_exhausted(key, cooldown_seconds=3600, reason=f"http_{resp.status_code}")
            except Exception as err:
                logger.warning("Tavily search attempt failed with key ending in %s: %s", key[-6:], err)

        return {"status": "unavailable", "message": "Search returned no results or rate limit reached."}

    async def _handle_get_calendar_schedule(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetCalendarScheduleInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        top_geos = creator_context.get("audience_geo_weights") or {"IN": 0.6, "US": 0.3}
        primary_geo = max(top_geos.items(), key=lambda kv: kv[1])[0] if top_geos else "IN"
        return await connector_bridge.get_calendar_schedule(
            user_id=str(user_id),
            days_ahead=args.days_ahead,
            primary_geo=primary_geo,
        )

    async def _handle_schedule_content_milestone(
        self, db: AsyncSession, user_id: uuid.UUID, args: ScheduleContentMilestoneInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        ist = timezone(timedelta(hours=5, minutes=30))
        now_ist = datetime.now(ist)
        start_iso = args.start_iso.strip()
        if not start_iso or start_iso.startswith("2024") or start_iso.startswith("2025"):
            next_slot = (now_ist + timedelta(days=1)).replace(hour=19, minute=30, second=0, microsecond=0)
            start_iso = next_slot.isoformat()

        return await connector_bridge.schedule_content_milestone(
            user_id=str(user_id),
            title=args.title,
            start_iso=start_iso,
            duration_minutes=args.duration_minutes,
            description=args.description,
        )

    async def _handle_search_knowledge_vault(
        self, db: AsyncSession, user_id: uuid.UUID, args: SearchKnowledgeVaultInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        return await connector_bridge.search_knowledge_vault(
            user_id=str(user_id),
            query=args.query,
            max_results=args.max_results,
        )

    async def _handle_export_script_to_vault(
        self, db: AsyncSession, user_id: uuid.UUID, args: ExportScriptToVaultInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        return await connector_bridge.export_script_to_vault(
            user_id=str(user_id),
            title=args.title,
            content=args.content,
            destination=args.destination,
        )

    async def _handle_search_youtube_live(
        self, db: AsyncSession, user_id: uuid.UUID, args: SearchYoutubeLiveInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        try:
            yt = YouTubeDataClient()
            vids = await yt.search_videos(
                q=args.query.strip(),
                published_after_days=args.days,
                order="viewCount",
                max_results=5,
            )
            video_ids = [v["video_id"] for v in vids if v.get("video_id")]
            stats_map = {}
            if video_ids:
                try:
                    stats_map = await yt.get_video_statistics(video_ids)
                except Exception as stat_err:
                    logger.warning("Failed fetching live video stats: %s", stat_err)

            return {
                "query": args.query.strip(),
                "timeframe_days": args.days,
                "videos": [
                    {
                        "title": v.get("title"),
                        "channel": v.get("channel_title"),
                        "views": stats_map.get(v.get("video_id"), {}).get("view_count", 0),
                        "url": f"https://www.youtube.com/watch?v={v.get('video_id')}" if v.get("video_id") else None,
                        "published_at": v.get("published_at"),
                    }
                    for v in vids[:4]
                ],
            }
        except Exception as err:
            logger.warning("YouTube live search failed: %s", err)
            return {"status": "unavailable", "message": f"YouTube search error: {str(err)}"}

    async def _handle_get_competitor_breakouts(
        self, db: AsyncSession, user_id: uuid.UUID, args: GetCompetitorBreakoutsInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        from app.services.competitor_radar import competitor_radar_service

        alerts = await competitor_radar_service.list_breakout_alerts(
            db,
            user_id,
            min_multiplier=args.min_multiplier,
            limit=args.limit,
        )
        return {
            "count": len(alerts),
            "min_multiplier": args.min_multiplier,
            "alerts": alerts,
        }

    async def _handle_analyze_video_hook(
        self, db: AsyncSession, user_id: uuid.UUID, args: AnalyzeVideoHookInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        from app.services.transcript_analyzer import transcript_hook_analyzer

        niches = creator_context.get("niches") or []
        return await transcript_hook_analyzer.analyze(
            youtube_video_id=args.youtube_video_id,
            transcript_text=args.transcript_text,
            creator_niche=niches[0] if niches else "",
            use_llm_blueprint=False,
        )

    async def _handle_evaluate_packaging(
        self, db: AsyncSession, user_id: uuid.UUID, args: EvaluatePackagingInput, creator_context: dict[str, Any]
    ) -> dict[str, Any]:
        from app.services.packaging_lab import packaging_lab

        return await packaging_lab.evaluate(
            title=args.title,
            thumbnail_text=args.thumbnail_text,
            thumbnail_url=args.thumbnail_url,
            topic=args.topic,
            use_vision_llm=bool(args.thumbnail_url),
        )
