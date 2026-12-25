"""ML Service facade coordinating honest forecasting, offline training, and packaging scoring."""

from __future__ import annotations

import logging
import time
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.evaluation_logger import log_model_evaluation
from app.core.observability import get_request_id
from app.repositories.ml_evaluation_repository import MlEvaluationRepository
from app.services.forecast_engine import ForecastEngine
from app.services.model_registry import ModelRegistry
from app.services.model_trainer import VIRALITY_MODEL_NAME, OfflineViralityTrainer
from app.services.packaging_scorer import evaluate_title_set, evaluate_video_idea

logger = logging.getLogger(__name__)


class MlService:
    def __init__(self, registry: ModelRegistry | None = None) -> None:
        self.registry = registry or ModelRegistry()
        self.forecast_engine = ForecastEngine(registry=self.registry)
        self.trainer = OfflineViralityTrainer(registry=self.registry)
        self.eval_repo = MlEvaluationRepository()

    def health(self) -> dict[str, Any]:
        return {
            "data": {
                "service": "ml",
                "status": "ok",
                "virality_registry": self.registry.get_status(VIRALITY_MODEL_NAME),
            },
            "meta": {"request_id": get_request_id()},
        }

    async def trend_forecast(self, payload: dict[str, Any], db: AsyncSession | None = None) -> dict[str, Any]:
        topic = str(payload.get("topic") or "General Trend")
        trend_id = payload.get("trend_id")
        base = float(payload.get("tvs_score") or 50.0)
        history = payload.get("history")
        periods = int(payload.get("periods") or 90)
        lifecycle = payload.get("lifecycle")
        growth = payload.get("growth")
        velocity = payload.get("velocity")

        forecast_data = self.forecast_engine.generate_forecast(
            topic=topic,
            current_score=base,
            history=history,
            periods=periods,
            lifecycle=lifecycle,
            growth=growth,
            velocity=velocity,
        )

        metrics = forecast_data.get("metrics", {})
        accuracy = metrics.get("accuracy", {})
        latency_ms = float(accuracy.get("latency_ms") or 0.0)
        data_source = str(forecast_data.get("data_source", "real_history"))
        obs_count = int(forecast_data.get("observations_count", 0))
        model_used = str(forecast_data.get("model_used", "HoltDampedTrend_Conformal"))

        try:
            log_model_evaluation(
                model_name=model_used,
                topic=topic,
                entity_type="trend",
                entity_id=str(trend_id) if trend_id else None,
                accuracy_metrics=accuracy,
                latency_ms=latency_ms,
                data_source=data_source,
                observations_count=obs_count,
                status="success",
            )
        except Exception as exc:
            logger.warning("Could not write to evaluation JSONL log: %s", exc)

        if db is not None:
            try:
                await self.eval_repo.save_evaluation(
                    db,
                    model_name=model_used,
                    topic=topic,
                    entity_type="trend",
                    entity_id=str(trend_id) if trend_id else None,
                    mae=accuracy.get("mae"),
                    rmse=accuracy.get("rmse"),
                    mape=accuracy.get("mape_pct"),
                    r2_score=accuracy.get("r2_score"),
                    ci_coverage_pct=accuracy.get("ci_coverage_pct"),
                    fit_quality=accuracy.get("fit_quality", "insufficient_data"),
                    latency_ms=latency_ms,
                    observations_count=obs_count,
                    data_source=data_source,
                    status="success",
                    metrics_payload=accuracy,
                )
            except Exception as exc:
                logger.warning("Could not persist evaluation to PostgreSQL: %s", exc)

        return {
            "data": forecast_data,
            "meta": {"request_id": get_request_id()},
        }

    async def trigger_offline_training(
        self,
        db: AsyncSession | None,
        *,
        horizon_days: int = 7,
    ) -> dict[str, Any]:
        """Trigger leakage-free offline training from PostgreSQL longitudinal history."""
        if db is None:
            return {
                "data": {"trained": False, "reason": "database_unavailable"},
                "meta": {"request_id": get_request_id()},
            }
        result = await self.trainer.train_from_db(db, horizon_days=horizon_days)
        return {
            "data": result,
            "meta": {"request_id": get_request_id()},
        }

    def get_registry_status(self) -> dict[str, Any]:
        return {
            "data": {
                "virality_model": self.registry.get_status(VIRALITY_MODEL_NAME),
                "time_series_engine": {
                    "engine": "HoltDampedTrend_Conformal",
                    "min_observations": 7,
                    "seasonal_threshold_observations": 14,
                    "per_request_training": False,
                },
                "packaging_scorer": "packaging_feature_scorer_v1",
            },
            "meta": {"request_id": get_request_id()},
        }

    def score_idea(self, payload: dict[str, Any]) -> dict[str, Any]:
        t0 = time.perf_counter()
        topic = str(payload.get("topic") or "")
        ideas = payload.get("ideas")
        result = evaluate_video_idea(topic=topic, ideas=ideas)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        try:
            log_model_evaluation(
                model_name="Packaging_Idea_Evaluator_v1",
                topic=topic,
                entity_type="idea",
                accuracy_metrics={"score": result["performance_score"]},
                latency_ms=latency_ms,
                data_source="feature_extractor",
                status="success",
            )
        except Exception:
            pass

        return {"data": result, "meta": {"request_id": get_request_id()}}

    def score_title_ctr(self, payload: dict[str, Any]) -> dict[str, Any]:
        t0 = time.perf_counter()
        titles = payload.get("titles") or []
        topic = str(payload.get("topic") or "")
        result = evaluate_title_set(titles=titles, topic=topic)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        try:
            log_model_evaluation(
                model_name="Packaging_Title_CTR_Evaluator_v1",
                topic=titles[0] if titles else topic or "Untitled",
                entity_type="title",
                accuracy_metrics={"predicted_ctr": result["predicted_ctr"]},
                latency_ms=latency_ms,
                data_source="feature_extractor",
                status="success",
            )
        except Exception:
            pass

        return {"data": result, "meta": {"request_id": get_request_id()}}

    async def get_evaluations_summary(self, db: AsyncSession | None = None) -> dict[str, Any]:
        summary = await self.eval_repo.get_summary(db)
        return {"data": summary, "meta": {"request_id": get_request_id()}}

    async def get_recent_evaluations(self, db: AsyncSession | None = None, limit: int = 50) -> dict[str, Any]:
        records = await self.eval_repo.get_recent_evaluations(db, limit=limit)
        return {"data": records, "meta": {"request_id": get_request_id(), "count": len(records)}}

    def internal_health(self) -> dict[str, Any]:
        return {
            "data": {
                "service": "ml",
                "internal_status": "ok",
                "virality_registry": self.registry.get_status(VIRALITY_MODEL_NAME),
            },
            "meta": {"request_id": get_request_id()},
        }
