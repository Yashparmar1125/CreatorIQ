"""Phase 4 Creator Studio Endpoints:
- Closed-Loop Content Execution State Machine & Published-Video Attribution (`/studio/projects`)
- Transcript & First-30s Hook Deconstruction (`/studio/hooks/analyze`)
- Multimodal Title + Thumbnail Packaging Lab (`/studio/packaging/evaluate`)
- Proactive Autonomous Briefs Inbox (`/studio/briefs`)
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import UserContext, get_user_context
from app.core.observability import get_request_id
from app.models.studio_models import ContentStage
from app.services.packaging_lab import packaging_lab
from app.services.proactive_briefs import proactive_brief_service
from app.services.studio_pipeline import studio_pipeline_service
from app.services.transcript_analyzer import transcript_hook_analyzer

router = APIRouter()


class CreateStudioProjectBody(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)
    working_title: str = Field(..., min_length=2, max_length=300)
    trend_id: str | None = None
    strategy_session_id: str | None = None
    predicted_opportunity_score: float | None = Field(default=None, ge=0.0, le=100.0)
    baseline_channel_median_views: float | None = Field(default=None, ge=0.0)
    thumbnail_brief: str | None = None
    hook_script: str | None = None
    target_publish_at: datetime | None = None


class TransitionStageBody(BaseModel):
    stage: ContentStage
    published_youtube_video_id: str | None = None
    working_title: str | None = None
    hook_script: str | None = None
    thumbnail_brief: str | None = None
    vault_doc_url: str | None = None
    calendar_event_id: str | None = None
    target_publish_at: datetime | None = None


class PostMortemBody(BaseModel):
    published_youtube_video_id: str | None = None
    observed_views: int | None = Field(default=None, ge=0)
    baseline_median_views: float | None = Field(default=None, ge=0.0)
    ctr_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    avg_view_pct: float | None = Field(default=None, ge=0.0, le=200.0)


class AnalyzeHookBody(BaseModel):
    youtube_video_id: str | None = None
    transcript_text: str | None = None
    segments: list[dict[str, Any]] | None = None
    creator_niche: str = ""
    use_llm_blueprint: bool = False


class EvaluatePackagingBody(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    thumbnail_text: str = Field(default="", max_length=150)
    thumbnail_url: str | None = None
    topic: str = ""
    competing_titles: list[str] = Field(default_factory=list)
    use_vision_llm: bool = True


# ─────────────────────────────────────────────────────────────────────────────
# 1. Closed-Loop Studio Projects & Attribution
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/studio/projects")
async def list_studio_projects(
    stage: str | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    projects = await studio_pipeline_service.list_projects(db, user.user_id, stage=stage, limit=limit)
    return {"data": {"projects": projects, "count": len(projects)}, "meta": {"request_id": get_request_id()}}


@router.post("/studio/projects")
async def create_studio_project(
    body: CreateStudioProjectBody,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    t_uuid = None
    if body.trend_id:
        try:
            t_uuid = uuid.UUID(body.trend_id)
        except ValueError:
            pass
    s_uuid = None
    if body.strategy_session_id:
        try:
            s_uuid = uuid.UUID(body.strategy_session_id)
        except ValueError:
            pass

    proj = await studio_pipeline_service.create_project(
        db,
        user.user_id,
        topic=body.topic,
        working_title=body.working_title,
        trend_id=t_uuid,
        strategy_session_id=s_uuid,
        predicted_opportunity_score=body.predicted_opportunity_score,
        baseline_channel_median_views=body.baseline_channel_median_views,
        thumbnail_brief=body.thumbnail_brief,
        hook_script=body.hook_script,
        target_publish_at=body.target_publish_at,
    )
    return {"data": proj, "meta": {"request_id": get_request_id()}}


@router.patch("/studio/projects/{project_id}/stage")
async def transition_project_stage(
    project_id: str,
    body: TransitionStageBody,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        pid = uuid.UUID(project_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid project ID")

    proj, err = await studio_pipeline_service.transition_stage(
        db,
        user.user_id,
        pid,
        target_stage=body.stage,
        published_youtube_video_id=body.published_youtube_video_id,
        working_title=body.working_title,
        hook_script=body.hook_script,
        thumbnail_brief=body.thumbnail_brief,
        vault_doc_url=body.vault_doc_url,
        calendar_event_id=body.calendar_event_id,
        target_publish_at=body.target_publish_at,
    )
    if err:
        code = status.HTTP_404_NOT_FOUND if "not found" in err.lower() else status.HTTP_422_UNPROCESSABLE_ENTITY
        raise HTTPException(status_code=code, detail=err)
    return {"data": proj, "meta": {"request_id": get_request_id()}}


@router.post("/studio/projects/{project_id}/post-mortem")
async def run_project_post_mortem(
    project_id: str,
    body: PostMortemBody = PostMortemBody(),
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        pid = uuid.UUID(project_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid project ID")

    proj, err = await studio_pipeline_service.run_post_mortem(
        db,
        user.user_id,
        pid,
        published_youtube_video_id=body.published_youtube_video_id,
        observed_views=body.observed_views,
        baseline_median_views=body.baseline_median_views,
        ctr_pct=body.ctr_pct,
        avg_view_pct=body.avg_view_pct,
    )
    if err:
        code = status.HTTP_404_NOT_FOUND if "not found" in err.lower() else status.HTTP_422_UNPROCESSABLE_ENTITY
        raise HTTPException(status_code=code, detail=err)
    return {"data": proj, "meta": {"request_id": get_request_id()}}


# ─────────────────────────────────────────────────────────────────────────────
# 2. Transcript & First-30s Hook Deconstruction
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/studio/hooks/analyze")
async def analyze_video_hook(
    body: AnalyzeHookBody,
    user: UserContext = Depends(get_user_context),
) -> dict[str, Any]:
    result = await transcript_hook_analyzer.analyze(
        youtube_video_id=body.youtube_video_id,
        transcript_text=body.transcript_text,
        segments=body.segments,
        creator_niche=body.creator_niche,
        use_llm_blueprint=body.use_llm_blueprint,
    )
    return {"data": result, "meta": {"request_id": get_request_id()}}


# ─────────────────────────────────────────────────────────────────────────────
# 3. Multimodal Packaging Lab (Title + Thumbnail Co-Design)
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/studio/packaging/evaluate")
async def evaluate_packaging(
    body: EvaluatePackagingBody,
    user: UserContext = Depends(get_user_context),
) -> dict[str, Any]:
    result = await packaging_lab.evaluate(
        title=body.title,
        thumbnail_text=body.thumbnail_text,
        thumbnail_url=body.thumbnail_url,
        topic=body.topic,
        competing_titles=body.competing_titles,
        use_vision_llm=body.use_vision_llm,
    )
    return {"data": result, "meta": {"request_id": get_request_id()}}


# ─────────────────────────────────────────────────────────────────────────────
# 4. Proactive Autonomous Briefs Inbox
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/studio/briefs")
async def list_proactive_briefs(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=20, ge=1, le=50),
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    briefs = await proactive_brief_service.list_briefs(db, user.user_id, unread_only=unread_only, limit=limit)
    return {"data": {"briefs": briefs, "count": len(briefs)}, "meta": {"request_id": get_request_id()}}


@router.post("/studio/briefs/generate-weekly")
async def generate_weekly_brief(
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    brief = await proactive_brief_service.generate_weekly_brief_for_user(db, user.user_id)
    return {"data": brief, "meta": {"request_id": get_request_id()}}


@router.post("/studio/briefs/{brief_id}/read")
async def mark_brief_read(
    brief_id: str,
    user: UserContext = Depends(get_user_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        bid = uuid.UUID(brief_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid brief ID")
    ok = await proactive_brief_service.mark_read(db, user.user_id, bid)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brief not found")
    return {"data": {"read": True, "brief_id": brief_id}, "meta": {"request_id": get_request_id()}}
