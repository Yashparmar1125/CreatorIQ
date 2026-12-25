from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import require_internal_token
from app.services.ml_service import MlService

router = APIRouter()
service = MlService()


class TrendForecastBody(BaseModel):
    trend_id: str | None = None
    topic: str | None = None
    tvs_score: float | None = None
    lifecycle: str | None = None
    growth: float | None = None
    velocity: float | None = None
    history: list[dict[str, Any]] | None = None
    periods: int | None = 90


class TrainModelBody(BaseModel):
    horizon_days: int = Field(default=7, ge=3, le=30)


class ScoreIdeaBody(BaseModel):
    topic: str | None = None
    ideas: list[dict[str, Any]] | None = None


class ScoreTitleBody(BaseModel):
    titles: list[str] | None = None
    topic: str | None = None


@router.get("/health")
async def health() -> dict[str, Any]:
    return service.health()


# ─────────────────────────────────────────────────────────────────────────────
# Public Evaluation & Model Registry Observability Endpoints
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/ml/registry/status")
async def get_registry_status() -> dict[str, Any]:
    """Returns live status of offline-trained artifacts and time-series engine config."""
    return service.get_registry_status()


@router.get("/ml/evaluations/summary")
async def get_evaluations_summary(db: AsyncSession | None = Depends(get_db)) -> dict[str, Any]:
    """Returns aggregated accuracy, error rate (MAE/RMSE), and latency statistics."""
    return await service.get_evaluations_summary(db=db)


@router.get("/ml/evaluations/recent")
async def get_recent_evaluations(
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession | None = Depends(get_db),
) -> dict[str, Any]:
    """Returns the latest evaluation records for live inspection."""
    return await service.get_recent_evaluations(db=db, limit=limit)


# ─────────────────────────────────────────────────────────────────────────────
# Internal Microservice Predict & Offline Training Endpoints
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/internal/ml/trend-forecast")
async def trend_forecast(
    body: TrendForecastBody,
    _: None = Depends(require_internal_token),
    db: AsyncSession | None = Depends(get_db),
) -> dict[str, Any]:
    return await service.trend_forecast(body.model_dump(exclude_none=True), db=db)


@router.post("/internal/ml/train")
async def train_offline_models(
    body: TrainModelBody = TrainModelBody(),
    _: None = Depends(require_internal_token),
    db: AsyncSession | None = Depends(get_db),
) -> dict[str, Any]:
    """Trigger offline leakage-free LightGBM virality training from longitudinal PostgreSQL data."""
    return await service.trigger_offline_training(db=db, horizon_days=body.horizon_days)


@router.post("/internal/ml/score-idea")
async def score_idea(body: ScoreIdeaBody, _: None = Depends(require_internal_token)) -> dict[str, Any]:
    return service.score_idea(body.model_dump(exclude_none=True))


@router.post("/internal/ml/score-title-ctr")
async def score_title_ctr(body: ScoreTitleBody, _: None = Depends(require_internal_token)) -> dict[str, Any]:
    return service.score_title_ctr(body.model_dump(exclude_none=True))


@router.get("/internal/ml/health")
async def internal_health(_: None = Depends(require_internal_token)) -> dict[str, Any]:
    return service.internal_health()
