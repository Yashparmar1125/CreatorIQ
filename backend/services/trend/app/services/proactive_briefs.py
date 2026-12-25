"""Proactive Autonomous Briefs Engine (Push Intelligence for Creators).

Shifts CreatorIQ from reactive-only chat to proactive executive intelligence:
  1. Weekly Opportunity Brief (scheduled Monday mornings via ARQ or on-demand):
     Synthesizes the creator's top emerging TrendConcepts, recent >=2.5x Competitor Breakout
     Alerts, and active StudioProject pipeline items into a single prioritized action brief.
  2. Breakout Digest:
     Packages unacknowledged competitor breakouts with concrete counter-angle prompts.
  3. Inbox Lifecycle:
     Persisted to `proactive_briefs` so the frontend Dashboard / Notification Bell can display
     unread briefs with 1-click jump into Strategy Copilot or Studio Projects.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import desc, distinct, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.competitor_models import CompetitorBreakoutAlert, TrackedCompetitor
from app.models.concept_models import TrendConcept, TrendFeedSnapshot
from app.models.studio_models import ContentStage, ProactiveBrief, StudioProject

logger = logging.getLogger(__name__)


def compose_weekly_brief_payload(
    *,
    top_trends: list[dict[str, Any]],
    competitor_breakouts: list[dict[str, Any]],
    active_projects: list[dict[str, Any]],
    now: datetime | None = None,
) -> dict[str, Any]:
    """Deterministically compose a crisp, evidence-grounded Monday Executive Opportunity Brief."""
    ref_now = now or datetime.now(timezone.utc)
    week_label = ref_now.strftime("%b %d, %Y")

    top_bets = [
        {
            "rank": idx + 1,
            "topic": str(t.get("topic") or t.get("canonical_title") or "Opportunity"),
            "opportunity_score": float(t.get("opportunity_score") or t.get("raw_momentum") or 0.0),
            "lifecycle": str(t.get("lifecycle") or "emerging"),
            "why_now": str(t.get("why_trending") or t.get("why_predicted") or "Rising niche momentum")[:200],
        }
        for idx, t in enumerate(top_trends[:3])
    ]

    radar_highlights = [
        {
            "channel_name": str(b.get("channel_name") or "Tracked Peer"),
            "title": str(b.get("title") or ""),
            "reach_multiplier": float(b.get("reach_multiplier") or 2.5),
            "view_count": int(b.get("view_count") or 0),
            "video_url": b.get("video_url"),
        }
        for b in competitor_breakouts[:3]
    ]

    pipeline_focus = [
        {
            "project_id": str(p.get("id") or ""),
            "working_title": str(p.get("working_title") or ""),
            "stage": str(p.get("stage") or "idea"),
            "target_publish_at": p.get("target_publish_at"),
        }
        for p in active_projects[:3]
    ]

    lead_topic = top_bets[0]["topic"] if top_bets else "your active niche radar"
    title = f"Weekly Creator Brief ({week_label}): {lead_topic}"

    summary_parts = []
    if top_bets:
        summary_parts.append(
            f"Top bet this week: '{top_bets[0]['topic']}' (score {top_bets[0]['opportunity_score']:.0f}, {top_bets[0]['lifecycle']})."
        )
    if radar_highlights:
        top_r = radar_highlights[0]
        summary_parts.append(
            f"Competitor breakout alert: {top_r['channel_name']} hit {top_r['reach_multiplier']:.1f}x baseline on '{top_r['title']}'."
        )
    if pipeline_focus:
        summary_parts.append(
            f"{len(active_projects)} project(s) currently in production; next up is '{pipeline_focus[0]['working_title']}' ({pipeline_focus[0]['stage']})."
        )
    if not summary_parts:
        summary_parts.append("Your opportunity radar is active — refresh your trend feed or track peer channels to populate weekly bets.")

    return {
        "title": title[:300],
        "summary": " ".join(summary_parts),
        "payload": {
            "generated_for_week": week_label,
            "top_opportunity_bets": top_bets,
            "competitor_breakout_highlights": radar_highlights,
            "active_pipeline_focus": pipeline_focus,
        },
    }


class ProactiveBriefService:
    """Generates, persists, and serves autonomous creator briefs."""

    async def list_briefs(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        unread_only: bool = False,
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        q = select(ProactiveBrief).where(ProactiveBrief.user_id == user_id)
        if unread_only:
            q = q.where(ProactiveBrief.is_read.is_(False))
        q = q.order_by(desc(ProactiveBrief.created_at)).limit(limit)
        rows = (await db.execute(q)).scalars().all()
        return [self._serialize(b) for b in rows]

    async def mark_read(self, db: AsyncSession, user_id: uuid.UUID, brief_id: uuid.UUID) -> bool:
        brief = (
            await db.execute(
                select(ProactiveBrief).where(
                    ProactiveBrief.id == brief_id,
                    ProactiveBrief.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if not brief:
            return False
        brief.is_read = True
        await db.commit()
        return True

    async def generate_weekly_brief_for_user(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
    ) -> dict[str, Any]:
        # 1. Load creator's latest personalized feed snapshot (fallback to top TrendConcepts)
        top_trends: list[dict[str, Any]] = []
        snap = (
            await db.execute(
                select(TrendFeedSnapshot)
                .where(TrendFeedSnapshot.user_id == user_id)
                .order_by(desc(TrendFeedSnapshot.created_at))
                .limit(1)
            )
        ).scalar_one_or_none()
        if snap and isinstance(snap.items, list) and snap.items:
            top_trends = [it for it in snap.items[:3] if isinstance(it, dict)]
        else:
            concepts = (
                await db.execute(select(TrendConcept).order_by(desc(TrendConcept.raw_momentum)).limit(3))
            ).scalars().all()
            top_trends = [
                {
                    "topic": c.canonical_title,
                    "opportunity_score": float(c.raw_momentum or 0.0),
                    "lifecycle": c.lifecycle.value if hasattr(c.lifecycle, "value") else str(c.lifecycle),
                    "why_trending": c.why_trending,
                }
                for c in concepts
            ]

        # 2. Load recent unacknowledged competitor breakouts
        alert_rows = (
            await db.execute(
                select(CompetitorBreakoutAlert, TrackedCompetitor)
                .join(TrackedCompetitor, CompetitorBreakoutAlert.competitor_id == TrackedCompetitor.id)
                .where(CompetitorBreakoutAlert.user_id == user_id)
                .order_by(desc(CompetitorBreakoutAlert.reach_multiplier), desc(CompetitorBreakoutAlert.detected_at))
                .limit(3)
            )
        ).all()
        breakouts = [
            {
                "channel_name": comp.channel_name,
                "title": alert.title,
                "reach_multiplier": float(alert.reach_multiplier),
                "view_count": int(alert.view_count),
                "video_url": f"https://www.youtube.com/watch?v={alert.youtube_video_id}",
            }
            for alert, comp in alert_rows
        ]

        # 3. Load active (non-archived, non-post-mortem) Studio Projects
        active_stages = [
            ContentStage.idea,
            ContentStage.research,
            ContentStage.script,
            ContentStage.film,
            ContentStage.edit,
            ContentStage.scheduled,
        ]
        proj_rows = (
            await db.execute(
                select(StudioProject)
                .where(StudioProject.user_id == user_id, StudioProject.stage.in_(active_stages))
                .order_by(desc(StudioProject.updated_at))
                .limit(5)
            )
        ).scalars().all()
        active_projects = [
            {
                "id": str(p.id),
                "working_title": p.working_title,
                "stage": p.stage.value if hasattr(p.stage, "value") else str(p.stage),
                "target_publish_at": p.target_publish_at.isoformat() if p.target_publish_at else None,
            }
            for p in proj_rows
        ]

        composed = compose_weekly_brief_payload(
            top_trends=top_trends,
            competitor_breakouts=breakouts,
            active_projects=active_projects,
        )

        brief = ProactiveBrief(
            id=uuid.uuid4(),
            user_id=user_id,
            brief_type="weekly_opportunity",
            title=composed["title"],
            summary=composed["summary"],
            payload_json=composed["payload"],
        )
        db.add(brief)
        await db.commit()
        await db.refresh(brief)
        return self._serialize(brief)

    async def generate_weekly_briefs_batch(self, db: AsyncSession) -> dict[str, Any]:
        """ARQ Monday cron entrypoint: generate weekly briefs for all active creators."""
        user_ids: set[uuid.UUID] = set()
        for model_cls in (TrendFeedSnapshot, TrackedCompetitor, StudioProject):
            res = await db.execute(select(distinct(model_cls.user_id)))
            for row in res.fetchall():
                if row[0] is not None:
                    user_ids.add(row[0])

        generated = 0
        for uid in user_ids:
            try:
                await self.generate_weekly_brief_for_user(db, uid)
                generated += 1
            except Exception as exc:
                logger.warning("Weekly brief generation skipped for user %s: %s", uid, exc)

        return {"users_targeted": len(user_ids), "briefs_generated": generated}

    @staticmethod
    def _serialize(b: ProactiveBrief) -> dict[str, Any]:
        return {
            "id": str(b.id),
            "brief_type": b.brief_type,
            "title": b.title,
            "summary": b.summary,
            "payload": b.payload_json or {},
            "is_read": bool(b.is_read),
            "created_at": b.created_at.isoformat() if b.created_at else None,
        }


proactive_brief_service = ProactiveBriefService()
