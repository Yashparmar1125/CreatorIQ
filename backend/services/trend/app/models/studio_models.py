"""Phase 4 Studio Execution Pipeline, Closed-Loop Video Attribution & Proactive Brief models."""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import BIGINT, BOOLEAN, FLOAT, Enum, Index, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ContentStage(str, enum.Enum):
    idea = "idea"
    research = "research"
    script = "script"
    film = "film"
    edit = "edit"
    scheduled = "scheduled"
    published = "published"
    post_mortem = "post_mortem"
    archived = "archived"


class StudioProject(Base):
    """
    End-to-end Content Execution & Closed-Loop Attribution record.
    Connects a discovered Trend / Strategy Chat -> Packaging & Script -> Calendar/Vault ->
    Published YouTube Video ID -> Measured 24h/7d Performance vs. Channel Baseline -> Post-Mortem.
    """

    __tablename__ = "studio_projects"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    trend_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True, nullable=True)
    strategy_session_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    topic: Mapped[str] = mapped_column(String(300), nullable=False)
    working_title: Mapped[str] = mapped_column(String(300), nullable=False)
    stage: Mapped[ContentStage] = mapped_column(
        Enum(ContentStage, name="studio_content_stage"),
        default=ContentStage.idea,
        nullable=False,
    )

    # Packaging & Workspace Links
    thumbnail_brief: Mapped[str | None] = mapped_column(Text, nullable=True)
    hook_script: Mapped[str | None] = mapped_column(Text, nullable=True)
    packaging_score: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    target_publish_at: Mapped[datetime | None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    calendar_event_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    vault_doc_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Closed-Loop Attribution & Real Outcome Ground Truth
    published_youtube_video_id: Mapped[str | None] = mapped_column(String(32), index=True, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    predicted_opportunity_score: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    baseline_channel_median_views: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    measured_views_24h: Mapped[int | None] = mapped_column(BIGINT, nullable=True)
    measured_views_7d: Mapped[int | None] = mapped_column(BIGINT, nullable=True)
    measured_ctr_pct: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    measured_avg_view_pct: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    outcome_multiplier: Mapped[float | None] = mapped_column(FLOAT, nullable=True)
    outcome_verdict: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)
    post_mortem_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        Index("idx_studio_projects_user_stage", "user_id", "stage"),
    )


class ProactiveBrief(Base):
    """Autonomous pushed deliverables (Weekly Opportunity Brief, Breakout Digest, Post-Mortem)."""

    __tablename__ = "proactive_briefs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    brief_type: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    is_read: Mapped[bool] = mapped_column(BOOLEAN, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index("idx_proactive_briefs_user_created", "user_id", "created_at"),
    )
