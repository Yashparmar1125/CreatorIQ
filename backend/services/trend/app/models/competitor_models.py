"""Competitor & Breakout Channel Radar PostgreSQL models."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BIGINT,
    BOOLEAN,
    FLOAT,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class TrackedCompetitor(Base):
    """A peer or aspirational YouTube channel tracked by a creator for breakout detection."""

    __tablename__ = "tracked_competitors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    youtube_channel_id: Mapped[str] = mapped_column(String(64), nullable=False)
    channel_name: Mapped[str] = mapped_column(String(255), nullable=False)
    handle: Mapped[str | None] = mapped_column(String(128), nullable=True)
    thumbnail_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploads_playlist_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    subscriber_count: Mapped[int] = mapped_column(BIGINT, default=0, nullable=False)
    median_views_30d: Mapped[float] = mapped_column(FLOAT, default=0.0, nullable=False)
    niche: Mapped[str | None] = mapped_column(String(100), nullable=True)
    last_synced_at: Mapped[datetime | None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)

    alerts: Mapped[list["CompetitorBreakoutAlert"]] = relationship(
        "CompetitorBreakoutAlert", back_populates="competitor", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("user_id", "youtube_channel_id", name="uq_tracked_competitor_user_channel"),
    )


class CompetitorBreakoutAlert(Base):
    """An automatically detected breakout upload (>= 2.5x competitor's trimmed median views)."""

    __tablename__ = "competitor_breakout_alerts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    competitor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tracked_competitors.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    youtube_video_id: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(TIMESTAMP(timezone=True), nullable=True)
    view_count: Mapped[int] = mapped_column(BIGINT, default=0, nullable=False)
    like_count: Mapped[int] = mapped_column(BIGINT, default=0, nullable=False)
    comment_count: Mapped[int] = mapped_column(BIGINT, default=0, nullable=False)
    channel_median_views: Mapped[float] = mapped_column(FLOAT, default=0.0, nullable=False)
    reach_multiplier: Mapped[float] = mapped_column(FLOAT, default=1.0, nullable=False)
    is_acknowledged: Mapped[bool] = mapped_column(BOOLEAN, default=False, nullable=False)
    detected_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), server_default=func.now(), nullable=False)

    competitor: Mapped["TrackedCompetitor"] = relationship("TrackedCompetitor", back_populates="alerts")

    __table_args__ = (
        UniqueConstraint("user_id", "youtube_video_id", name="uq_competitor_alert_user_video"),
        Index("idx_competitor_alerts_user_detected", "user_id", "detected_at"),
    )
