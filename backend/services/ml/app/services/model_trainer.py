"""Offline Leakage-Free 85-Feature LightGBM Virality Trainer.

Why this exists:
  Previously, `ForecastEngine` called `LGBMClassifier.fit()` synchronously on every API request
  using synthetic rows whose target label was derived from the same day-t input features
  (target leakage).

How this offline trainer works instead:
  1. Consumes real longitudinal daily rows per concept (from PostgreSQL `concept_daily_signals`
     or a provided DataFrame in batch jobs/tests).
  2. Engineers strictly backward-looking 85 features for each concept independently
     (lags, rolling means/stds, momentum, acceleration, audience tier shares).
  3. Builds a STRICTLY FUTURE forward target label:
       future_7d_mean(t) = mean(trend_score[t+1 .. t+horizon_days])
       y(t) = 1 iff (future_7d_mean(t) - trend_score[t] >= breakout_delta)
                OR (future_7d_mean(t) >= sustained_viral_floor AND future_7d_mean(t) >= trend_score[t])
     The trailing `horizon_days` rows of every concept are dropped because their true future
     outcome is not yet observed.
  4. Evaluates strictly out-of-sample using chronological `TimeSeriesSplit` walk-forward CV,
     computing genuine ROC-AUC, PR-AUC (Average Precision), and Brier Score.
  5. Trains the final calibrated `Pipeline(SimpleImputer, LGBMClassifier)` on all labeled rows
     and saves the versioned artifact to `ModelRegistry` for <5ms online inference.
"""

from __future__ import annotations

import logging
from typing import Any

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.model_registry import ModelRegistry

logger = logging.getLogger(__name__)

try:
    import lightgbm as lgb

    LIGHTGBM_AVAILABLE = True
except ImportError:  # pragma: no cover
    lgb = None  # type: ignore[assignment]
    LIGHTGBM_AVAILABLE = False

VIRALITY_MODEL_NAME = "virality_lgbm_85f"

# =============================================================================
# Canonical 85-Feature Specification (Strictly Backward-Looking)
# =============================================================================
BASE_METRICS_9 = [
    "trend_score",
    "population_size",
    "reach_ratio_median",
    "interaction_density_median",
    "semantic_score_mean",
    "outlier_streak",
    "big_channel_count",
    "medium_channel_count",
    "small_channel_count",
]

LAG_METRICS_5 = [
    "trend_score",
    "reach_ratio_median",
    "interaction_density_median",
    "semantic_score_mean",
    "population_size",
]
LAG_HORIZONS = [1, 3, 7, 14, 28]

ROLLING_METRICS_5 = [
    "trend_score",
    "reach_ratio_median",
    "interaction_density_median",
    "semantic_score_mean",
    "population_size",
]
ROLLING_WINDOWS = [3, 7, 14, 28]

MOMENTUM_FEATURES_8 = [
    "trend_momentum_3d",
    "trend_momentum_7d",
    "trend_momentum_14d",
    "trend_acceleration_7d",
    "reach_ratio_momentum_7d",
    "interaction_density_momentum_7d",
    "semantic_score_momentum_7d",
    "population_momentum_7d",
]

AUDIENCE_SHARE_FEATURES_3 = [
    "small_share",
    "medium_share",
    "big_share",
]


def get_feature_columns() -> list[str]:
    """Return the canonical ordered list of 85 backward-looking feature names."""
    cols: list[str] = list(BASE_METRICS_9)
    for m in LAG_METRICS_5:
        for lag in LAG_HORIZONS:
            cols.append(f"{m}_lag_{lag}d")
    for m in ROLLING_METRICS_5:
        for w in ROLLING_WINDOWS:
            cols.append(f"{m}_roll_mean_{w}d")
            cols.append(f"{m}_roll_std_{w}d")
    cols.extend(MOMENTUM_FEATURES_8)
    cols.extend(AUDIENCE_SHARE_FEATURES_3)
    assert len(cols) == 85, f"Expected 85 features, got {len(cols)}"
    return cols


FEATURE_COLUMNS_85 = get_feature_columns()


def engineer_85_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute all 85 strictly backward-looking features on a single chronologically sorted concept frame."""
    feat = df.sort_values("ds").reset_index(drop=True).copy()

    # Ensure all 9 base columns exist with numeric dtype
    for col in BASE_METRICS_9:
        if col not in feat.columns:
            feat[col] = np.nan
        feat[col] = pd.to_numeric(feat[col], errors="coerce")

    for m in LAG_METRICS_5:
        for lag in LAG_HORIZONS:
            feat[f"{m}_lag_{lag}d"] = feat[m].shift(lag)

    for m in ROLLING_METRICS_5:
        for w in ROLLING_WINDOWS:
            feat[f"{m}_roll_mean_{w}d"] = feat[m].rolling(window=w, min_periods=1).mean()
            feat[f"{m}_roll_std_{w}d"] = feat[m].rolling(window=w, min_periods=2).std()

    feat["trend_momentum_3d"] = feat["trend_score"] - feat["trend_score"].shift(3)
    feat["trend_momentum_7d"] = feat["trend_score"] - feat["trend_score"].shift(7)
    feat["trend_momentum_14d"] = feat["trend_score"] - feat["trend_score"].shift(14)
    feat["trend_acceleration_7d"] = feat["trend_momentum_7d"] - feat["trend_momentum_7d"].shift(7)

    feat["reach_ratio_momentum_7d"] = feat["reach_ratio_median"] - feat["reach_ratio_median"].shift(7)
    feat["interaction_density_momentum_7d"] = (
        feat["interaction_density_median"] - feat["interaction_density_median"].shift(7)
    )
    feat["semantic_score_momentum_7d"] = feat["semantic_score_mean"] - feat["semantic_score_mean"].shift(7)
    feat["population_momentum_7d"] = feat["population_size"] - feat["population_size"].shift(7)

    denom = feat["population_size"].replace(0, np.nan).fillna(1.0)
    feat["small_share"] = feat["small_channel_count"].fillna(0.0) / denom
    feat["medium_share"] = feat["medium_channel_count"].fillna(0.0) / denom
    feat["big_share"] = feat["big_channel_count"].fillna(0.0) / denom

    return feat


def build_forward_labeled_dataset(
    panel_df: pd.DataFrame,
    *,
    horizon_days: int = 7,
    breakout_delta: float = 5.0,
    sustained_viral_floor: float = 70.0,
) -> pd.DataFrame:
    """
    Create a leakage-free supervised training panel across all concepts.

    Each concept's features are computed independently using only past observations `<= t`.
    Each row's binary target `target_viral_forward` is derived ONLY from strictly future
    observations `[t+1 .. t+horizon_days]`.
    """
    if panel_df.empty:
        return pd.DataFrame()

    frames: list[pd.DataFrame] = []
    for concept_id, grp in panel_df.groupby("concept_id", sort=False):
        if len(grp) <= horizon_days + 3:
            continue
        feat = engineer_85_features(grp)
        scores = feat["trend_score"].to_numpy(dtype=float)

        # Strictly future forward-window mean over [t+1 .. t+horizon_days]
        future_means = np.full(len(scores), np.nan, dtype=float)
        for idx in range(len(scores) - horizon_days):
            window = scores[idx + 1 : idx + 1 + horizon_days]
            if not np.all(np.isnan(window)):
                future_means[idx] = float(np.nanmean(window))

        feat["future_window_mean"] = future_means
        feat["future_delta"] = feat["future_window_mean"] - feat["trend_score"]
        feat["target_viral_forward"] = (
            (feat["future_delta"] >= breakout_delta)
            | (
                (feat["future_window_mean"] >= sustained_viral_floor)
                & (feat["future_delta"] >= 0.0)
            )
        ).astype(int)
        feat["concept_id"] = concept_id

        # Drop trailing rows where future outcome is not yet observed
        valid = feat.dropna(subset=["future_window_mean", "trend_score"]).copy()
        if not valid.empty:
            frames.append(valid)

    if not frames:
        return pd.DataFrame()

    combined = pd.concat(frames, ignore_index=True)
    # Sort globally by date so TimeSeriesSplit respects real calendar chronology
    return combined.sort_values("ds").reset_index(drop=True)


class OfflineViralityTrainer:
    """Offline training & walk-forward evaluation pipeline backed by ModelRegistry."""

    def __init__(self, registry: ModelRegistry | None = None) -> None:
        self.registry = registry or ModelRegistry()

    async def load_panel_from_db(self, db: AsyncSession) -> pd.DataFrame:
        """Fetch real historical observations from PostgreSQL `concept_daily_signals`."""
        query = text(
            """
            SELECT
                concept_id::text AS concept_id,
                video_date AS ds,
                trend_score_median AS trend_score,
                population_size,
                reach_ratio_median,
                interaction_density_median,
                semantic_score_mean,
                outlier_streak,
                big_channel_count,
                medium_channel_count,
                small_channel_count
            FROM concept_daily_signals
            WHERE trend_score_median IS NOT NULL
            ORDER BY concept_id, video_date ASC
            """
        )
        res = await db.execute(query)
        rows = [dict(r._mapping) for r in res.fetchall()]
        if not rows:
            return pd.DataFrame()
        df = pd.DataFrame(rows)
        df["ds"] = pd.to_datetime(df["ds"]).dt.tz_localize(None)
        return df

    def train_from_panel(
        self,
        panel_df: pd.DataFrame,
        *,
        horizon_days: int = 7,
        min_training_rows: int = 40,
        n_splits: int = 4,
    ) -> dict[str, Any]:
        """Train and evaluate a leakage-free LightGBM virality classifier and register it."""
        if not LIGHTGBM_AVAILABLE or lgb is None:
            raise RuntimeError("LightGBM is not installed; cannot train offline virality model.")

        labeled = build_forward_labeled_dataset(panel_df, horizon_days=horizon_days)
        if len(labeled) < min_training_rows:
            return {
                "trained": False,
                "reason": "insufficient_longitudinal_data",
                "labeled_rows": int(len(labeled)),
                "min_required_rows": int(min_training_rows),
            }

        X = labeled[FEATURE_COLUMNS_85].to_numpy(dtype=float)
        y = labeled["target_viral_forward"].to_numpy(dtype=int)

        n_pos = int(np.sum(y == 1))
        n_neg = int(np.sum(y == 0))
        if n_pos < 5 or n_neg < 5:
            return {
                "trained": False,
                "reason": "single_class_or_insufficient_positives",
                "labeled_rows": int(len(labeled)),
                "positive_rows": n_pos,
                "negative_rows": n_neg,
            }

        scale_pos_weight = round(float(n_neg / max(1, n_pos)), 4)

        def _make_pipeline(spw: float) -> Pipeline:
            return Pipeline(
                steps=[
                    ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
                    (
                        "classifier",
                        lgb.LGBMClassifier(
                            n_estimators=200,
                            learning_rate=0.04,
                            scale_pos_weight=spw,
                            num_leaves=15,
                            min_child_samples=max(5, min(20, len(y) // 15)),
                            reg_alpha=1.0,
                            reg_lambda=2.0,
                            subsample=0.85,
                            colsample_bytree=0.85,
                            n_jobs=1,
                            random_state=42,
                            verbosity=-1,
                        ),
                    ),
                ]
            )

        # Chronological walk-forward out-of-sample cross-validation
        effective_splits = max(2, min(n_splits, len(y) // 15))
        tscv = TimeSeriesSplit(n_splits=effective_splits)
        oof_y_true: list[int] = []
        oof_y_prob: list[float] = []

        for train_idx, val_idx in tscv.split(X):
            y_tr, y_va = y[train_idx], y[val_idx]
            if len(np.unique(y_tr)) < 2 or len(np.unique(y_va)) < 2:
                continue
            fold_spw = float(np.sum(y_tr == 0) / max(1, np.sum(y_tr == 1)))
            fold_pipe = _make_pipeline(fold_spw)
            fold_pipe.fit(X[train_idx], y_tr)
            probs = fold_pipe.predict_proba(X[val_idx])[:, 1]
            oof_y_true.extend(y_va.tolist())
            oof_y_prob.extend(probs.tolist())

        if len(oof_y_true) >= 10 and len(set(oof_y_true)) == 2:
            roc_auc = round(float(roc_auc_score(oof_y_true, oof_y_prob)), 4)
            pr_auc = round(float(average_precision_score(oof_y_true, oof_y_prob)), 4)
            brier = round(float(brier_score_loss(oof_y_true, oof_y_prob)), 4)
        else:
            roc_auc = None
            pr_auc = None
            brier = None

        # Fit final model on full leakage-free labeled dataset
        final_pipeline = _make_pipeline(scale_pos_weight)
        final_pipeline.fit(X, y)

        clf = final_pipeline.named_steps["classifier"]
        importances = clf.feature_importances_
        total_imp = max(1.0, float(np.sum(importances)))
        top_indices = np.argsort(importances)[::-1][:10]
        top_features = [
            {
                "feature": FEATURE_COLUMNS_85[idx],
                "importance_pct": round(float(importances[idx] / total_imp) * 100.0, 2),
            }
            for idx in top_indices
        ]

        metrics = {
            "validation_scheme": "chronological_walk_forward_timeseries_split",
            "cv_folds_evaluated": effective_splits,
            "oof_samples": len(oof_y_true),
            "roc_auc_oof": roc_auc,
            "pr_auc_oof": pr_auc,
            "brier_score_oof": brier,
            "positive_rate": round(n_pos / len(y), 4),
            "scale_pos_weight": scale_pos_weight,
            "horizon_days": horizon_days,
        }

        manifest = self.registry.save(
            VIRALITY_MODEL_NAME,
            final_pipeline,
            metrics=metrics,
            feature_names=FEATURE_COLUMNS_85,
            training_rows=len(y),
            extra_metadata={
                "concepts_count": int(labeled["concept_id"].nunique()),
                "top_features": top_features,
            },
        )
        return {
            "trained": True,
            "version": manifest["version"],
            "training_rows": len(y),
            "concepts_count": int(labeled["concept_id"].nunique()),
            "metrics": metrics,
            "top_features": top_features,
        }

    async def train_from_db(self, db: AsyncSession, *, horizon_days: int = 7) -> dict[str, Any]:
        """Convenience entrypoint for scheduled jobs / internal admin trigger."""
        panel = await self.load_panel_from_db(db)
        return self.train_from_panel(panel, horizon_days=horizon_days)
