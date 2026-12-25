"""Decoupled Async Background Worker (ARQ + Redis).

Why this exists:
  Previously, `trend/app/main.py` launched `AsyncIOScheduler` and `asyncio.create_task(...)`
  inside the FastAPI web process. Scaling the API horizontally duplicated every scheduled job
  (doubling YouTube/SerpApi/Tavily quota burn) and silently lost background tasks on restart.

How this works:
  Run this module in a dedicated worker container:
      arq app.worker.WorkerSettings

  Jobs & Cron Schedules managed durably in Redis:
    1. `run_concept_collection_job` — runs every 6 hours (00:00, 06:00, 12:00, 18:00 UTC)
    2. `run_discovery_cycle_job` — runs every 6 hours offset by 30m
    3. `trigger_ml_retrain_job` — runs daily at 03:00 UTC to train offline LightGBM artifacts
    4. `extract_creator_memories_job` — enqueued after Copilot turns for durable memory extraction
"""

from __future__ import annotations

import logging
import uuid
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.core.db import SessionLocal

logger = logging.getLogger(__name__)

try:
    from arq import create_pool, cron  # type: ignore[import-not-found]
    from arq.connections import RedisSettings  # type: ignore[import-not-found]

    ARQ_AVAILABLE = True
except ImportError:  # pragma: no cover - optional in local minimal test envs
    create_pool = None
    cron = None
    RedisSettings = None
    ARQ_AVAILABLE = False

_arq_pool: Any = None


def parse_redis_settings(redis_url: str) -> dict[str, Any]:
    """Parse `redis://[:password@]host:port/db` into ARQ-compatible connection parameters."""
    parsed = urlparse(redis_url or "redis://redis:6379/0")
    db_num = 0
    if parsed.path and parsed.path.lstrip("/").isdigit():
        db_num = int(parsed.path.lstrip("/"))
    return {
        "host": parsed.hostname or "redis",
        "port": parsed.port or 6379,
        "database": db_num,
        "password": parsed.password,
        "ssl": parsed.scheme == "rediss",
    }


def _build_arq_redis_settings() -> Any:
    if not ARQ_AVAILABLE or RedisSettings is None:
        return None
    return RedisSettings(**parse_redis_settings(settings.redis_url))


async def enqueue_memory_extraction(
    user_id_str: str,
    user_prompt: str,
    assistant_reply: str,
) -> bool:
    """Enqueue durable memory extraction onto ARQ Redis queue; returns False if ARQ unavailable."""
    global _arq_pool
    if not settings.enable_arq_worker or not ARQ_AVAILABLE or create_pool is None:
        return False
    try:
        if _arq_pool is None:
            _arq_pool = await create_pool(_build_arq_redis_settings())
        await _arq_pool.enqueue_job(
            "extract_creator_memories_job",
            user_id_str,
            user_prompt[:1000],
            assistant_reply[:600],
        )
        return True
    except Exception as exc:
        logger.debug("ARQ enqueue_memory_extraction skipped (falling back to in-process): %s", exc)
        _arq_pool = None
        return False


# ─────────────────────────────────────────────────────────────────────────────
# ARQ Worker Jobs
# ─────────────────────────────────────────────────────────────────────────────
async def run_concept_collection_job(ctx: dict[str, Any]) -> dict[str, Any]:
    """Scheduled job: run full concept collection & signal ingestion pipeline."""
    from app.services.concept_collector import ConceptCollector

    collector = ConceptCollector()
    async with SessionLocal() as db:
        ingested = await collector.run_all_clusters(db)
        logger.info("ARQ[run_concept_collection_job] complete: %s signals", ingested)
        return {"status": "ok", "signals_ingested": int(ingested)}


async def run_discovery_cycle_job(
    ctx: dict[str, Any],
    categories: list[str] | None = None,
) -> dict[str, Any]:
    """Scheduled job: harvest YouTube/Trends/Tavily signals and promote validated concepts."""
    from app.services.discovery.discovery_engine import DiscoveryEngine

    engine = DiscoveryEngine()
    async with SessionLocal() as db:
        summary = await engine.run_discovery_cycle(db, categories=categories)
        logger.info(
            "ARQ[run_discovery_cycle_job] complete: promoted=%d pruned=%d",
            len(summary.get("promoted_concepts") or []),
            int(summary.get("pruned_concepts") or 0),
        )
        return summary


async def extract_creator_memories_job(
    ctx: dict[str, Any],
    user_id_str: str,
    user_prompt: str,
    assistant_reply: str,
) -> dict[str, Any]:
    """Durable async job: extract structured creator preferences from a completed chat turn."""
    from app.agent.copilot_agent import CopilotAgent

    agent = CopilotAgent()
    await agent._extract_and_save_memories_bg(uuid.UUID(user_id_str), user_prompt, assistant_reply)
    return {"status": "ok", "user_id": user_id_str}


async def trigger_ml_retrain_job(ctx: dict[str, Any], horizon_days: int = 7) -> dict[str, Any]:
    """Daily offline MLOps job: trigger leakage-free LightGBM virality retraining on ML service."""
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(
            f"{settings.ml_service_url}/internal/ml/train",
            json={"horizon_days": horizon_days},
            headers={"X-Internal-Service-Token": settings.internal_service_token},
        )
        resp.raise_for_status()
        payload = resp.json()
        logger.info("ARQ[trigger_ml_retrain_job] result: %s", payload.get("data"))
        return payload.get("data", {})


async def sync_competitor_radar_job(ctx: dict[str, Any], min_multiplier: float = 2.5) -> dict[str, Any]:
    """Scheduled 6h job: sync tracked peer YouTube channels (2 units/channel) and detect breakouts."""
    from app.services.competitor_radar import competitor_radar_service

    async with SessionLocal() as db:
        summary = await competitor_radar_service.sync_all_competitors(db, min_multiplier=min_multiplier)
        logger.info("ARQ[sync_competitor_radar_job] complete: %s", summary)
        return summary


async def generate_weekly_briefs_job(ctx: dict[str, Any]) -> dict[str, Any]:
    """Scheduled Monday morning job (8:00 AM IST / 02:30 UTC): push Weekly Opportunity Briefs."""
    from app.services.proactive_briefs import proactive_brief_service

    async with SessionLocal() as db:
        summary = await proactive_brief_service.generate_weekly_briefs_batch(db)
        logger.info("ARQ[generate_weekly_briefs_job] complete: %s", summary)
        return summary


async def startup(ctx: dict[str, Any]) -> None:
    logger.info("CreatorIQ ARQ Trend Worker starting up...")
    try:
        from app.services.vector_service import _get_model

        _get_model()
    except Exception as exc:
        logger.warning("ARQ worker encoder pre-warm skipped: %s", exc)


async def shutdown(ctx: dict[str, Any]) -> None:
    logger.info("CreatorIQ ARQ Trend Worker shutting down cleanly.")


class WorkerSettings:
    """ARQ Worker configuration (`arq app.worker.WorkerSettings`)."""

    functions = [
        run_concept_collection_job,
        run_discovery_cycle_job,
        extract_creator_memories_job,
        trigger_ml_retrain_job,
        sync_competitor_radar_job,
        generate_weekly_briefs_job,
    ]
    cron_jobs = (
        [
            cron(run_concept_collection_job, hour={0, 6, 12, 18}, minute=0, unique=True),
            cron(run_discovery_cycle_job, hour={0, 6, 12, 18}, minute=30, unique=True),
            cron(sync_competitor_radar_job, hour={0, 6, 12, 18}, minute=45, unique=True),
            cron(trigger_ml_retrain_job, hour={3}, minute=0, unique=True),
            cron(generate_weekly_briefs_job, weekday={0}, hour={2}, minute=30, unique=True),
        ]
        if ARQ_AVAILABLE and cron is not None
        else []
    )
    redis_settings = _build_arq_redis_settings()
    on_startup = startup
    on_shutdown = shutdown
    max_jobs = 8
    max_tries = 3
    job_timeout = 1800
    keep_result = 3600
