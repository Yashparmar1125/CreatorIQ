"""Closed-Loop Content Execution State Machine & Published-Video Attribution Service.

Solves the single biggest blind spot in creator SaaS:
  1. Enforces a real execution workflow (`idea -> research -> script -> film -> edit ->
     scheduled -> published -> post_mortem`) instead of an unvalidated scaffold.
  2. Connects each published YouTube video back to the trend & predicted opportunity score
     that inspired it, measuring realized views, CTR, and average view percentage against
     the creator's own channel median baseline.
  3. Diagnoses root-cause bottlenecks (Packaging/CTR vs. Hook/Retention vs. Breakout Win)
     and writes verified lessons back into CreatorIQ's proactive inbox & semantic memory.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.key_pool import youtube_pool
from app.models.studio_models import ContentStage, ProactiveBrief, StudioProject

logger = logging.getLogger(__name__)

YT_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"

# Allowed forward/revision transitions in the Content Execution State Machine
ALLOWED_STAGE_TRANSITIONS: dict[ContentStage, set[ContentStage]] = {
    ContentStage.idea: {ContentStage.research, ContentStage.script, ContentStage.archived},
    ContentStage.research: {ContentStage.idea, ContentStage.script, ContentStage.archived},
    ContentStage.script: {ContentStage.research, ContentStage.film, ContentStage.scheduled, ContentStage.archived},
    ContentStage.film: {ContentStage.script, ContentStage.edit, ContentStage.archived},
    ContentStage.edit: {ContentStage.film, ContentStage.scheduled, ContentStage.published, ContentStage.archived},
    ContentStage.scheduled: {ContentStage.edit, ContentStage.published, ContentStage.archived},
    ContentStage.published: {ContentStage.post_mortem, ContentStage.archived},
    ContentStage.post_mortem: {ContentStage.archived},
    ContentStage.archived: {ContentStage.idea},
}


def validate_stage_transition(
    current: ContentStage,
    target: ContentStage,
    *,
    published_video_id: str | None = None,
) -> tuple[bool, str | None]:
    """Verify whether transitioning from `current` -> `target` obeys workflow invariants."""
    if current == target:
        return True, None
    allowed = ALLOWED_STAGE_TRANSITIONS.get(current, set())
    if target not in allowed:
        return (
            False,
            f"Invalid stage transition '{current.value}' -> '{target.value}'. "
            f"Allowed next stages: {sorted(s.value for s in allowed)}.",
        )
    if target == ContentStage.post_mortem and not (published_video_id or "").strip():
        return False, "Cannot enter 'post_mortem' stage without linking a published_youtube_video_id."
    return True, None


def compute_closed_loop_attribution(
    *,
    observed_views: int,
    baseline_median_views: float,
    predicted_opportunity_score: float | None = None,
    ctr_pct: float | None = None,
    avg_view_pct: float | None = None,
) -> dict[str, Any]:
    """
    Grade real published video performance against the creator's own baseline and diagnose
    whether outcome variance came from Packaging (CTR), Content/Hook (Retention), or Topic Fit.
    """
    baseline = max(float(baseline_median_views or 0.0), 500.0)
    views = max(0, int(observed_views or 0))
    multiplier = round(views / baseline, 2)

    if multiplier >= 2.0:
        verdict = "breakout_win"
    elif multiplier >= 1.15:
        verdict = "above_baseline"
    elif multiplier >= 0.75:
        verdict = "on_baseline"
    else:
        verdict = "underperformed"

    # Root-cause performance diagnosis matrix (CTR x Retention)
    diagnoses: list[str] = []
    next_actions: list[str] = []

    if ctr_pct is not None and avg_view_pct is not None:
        if ctr_pct < 4.0 and avg_view_pct >= 50.0:
            diagnoses.append(
                f"Packaging bottleneck: viewers who clicked stayed strong ({avg_view_pct:.1f}% AVP), "
                f"but CTR ({ctr_pct:.1f}%) limited browse distribution."
            )
            next_actions.append("Swap title + thumbnail immediately to sharpen curiosity gap without changing the video.")
        elif ctr_pct >= 6.5 and avg_view_pct < 38.0:
            diagnoses.append(
                f"Hook/delivery gap: packaging earned strong clicks ({ctr_pct:.1f}% CTR), "
                f"but viewers dropped early ({avg_view_pct:.1f}% AVP)."
            )
            next_actions.append("Tighten the first 30 seconds on your next upload to deliver the title's promise faster.")
        elif ctr_pct >= 6.0 and avg_view_pct >= 50.0:
            diagnoses.append(
                f"Compounding winner: both packaging ({ctr_pct:.1f}% CTR) and retention ({avg_view_pct:.1f}% AVP) beat healthy thresholds."
            )
            next_actions.append("Plan a follow-up sequel or deep-dive within 7 days while audience momentum is warm.")
        else:
            diagnoses.append(
                f"Moderate demand signal ({ctr_pct:.1f}% CTR, {avg_view_pct:.1f}% AVP) at {multiplier:.2f}x channel baseline."
            )
            next_actions.append("Compare your opening hook against top niche outliers before iterating on this topic.")
    else:
        if verdict == "breakout_win":
            diagnoses.append(f"Clear breakout: {views:,} views ({multiplier:.2f}x your {int(baseline):,} median baseline).")
            next_actions.append("Double down with a part-2 or complementary angle within 7–10 days.")
        elif verdict == "above_baseline":
            diagnoses.append(f"Solid outperformer at {multiplier:.2f}x channel baseline.")
            next_actions.append("Save this title/hook structure as a repeatable template in Creator Memory.")
        elif verdict == "on_baseline":
            diagnoses.append(f"Performed in line with your normal baseline ({multiplier:.2f}x).")
            next_actions.append("Test a bolder thumbnail contrast or more specific title angle next time.")
        else:
            diagnoses.append(f"Below channel baseline ({multiplier:.2f}x of {int(baseline):,} median views).")
            next_actions.append("Review whether the topic timing peaked early or the title/thumbnail lacked differentiation.")

    # Calibration comparison vs initial CreatorIQ predicted opportunity score
    calibration_note: str | None = None
    realized_score_est = round(min(100.0, max(10.0, 45.0 + (multiplier - 1.0) * 28.0)), 1)
    calibration_delta: float | None = None
    if predicted_opportunity_score is not None:
        calibration_delta = round(realized_score_est - float(predicted_opportunity_score), 1)
        if abs(calibration_delta) <= 12.0:
            calibration_note = "Realized performance closely matched initial opportunity forecast."
        elif calibration_delta > 12.0:
            calibration_note = "Outperformed forecast — your execution & packaging unlocked extra upside."
        else:
            calibration_note = "Trailed forecast — check packaging CTR, upload timing, or hook retention."

    return {
        "observed_views": views,
        "baseline_median_views": round(baseline, 1),
        "outcome_multiplier": multiplier,
        "outcome_verdict": verdict,
        "realized_score_est": realized_score_est,
        "predicted_opportunity_score": predicted_opportunity_score,
        "calibration_delta": calibration_delta,
        "calibration_note": calibration_note,
        "diagnoses": diagnoses,
        "next_actions": next_actions,
    }


class StudioPipelineService:
    """CRUD, state machine transitions, and closed-loop post-mortem attribution for creator projects."""

    async def list_projects(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        stage: str | None = None,
        limit: int = 30,
    ) -> list[dict[str, Any]]:
        q = select(StudioProject).where(StudioProject.user_id == user_id)
        if stage:
            try:
                q = q.where(StudioProject.stage == ContentStage(stage))
            except ValueError:
                pass
        q = q.order_by(desc(StudioProject.updated_at)).limit(limit)
        rows = (await db.execute(q)).scalars().all()
        return [self._serialize(p) for p in rows]

    async def create_project(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        topic: str,
        working_title: str,
        trend_id: uuid.UUID | None = None,
        strategy_session_id: uuid.UUID | None = None,
        predicted_opportunity_score: float | None = None,
        baseline_channel_median_views: float | None = None,
        thumbnail_brief: str | None = None,
        hook_script: str | None = None,
        target_publish_at: datetime | None = None,
    ) -> dict[str, Any]:
        proj = StudioProject(
            id=uuid.uuid4(),
            user_id=user_id,
            trend_id=trend_id,
            strategy_session_id=strategy_session_id,
            topic=topic.strip()[:300],
            working_title=working_title.strip()[:300],
            stage=ContentStage.idea,
            predicted_opportunity_score=predicted_opportunity_score,
            baseline_channel_median_views=baseline_channel_median_views,
            thumbnail_brief=thumbnail_brief,
            hook_script=hook_script,
            target_publish_at=target_publish_at,
        )
        db.add(proj)
        await db.commit()
        await db.refresh(proj)
        return self._serialize(proj)

    async def transition_stage(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        project_id: uuid.UUID,
        *,
        target_stage: ContentStage,
        published_youtube_video_id: str | None = None,
        working_title: str | None = None,
        hook_script: str | None = None,
        thumbnail_brief: str | None = None,
        vault_doc_url: str | None = None,
        calendar_event_id: str | None = None,
        target_publish_at: datetime | None = None,
    ) -> tuple[dict[str, Any] | None, str | None]:
        proj = (
            await db.execute(
                select(StudioProject).where(
                    StudioProject.id == project_id,
                    StudioProject.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if not proj:
            return None, "Project not found."

        effective_vid = published_youtube_video_id or proj.published_youtube_video_id
        ok, err = validate_stage_transition(proj.stage, target_stage, published_video_id=effective_vid)
        if not ok:
            return None, err

        proj.stage = target_stage
        if published_youtube_video_id:
            proj.published_youtube_video_id = published_youtube_video_id.strip()
        if target_stage == ContentStage.published and proj.published_at is None:
            proj.published_at = datetime.now(timezone.utc)
        if working_title:
            proj.working_title = working_title.strip()[:300]
        if hook_script is not None:
            proj.hook_script = hook_script
        if thumbnail_brief is not None:
            proj.thumbnail_brief = thumbnail_brief
        if vault_doc_url is not None:
            proj.vault_doc_url = vault_doc_url
        if calendar_event_id is not None:
            proj.calendar_event_id = calendar_event_id
        if target_publish_at is not None:
            proj.target_publish_at = target_publish_at

        await db.commit()
        await db.refresh(proj)
        return self._serialize(proj), None

    async def run_post_mortem(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        project_id: uuid.UUID,
        *,
        published_youtube_video_id: str | None = None,
        observed_views: int | None = None,
        baseline_median_views: float | None = None,
        ctr_pct: float | None = None,
        avg_view_pct: float | None = None,
    ) -> tuple[dict[str, Any] | None, str | None]:
        """Run closed-loop attribution for a published project and push a proactive Post-Mortem Brief."""
        proj = (
            await db.execute(
                select(StudioProject).where(
                    StudioProject.id == project_id,
                    StudioProject.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if not proj:
            return None, "Project not found."

        vid_id = (published_youtube_video_id or proj.published_youtube_video_id or "").strip()
        if not vid_id:
            return None, "A published_youtube_video_id is required to run closed-loop attribution."

        views = observed_views
        if views is None:
            live_stats = await self._fetch_video_views_1unit(vid_id)
            views = int(live_stats.get("view_count") or 0)

        baseline = float(baseline_median_views or proj.baseline_channel_median_views or 5000.0)
        report = compute_closed_loop_attribution(
            observed_views=int(views),
            baseline_median_views=baseline,
            predicted_opportunity_score=proj.predicted_opportunity_score,
            ctr_pct=ctr_pct if ctr_pct is not None else proj.measured_ctr_pct,
            avg_view_pct=avg_view_pct if avg_view_pct is not None else proj.measured_avg_view_pct,
        )

        proj.published_youtube_video_id = vid_id
        proj.baseline_channel_median_views = baseline
        proj.measured_views_7d = int(views)
        if ctr_pct is not None:
            proj.measured_ctr_pct = float(ctr_pct)
        if avg_view_pct is not None:
            proj.measured_avg_view_pct = float(avg_view_pct)
        proj.outcome_multiplier = report["outcome_multiplier"]
        proj.outcome_verdict = report["outcome_verdict"]
        proj.post_mortem_json = report
        proj.stage = ContentStage.post_mortem

        # Push proactive post-mortem card to creator's inbox
        db.add(
            ProactiveBrief(
                id=uuid.uuid4(),
                user_id=user_id,
                brief_type="post_mortem_alert",
                title=f"Post-Mortem: {proj.working_title} ({report['outcome_multiplier']}x baseline)",
                summary=report["diagnoses"][0] if report["diagnoses"] else "Attribution complete.",
                payload_json={"project_id": str(proj.id), "video_id": vid_id, **report},
            )
        )

        await db.commit()
        await db.refresh(proj)
        return self._serialize(proj), None

    async def _fetch_video_views_1unit(self, video_id: str) -> dict[str, Any]:
        api_key = await youtube_pool.get_active_key()
        if not api_key:
            return {}
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                r = await client.get(
                    YT_VIDEOS_URL,
                    params={"part": "statistics", "id": video_id, "key": api_key},
                )
                if r.status_code == 200:
                    await youtube_pool.record_usage(api_key, cost=1)
                    items = r.json().get("items") or []
                    if items:
                        stats = items[0].get("statistics") or {}
                        return {
                            "view_count": int(stats.get("viewCount") or 0),
                            "like_count": int(stats.get("likeCount") or 0),
                            "comment_count": int(stats.get("commentCount") or 0),
                        }
        except Exception as exc:
            logger.debug("1-unit video attribution fetch skipped for %s: %s", video_id, exc)
        return {}

    @staticmethod
    def _serialize(p: StudioProject) -> dict[str, Any]:
        return {
            "id": str(p.id),
            "trend_id": str(p.trend_id) if p.trend_id else None,
            "strategy_session_id": str(p.strategy_session_id) if p.strategy_session_id else None,
            "topic": p.topic,
            "working_title": p.working_title,
            "stage": p.stage.value if hasattr(p.stage, "value") else str(p.stage),
            "thumbnail_brief": p.thumbnail_brief,
            "hook_script": p.hook_script,
            "packaging_score": p.packaging_score,
            "target_publish_at": p.target_publish_at.isoformat() if p.target_publish_at else None,
            "calendar_event_id": p.calendar_event_id,
            "vault_doc_url": p.vault_doc_url,
            "published_youtube_video_id": p.published_youtube_video_id,
            "published_at": p.published_at.isoformat() if p.published_at else None,
            "predicted_opportunity_score": p.predicted_opportunity_score,
            "baseline_channel_median_views": p.baseline_channel_median_views,
            "measured_views_24h": p.measured_views_24h,
            "measured_views_7d": p.measured_views_7d,
            "measured_ctr_pct": p.measured_ctr_pct,
            "measured_avg_view_pct": p.measured_avg_view_pct,
            "outcome_multiplier": p.outcome_multiplier,
            "outcome_verdict": p.outcome_verdict,
            "post_mortem": p.post_mortem_json,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "updated_at": p.updated_at.isoformat() if p.updated_at else None,
        }


studio_pipeline_service = StudioPipelineService()
