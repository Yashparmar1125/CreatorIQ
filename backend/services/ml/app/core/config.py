import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Get root .env path relative to this file
env_path = os.path.join(os.path.dirname(__file__), "../../../../.env")
default_artifacts_dir = str((Path(__file__).resolve().parents[2] / "artifacts" / "models").resolve())


class Settings(BaseSettings):
    service_name: str = "ml"
    environment: str = "development"

    database_url: str = "postgresql+asyncpg://creatoriq:creatoriq@localhost:5432/creatoriq"
    internal_service_token: str = "change-me"
    evaluation_log_path: str = "logs/ml_evaluations.jsonl"

    # Model Registry & MLOps
    model_registry_dir: str = default_artifacts_dir
    mlflow_tracking_uri: str = ""
    min_forecast_observations: int = 7
    min_seasonal_observations: int = 14
    conformal_alpha: float = 0.10  # 90% prediction intervals

    model_config = SettingsConfigDict(env_file=env_path, extra="ignore")


settings = Settings()
