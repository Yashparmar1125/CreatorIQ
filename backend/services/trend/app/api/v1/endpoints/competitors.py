"""Competitor & Breakout Channel Radar REST endpoints."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import UserContext, get_user_context
from app.core.observability import get_request_id
from app.services.competitor_radar import competitor_radar_service

router = APIRouter()


class TrackCompetitorBody(BaseModel):
    youtube_channel_id: str = Field(..., min_length=4, max_length=64)
    channel_name: str | None = Field(default=None, max_length=255)
    handle: str | None = Field(default=None, max_length=128)
    niche: str | None = Field(default=None, max_length=100)
    subscriber_count: int = Field(default=0, ge=0)


class SyncCompetitorsBody(BaseModel):
    min_multiplier: float = Field(default=2.5, ge=1.5, le=20.0)
    max_age_days: int = Field(default=14, ge=1, le=90)


@router.get("/competitors")
async def list_competitors(
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    items = await competitor_radar_service.list_competitors(db, user.user_id)
    return {"data": {"competitors": items, "count": len(items)}, "meta": {"request_id": get_request_id()}}


@router.post("/competitors")
async def track_competitor(
    body: TrackCompetitorBody,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    comp = await competitor_radar_service.track_competitor(
        db,
        user.user_id,
        youtube_channel_id=body.youtube_channel_id,
        channel_name=body.channel_name,
        handle=body.handle,
        niche=body.niche,
        subscriber_count=body.subscriber_count,
    )
    return {"data": comp, "meta": {"request_id": get_request_id()}}


@router.delete("/competitors/{competitor_id}")
async def untrack_competitor(
    competitor_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        cid = uuid.UUID(competitor_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid competitor ID")
    removed = await competitor_radar_service.untrack_competitor(db, user.user_id, cid)
    if not removed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Competitor not found")
    return {"data": {"deleted": True, "competitor_id": competitor_id}, "meta": {"request_id": get_request_id()}}


@router.post("/competitors/sync")
async def sync_competitors(
    body: SyncCompetitorsBody = SyncCompetitorsBody(),
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    summary = await competitor_radar_service.sync_user_competitors(
        db,
        user.user_id,
        min_multiplier=body.min_multiplier,
        max_age_days=body.max_age_days,
    )
    return {"data": summary, "meta": {"request_id": get_request_id()}}


@router.get("/competitors/alerts")
async def list_competitor_alerts(
    min_multiplier: float = Query(default=2.0, ge=1.0, le=50.0),
    unacknowledged_only: bool = Query(default=False),
    limit: int = Query(default=15, ge=1, le=50),
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    alerts = await competitor_radar_service.list_breakout_alerts(
        db,
        user.user_id,
        min_multiplier=min_multiplier,
        unacknowledged_only=unacknowledged_only,
        limit=limit,
    )
    return {"data": {"alerts": alerts, "count": len(alerts)}, "meta": {"request_id": get_request_id()}}


@router.post("/competitors/alerts/{alert_id}/acknowledge")
async def acknowledge_competitor_alert(
    alert_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        aid = uuid.UUID(alert_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid alert ID")
    ok = await competitor_radar_service.acknowledge_alert(db, user.user_id, aid)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    return {"data": {"acknowledged": True, "alert_id": alert_id}, "meta": {"request_id": get_request_id()}}
