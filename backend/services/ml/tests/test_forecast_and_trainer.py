"""Phase 1 ML Verification Suite:
- Honest cold-start behavior (<7 obs refuses to fabricate sine-wave trajectories)
- Genuine Holt Damped Trend + Split Conformal Prediction intervals & OOS metrics
- Leakage-free offline LightGBM training + ModelRegistry persistence + zero-fit inference
- Feature-based PackagingScorer (zero SHA-256 hash placeholders)
- X-Request-Id middleware propagation on FastAPI ML app
"""

from __future__ import annotations

from datetime import date, timedelta

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.forecast_engine import ForecastEngine
from app.services.model_registry import ModelRegistry
from app.services.model_trainer import (
    FEATURE_COLUMNS_85,
    VIRALITY_MODEL_NAME,
    OfflineViralityTrainer,
    build_forward_labeled_dataset,
)
from app.services.packaging_scorer import evaluate_title_set, evaluate_video_idea, score_single_title


def _make_daily_history(days: int, *, start_score: float = 42.0, slope: float = 1.1) -> list[dict]:
    start = date(2026, 10, 1)
    rng = np.random.default_rng(7)
    rows = []
    for i in range(days):
        weekly = 3.0 * np.sin(2.0 * np.pi * i / 7.0)
        score = float(np.clip(start_score + i * slope + weekly + rng.normal(0, 1.2), 5.0, 96.0))
        rows.append(
            {
                "ds": (start + timedelta(days=i)).isoformat(),
                "y": round(score, 2),
                "population_size": 14,
                "reach_ratio_median": round(score / 60.0, 3),
                "interaction_density_median": round(score / 1200.0, 4),
                "semantic_score_mean": 0.72,
                "outlier_streak": 2 if score > 65 else 0,
                "small_channel_count": 5,
                "medium_channel_count": 6,
                "big_channel_count": 3,
            }
        )
    return rows


def _make_longitudinal_panel(n_concepts: int = 8, days_per_concept: int = 40) -> pd.DataFrame:
    rng = np.random.default_rng(123)
    start = date(2026, 8, 1)
    records = []
    for c_idx in range(n_concepts):
        is_breakout = c_idx % 2 == 0
        base = 40.0 if is_breakout else 55.0
        for d in range(days_per_concept):
            # Breakout concepts climb over time; non-breakout concepts fade gently
            if is_breakout:
                score = base + 1.0 * d + float(rng.normal(0, 2.0))
                rr = 0.6 + 0.03 * d
                streak = 1 if d > 12 else 0
            else:
                score = base - 0.5 * d + float(rng.normal(0, 2.0))
                rr = 0.45 - 0.005 * d
                streak = 0
            score = float(np.clip(score, 8.0, 95.0))
            records.append(
                {
                    "concept_id": f"concept-{c_idx}",
                    "ds": pd.Timestamp(start + timedelta(days=d)),
                    "trend_score": round(score, 2),
                    "population_size": float(10 + (c_idx % 5)),
                    "reach_ratio_median": round(max(0.05, rr), 4),
                    "interaction_density_median": round(max(0.01, score / 1300.0), 4),
                    "semantic_score_mean": round(float(np.clip(0.55 + score / 250.0, 0.3, 0.95)), 4),
                    "outlier_streak": float(streak),
                    "big_channel_count": 2.0,
                    "medium_channel_count": 5.0,
                    "small_channel_count": float(3 + (c_idx % 5)),
                }
            )
    return pd.DataFrame(records)


def test_cold_start_refuses_synthetic_trajectory(tmp_path):
    registry = ModelRegistry(root_dir=tmp_path)
    engine = ForecastEngine(registry=registry)

    res = engine.generate_forecast(
        topic="Brand New Topic",
        current_score=64.0,
        history=_make_daily_history(4),  # < 7 days required
        periods=30,
    )
    assert res["forecast_status"] == "insufficient_history"
    assert res["data_source"] == "insufficient_history"
    assert res["trajectory"] == []
    assert res["horizons"] == {}
    assert res["observations_count"] == 4
    assert res["virality_model_status"] == "empirical_prior_no_trained_artifact"
    assert res["metrics"]["accuracy"]["fit_quality"] == "insufficient_data"


def test_real_history_holt_damped_conformal_forecast(tmp_path):
    registry = ModelRegistry(root_dir=tmp_path)
    engine = ForecastEngine(registry=registry)

    res = engine.generate_forecast(
        topic="AI Coding Agents",
        current_score=72.0,
        history=_make_daily_history(21, start_score=45.0, slope=1.2),
        periods=30,
    )
    assert res["forecast_status"] == "ready"
    assert res["data_source"] == "real_history"
    assert res["observations_count"] == 21
    assert len(res["trajectory"]) == 30
    assert res["metrics"]["smoothing_params"]["weekly_seasonality"] is True

    # Prediction intervals must widen with forecast horizon (conformal sqrt growth)
    first_pt = res["trajectory"][0]
    last_pt = res["trajectory"][-1]
    assert first_pt["yhat_lower"] <= first_pt["yhat"] <= first_pt["yhat_upper"]
    assert (last_pt["yhat_upper"] - last_pt["yhat_lower"]) > (first_pt["yhat_upper"] - first_pt["yhat_lower"])

    # Out-of-sample walk-forward metrics are real and finite
    acc = res["metrics"]["accuracy"]
    assert acc["observations_evaluated"] == 18  # 21 - 3 warm-up points
    assert acc["mae"] is not None and acc["mae"] >= 0.0
    assert acc["ci_coverage_pct"] is not None and acc["ci_coverage_pct"] >= 60.0


def test_offline_trainer_is_leakage_free_and_registry_serves_inference(tmp_path):
    panel = _make_longitudinal_panel(n_concepts=8, days_per_concept=40)

    # Verify trailing 7 days per concept are dropped (no unobserved future targets)
    labeled = build_forward_labeled_dataset(panel, horizon_days=7)
    assert len(labeled) == 8 * (40 - 7)
    assert len(FEATURE_COLUMNS_85) == 85

    registry = ModelRegistry(root_dir=tmp_path)
    trainer = OfflineViralityTrainer(registry=registry)
    summary = trainer.train_from_panel(panel, horizon_days=7)
    assert summary["trained"] is True
    assert summary["training_rows"] == len(labeled)
    assert summary["metrics"]["roc_auc_oof"] is not None
    assert summary["metrics"]["roc_auc_oof"] > 0.70

    # Verify ModelRegistry persists and loads cleanly
    loaded = registry.load_latest(VIRALITY_MODEL_NAME, force_reload=True)
    assert loaded is not None
    assert loaded.version == summary["version"]

    # Verify online ForecastEngine uses the pre-trained artifact without calling .fit()
    engine = ForecastEngine(registry=registry)
    res = engine.generate_forecast(
        topic="AI Coding Agents",
        current_score=74.0,
        history=_make_daily_history(20, start_score=50.0, slope=1.3),
        periods=30,
    )
    assert res["virality_model_status"] == "pretrained_registry_artifact"
    assert res["virality_model_version"] == summary["version"]
    assert VIRALITY_MODEL_NAME in res["model_used"]
    assert 0.01 <= res["test_prob"] <= 0.99
    assert len(res["metrics"]["top_features"]) > 0


def test_packaging_scorer_replaces_sha256_placeholder():
    strong = score_single_title(
        "Why 90% of AI Coding Agents Fail in Production (7 Real Fixes)",
        topic="AI Coding Agents",
    )
    weak_spam = score_single_title(
        "OMG INSANE VIDEO WATCH NOW!!!",
        topic="AI Coding Agents",
    )
    assert strong["score"] > weak_spam["score"] + 25.0
    assert strong["estimated_ctr"] > weak_spam["estimated_ctr"]
    assert strong["breakdown"]["spam_penalty"] == 0.0
    assert weak_spam["breakdown"]["spam_penalty"] > 0.0

    title_eval = evaluate_title_set(
        [weak_spam["title"], strong["title"]],
        topic="AI Coding Agents",
    )
    assert title_eval["best_title"] == strong["title"]
    assert title_eval["scoring_method"] == "packaging_feature_scorer_v1"

    idea_eval = evaluate_video_idea(
        topic="AI Coding Agents",
        ideas=[
            {
                "title": strong["title"],
                "hook": "In the first 20 seconds I show three live production agent crashes side by side.",
            }
        ],
    )
    assert idea_eval["performance_score"] >= 70.0
    assert idea_eval["evaluated_ideas"][0]["has_structured_hook"] is True


def test_ml_fastapi_propagates_request_id():
    client = TestClient(app)
    resp = client.get("/health", headers={"X-Request-Id": "req-trace-abc123"})
    assert resp.status_code == 200
    assert resp.headers["X-Request-Id"] == "req-trace-abc123"
    assert "X-Process-Time-Ms" in resp.headers
    body = resp.json()
    assert body["meta"]["request_id"] == "req-trace-abc123"
    assert body["data"]["service"] == "ml"
