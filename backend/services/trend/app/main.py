import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

import app.models.chat_models  # noqa: F401 - Register models
import app.models.competitor_models  # noqa: F401 - Register models
import app.models.concept_models  # noqa: F401 - Register models
import app.models.studio_models  # noqa: F401 - Register models
import app.models.trend_models  # noqa: F401 - Register models

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.db import SessionLocal, engine
from app.core.observability import install_observability
from app.models.base import Base
from app.services.concept_collector import ConceptCollector

logger = logging.getLogger(__name__)
collector = ConceptCollector()


async def _run_scheduled_collection() -> None:
    try:
        async with SessionLocal() as db:
            n = await collector.run_all_clusters(db)
            logger.info("Scheduled concept collection complete: %s signals", n)
    except Exception:
        logger.exception("Scheduled concept collection failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Trend database tables verified/created successfully.")
    except Exception:
        logger.exception("Failed to initialize trend database tables")

    try:
        from app.services.vector_service import _get_model

        await asyncio.to_thread(_get_model)
        logger.info("SentenceTransformer encoder pre-warmed successfully.")
    except Exception:
        logger.warning("Encoder pre-warm skipped.")

    scheduler = None
    if settings.enable_embedded_scheduler:
        from apscheduler.schedulers.asyncio import AsyncIOScheduler

        scheduler = AsyncIOScheduler()
        scheduler.add_job(
            _run_scheduled_collection,
            "interval",
            hours=settings.collector_interval_hours,
            id="concept_collector",
            replace_existing=True,
        )
        scheduler.start()
        asyncio.create_task(_run_scheduled_collection())
        logger.info("Embedded APScheduler enabled (single-process dev mode).")
    else:
        logger.info("Embedded scheduler disabled — background jobs delegated to ARQ trend-worker.")

    yield

    if scheduler is not None:
        scheduler.shutdown(wait=False)


app = FastAPI(title="CreatorIQ Trend Service", version="v1", lifespan=lifespan)
install_observability(app, service_name="trend")
app.include_router(api_router)
