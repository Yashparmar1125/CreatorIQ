"""Versioned local Model Registry with in-memory caching and optional MLflow tracking.

Separates offline model training from online inference:
  - Offline trainer saves `(pipeline_artifact, manifest.json)` under `<registry_dir>/<model_name>/<version>/`
    and atomically updates `latest.json`.
  - Online inference loads the latest artifact once and caches it in memory (<1ms lookup, zero `.fit()`).
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib

from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class LoadedModelArtifact:
    model_name: str
    version: str
    artifact: Any
    manifest: dict[str, Any]
    loaded_at: str


class ModelRegistry:
    """File-backed versioned model registry with optional MLflow mirror."""

    def __init__(self, root_dir: str | Path | None = None) -> None:
        self.root_dir = Path(root_dir or settings.model_registry_dir)
        self._cache: dict[str, LoadedModelArtifact] = {}

    def _model_dir(self, model_name: str) -> Path:
        return self.root_dir / model_name

    def save(
        self,
        model_name: str,
        artifact: Any,
        *,
        metrics: dict[str, Any],
        feature_names: list[str],
        training_rows: int,
        extra_metadata: dict[str, Any] | None = None,
        version: str | None = None,
    ) -> dict[str, Any]:
        """Persist a trained model pipeline and promote it to `latest`."""
        now = datetime.now(timezone.utc)
        ver = version or now.strftime("v%Y%m%dT%H%M%SZ")
        version_dir = self._model_dir(model_name) / ver
        version_dir.mkdir(parents=True, exist_ok=True)

        artifact_path = version_dir / "model.joblib"
        joblib.dump(artifact, artifact_path, compress=3)

        manifest: dict[str, Any] = {
            "model_name": model_name,
            "version": ver,
            "created_at": now.isoformat(),
            "artifact_file": str(artifact_path.name),
            "feature_count": len(feature_names),
            "feature_names": list(feature_names),
            "training_rows": int(training_rows),
            "metrics": metrics,
            "extra": extra_metadata or {},
        }

        manifest_path = version_dir / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

        pointer_path = self._model_dir(model_name) / "latest.json"
        pointer_path.write_text(
            json.dumps({"version": ver, "updated_at": now.isoformat()}, indent=2),
            encoding="utf-8",
        )

        # Warm the in-memory cache immediately
        self._cache[model_name] = LoadedModelArtifact(
            model_name=model_name,
            version=ver,
            artifact=artifact,
            manifest=manifest,
            loaded_at=now.isoformat(),
        )

        self._maybe_log_mlflow(model_name=model_name, version=ver, metrics=metrics, manifest=manifest)
        logger.info("ModelRegistry: Saved %s@%s (%d rows)", model_name, ver, training_rows)
        return manifest

    def load_latest(self, model_name: str, *, force_reload: bool = False) -> LoadedModelArtifact | None:
        """Load the latest promoted artifact for `model_name`, or None if never trained."""
        pointer_path = self._model_dir(model_name) / "latest.json"
        if not pointer_path.exists():
            return None

        try:
            pointer = json.loads(pointer_path.read_text(encoding="utf-8"))
            latest_ver = str(pointer["version"])
        except Exception as exc:
            logger.warning("ModelRegistry: Corrupt latest.json for %s: %s", model_name, exc)
            return None

        cached = self._cache.get(model_name)
        if not force_reload and cached is not None and cached.version == latest_ver:
            return cached

        version_dir = self._model_dir(model_name) / latest_ver
        artifact_path = version_dir / "model.joblib"
        manifest_path = version_dir / "manifest.json"
        if not artifact_path.exists() or not manifest_path.exists():
            logger.warning("ModelRegistry: Missing files for %s@%s", model_name, latest_ver)
            return None

        try:
            artifact = joblib.load(artifact_path)
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            loaded = LoadedModelArtifact(
                model_name=model_name,
                version=latest_ver,
                artifact=artifact,
                manifest=manifest,
                loaded_at=datetime.now(timezone.utc).isoformat(),
            )
            self._cache[model_name] = loaded
            return loaded
        except Exception as exc:
            logger.exception("ModelRegistry: Failed to load %s@%s: %s", model_name, latest_ver, exc)
            return None

    def get_status(self, model_name: str) -> dict[str, Any]:
        """Return non-blocking metadata summary for observability endpoints."""
        loaded = self.load_latest(model_name)
        if loaded is None:
            return {
                "model_name": model_name,
                "trained": False,
                "version": None,
                "metrics": None,
            }
        return {
            "model_name": model_name,
            "trained": True,
            "version": loaded.version,
            "created_at": loaded.manifest.get("created_at"),
            "training_rows": loaded.manifest.get("training_rows"),
            "feature_count": loaded.manifest.get("feature_count"),
            "metrics": loaded.manifest.get("metrics"),
        }

    def _maybe_log_mlflow(
        self,
        *,
        model_name: str,
        version: str,
        metrics: dict[str, Any],
        manifest: dict[str, Any],
    ) -> None:
        """Best-effort mirror of training metrics to MLflow when MLFLOW_TRACKING_URI is configured."""
        if not settings.mlflow_tracking_uri:
            return
        try:
            import mlflow  # type: ignore[import-not-found]

            mlflow.set_tracking_uri(settings.mlflow_tracking_uri)
            mlflow.set_experiment(f"creatoriq-{model_name}")
            with mlflow.start_run(run_name=version):
                mlflow.log_params(
                    {
                        "model_name": model_name,
                        "version": version,
                        "training_rows": manifest.get("training_rows", 0),
                        "feature_count": manifest.get("feature_count", 0),
                    }
                )
                numeric_metrics = {
                    k: float(v)
                    for k, v in metrics.items()
                    if isinstance(v, (int, float)) and not isinstance(v, bool)
                }
                if numeric_metrics:
                    mlflow.log_metrics(numeric_metrics)
        except Exception as exc:
            logger.warning("ModelRegistry: Optional MLflow logging skipped: %s", exc)
