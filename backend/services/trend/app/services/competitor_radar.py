"""Competitor & Breakout Channel Radar Service.

Quota-Efficient Design (2 YouTube Data API units per competitor vs. 100 units for search.list):
  1. Converts channel ID `UC...` -> uploads playlist `UU...` (0 quota units).
  2. Fetches latest 15 uploads via `playlistItems.list` (1 unit).
  3. Hydrates statistics in a single batch `videos.list` call (1 unit).
  4. Computes the channel's robust trimmed median view baseline (dropping top mega-outlier
     so a single viral hit does not distort future baseline detection).
  5. Flags uploads within the lookback window achieving `>= min_multiplier` (default 2.5x)
     and exposes `compute_competitor_coverage_score(...)` to feed real competitor signal into
     CreatorIQ's Trend Opportunity Scoring formula.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
import numpy as np
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.key_pool import youtube_pool
from app.models.competitor_models import CompetitorBreakoutAlert, TrackedCompetitor
from app.services.vector_service import cosine_similarity, generate_semantic_vector, tokenize_multilingual

logger = logging.getLogger(__name__)

YT_CHANNELS_URL = "https://www.googleapis.com/youtube/v3/channels"
YT_PLAYLIST_ITEMS_URL = "https://www.googleapis.com/youtube/v3/playlistItems"
YT_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"


def derive_uploads_playlist_id(youtube_channel_id: str) -> str | None:
    """Derive a channel's canonical uploads playlist ID (`UC...` -> `UU...`) at 0 quota cost."""
    cid = (youtube_channel_id or "").strip()
    if cid.startswith("UC") and len(cid) >= 12:
        return "UU" + cid[2:]
    return None


def compute_robust_median(view_counts: list[int]) -> float:
    """
    Compute a trimmed median baseline across recent uploads.
    Drops the single highest value when >= 5 uploads exist so a mega-viral video doesn't
    inflate the baseline and hide legitimate 2.5x breakouts.
    """
    valid = sorted(int(v) for v in view_counts if v is not None and int(v) > 0)
    if not valid:
        return 0.0
    if len(valid) >= 5:
        valid = valid[:-1]
    return float(np.median(valid))


def _parse_iso_dt(raw: str | datetime | None) -> datetime | None:
    if raw is None:
        return None
    if isinstance(raw, datetime):
        return raw if raw.tzinfo else raw.replace(tzinfo=timezone.utc)
    try:
        s = str(raw).strip().replace("Z", "+00:00")
        dt = datetime.fromisoformat(s)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def detect_breakout_videos(
    uploads: list[dict[str, Any]],
    *,
    min_multiplier: float = 2.5,
    max_age_days: int = 14,
    min_views: int = 1000,
    now: datetime | None = None,
) -> tuple[float, list[dict[str, Any]]]:
    """
    Pure statistical breakout detector over a competitor's recent uploads.
    Returns `(channel_median_views, sorted_breakouts)`.
    """
    if not uploads:
        return 0.0, []

    ref_now = now or datetime.now(timezone.utc)
    cutoff = ref_now - timedelta(days=max_age_days)

    views_all = [int(u.get("view_count") or 0) for u in uploads]
    median_views = compute_robust_median(views_all)
    baseline = max(median_views, 500.0)

    breakouts: list[dict[str, Any]] = []
    for item in uploads:
        vc = int(item.get("view_count") or 0)
        if vc < min_views:
            continue
        pub = _parse_iso_dt(item.get("published_at"))
        if pub is not None and pub < cutoff:
            continue

        mult = round(vc / baseline, 2)
        if mult >= min_multiplier:
            breakouts.append(
                {
                    "youtube_video_id": str(item.get("video_id") or item.get("youtube_video_id") or ""),
                    "title": str(item.get("title") or ""),
                    "thumbnail_url": item.get("thumbnail_url"),
                    "published_at": pub,
                    "view_count": vc,
                    "like_count": int(item.get("like_count") or 0),
                    "comment_count": int(item.get("comment_count") or 0),
                    "channel_median_views": round(median_views, 1),
                    "reach_multiplier": mult,
                }
            )

    breakouts.sort(key=lambda b: b["reach_multiplier"], reverse=True)
    return round(median_views, 1), breakouts


def compute_competitor_coverage_score(
    concept_title: str,
    breakout_alerts: list[dict[str, Any]],
) -> float:
    """
    Compute a normalized 0–100 `competitor_coverage` signal for a trend concept based on
    how strongly tracked peer channels are breaking out on semantically or lexically related topics.
    Replaces the legacy `0.15 * 0.0` stub in `scoring.py`.
    """
    if not concept_title or not breakout_alerts:
        return 0.0

    c_vec = generate_semantic_vector(concept_title, is_query=True)
    c_tokens = set(tokenize_multilingual(concept_title))

    score = 0.0
    for alert in breakout_alerts:
        a_title = str(alert.get("title") or "").strip()
        if not a_title:
            continue
        a_vec = generate_semantic_vector(a_title, is_query=False)
        sim = max(0.0, cosine_similarity(c_vec, a_vec))
        a_tokens = set(tokenize_multilingual(a_title))
        lex_overlap = len(c_tokens & a_tokens) / max(1, min(len(c_tokens), len(a_tokens))) if (c_tokens and a_tokens) else 0.0

        relevance = max(sim, lex_overlap)
        if relevance >= 0.42:
            mult = float(alert.get("reach_multiplier") or 2.5)
            # Each matching breakout contributes weighted by relevance & reach multiplier
            score += min(45.0, relevance * min(mult, 8.0) * 8.5)

    return round(min(100.0, score), 2)


class CompetitorRadarService:
    """Manages tracked peer channels, 2-unit YouTube sync, and breakout alert lifecycle."""

    async def list_competitors(self, db: AsyncSession, user_id: uuid.UUID) -> list[dict[str, Any]]:
        res = await db.execute(
            select(TrackedCompetitor)
            .where(TrackedCompetitor.user_id == user_id)
            .order_by(desc(TrackedCompetitor.created_at))
        )
        items = res.scalars().all()
        return [self._serialize_competitor(c) for c in items]

    async def track_competitor(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        youtube_channel_id: str,
        channel_name: str | None = None,
        handle: str | None = None,
        niche: str | None = None,
        subscriber_count: int = 0,
    ) -> dict[str, Any]:
        cid = youtube_channel_id.strip()
        existing = (
            await db.execute(
                select(TrackedCompetitor).where(
                    TrackedCompetitor.user_id == user_id,
                    TrackedCompetitor.youtube_channel_id == cid,
                )
            )
        ).scalar_one_or_none()

        # Best-effort 1-unit enrichment if channel_name not provided
        enriched_meta: dict[str, Any] = {}
        if not channel_name:
            enriched_meta = await self._fetch_channel_metadata(cid)

        resolved_name = (channel_name or enriched_meta.get("channel_name") or cid).strip()
        resolved_playlist = enriched_meta.get("uploads_playlist_id") or derive_uploads_playlist_id(cid)
        resolved_subs = int(subscriber_count or enriched_meta.get("subscriber_count") or 0)
        resolved_thumb = enriched_meta.get("thumbnail_url")
        resolved_handle = handle or enriched_meta.get("handle")

        if existing:
            existing.channel_name = resolved_name
            if resolved_handle:
                existing.handle = resolved_handle
            if niche:
                existing.niche = niche
            if resolved_subs:
                existing.subscriber_count = resolved_subs
            if resolved_playlist:
                existing.uploads_playlist_id = resolved_playlist
            if resolved_thumb:
                existing.thumbnail_url = resolved_thumb
            comp = existing
        else:
            comp = TrackedCompetitor(
                id=uuid.uuid4(),
                user_id=user_id,
                youtube_channel_id=cid,
                channel_name=resolved_name,
                handle=resolved_handle,
                thumbnail_url=resolved_thumb,
                uploads_playlist_id=resolved_playlist,
                subscriber_count=resolved_subs,
                niche=niche,
            )
            db.add(comp)

        await db.commit()
        await db.refresh(comp)
        return self._serialize_competitor(comp)

    async def untrack_competitor(self, db: AsyncSession, user_id: uuid.UUID, competitor_id: uuid.UUID) -> bool:
        comp = (
            await db.execute(
                select(TrackedCompetitor).where(
                    TrackedCompetitor.id == competitor_id,
                    TrackedCompetitor.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if not comp:
            return False
        await db.delete(comp)
        await db.commit()
        return True

    async def list_breakout_alerts(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        min_multiplier: float = 2.0,
        unacknowledged_only: bool = False,
        limit: int = 15,
    ) -> list[dict[str, Any]]:
        q = (
            select(CompetitorBreakoutAlert, TrackedCompetitor)
            .join(TrackedCompetitor, CompetitorBreakoutAlert.competitor_id == TrackedCompetitor.id)
            .where(
                CompetitorBreakoutAlert.user_id == user_id,
                CompetitorBreakoutAlert.reach_multiplier >= min_multiplier,
            )
        )
        if unacknowledged_only:
            q = q.where(CompetitorBreakoutAlert.is_acknowledged.is_(False))
        q = q.order_by(desc(CompetitorBreakoutAlert.reach_multiplier), desc(CompetitorBreakoutAlert.detected_at)).limit(limit)

        rows = (await db.execute(q)).all()
        return [
            {
                "id": str(alert.id),
                "competitor_id": str(comp.id),
                "channel_name": comp.channel_name,
                "youtube_channel_id": comp.youtube_channel_id,
                "niche": comp.niche,
                "youtube_video_id": alert.youtube_video_id,
                "video_url": f"https://www.youtube.com/watch?v={alert.youtube_video_id}",
                "title": alert.title,
                "thumbnail_url": alert.thumbnail_url,
                "published_at": alert.published_at.isoformat() if alert.published_at else None,
                "view_count": int(alert.view_count),
                "like_count": int(alert.like_count),
                "comment_count": int(alert.comment_count),
                "channel_median_views": round(float(alert.channel_median_views), 1),
                "reach_multiplier": round(float(alert.reach_multiplier), 2),
                "is_acknowledged": bool(alert.is_acknowledged),
                "detected_at": alert.detected_at.isoformat() if alert.detected_at else None,
            }
            for alert, comp in rows
        ]

    async def acknowledge_alert(self, db: AsyncSession, user_id: uuid.UUID, alert_id: uuid.UUID) -> bool:
        alert = (
            await db.execute(
                select(CompetitorBreakoutAlert).where(
                    CompetitorBreakoutAlert.id == alert_id,
                    CompetitorBreakoutAlert.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if not alert:
            return False
        alert.is_acknowledged = True
        await db.commit()
        return True

    async def sync_user_competitors(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        *,
        min_multiplier: float = 2.5,
        max_age_days: int = 14,
    ) -> dict[str, Any]:
        comps = list(
            (
                await db.execute(
                    select(TrackedCompetitor).where(TrackedCompetitor.user_id == user_id)
                )
            ).scalars().all()
        )
        return await self._sync_competitor_list(db, comps, min_multiplier=min_multiplier, max_age_days=max_age_days)

    async def sync_all_competitors(
        self,
        db: AsyncSession,
        *,
        min_multiplier: float = 2.5,
        max_age_days: int = 14,
    ) -> dict[str, Any]:
        comps = list((await db.execute(select(TrackedCompetitor))).scalars().all())
        return await self._sync_competitor_list(db, comps, min_multiplier=min_multiplier, max_age_days=max_age_days)

    async def _sync_competitor_list(
        self,
        db: AsyncSession,
        competitors: list[TrackedCompetitor],
        *,
        min_multiplier: float,
        max_age_days: int,
    ) -> dict[str, Any]:
        synced_count = 0
        new_alerts = 0
        now = datetime.now(timezone.utc)

        for comp in competitors:
            playlist_id = comp.uploads_playlist_id or derive_uploads_playlist_id(comp.youtube_channel_id)
            if not playlist_id:
                continue
            uploads = await self._fetch_recent_uploads_2units(playlist_id, max_results=15)
            if not uploads:
                continue

            median_views, breakouts = detect_breakout_videos(
                uploads,
                min_multiplier=min_multiplier,
                max_age_days=max_age_days,
                now=now,
            )
            comp.median_views_30d = median_views
            comp.last_synced_at = now
            synced_count += 1

            for b in breakouts:
                vid = b["youtube_video_id"]
                if not vid:
                    continue
                existing_alert = (
                    await db.execute(
                        select(CompetitorBreakoutAlert).where(
                            CompetitorBreakoutAlert.user_id == comp.user_id,
                            CompetitorBreakoutAlert.youtube_video_id == vid,
                        )
                    )
                ).scalar_one_or_none()
                if existing_alert:
                    existing_alert.view_count = b["view_count"]
                    existing_alert.like_count = b["like_count"]
                    existing_alert.comment_count = b["comment_count"]
                    existing_alert.channel_median_views = b["channel_median_views"]
                    existing_alert.reach_multiplier = b["reach_multiplier"]
                else:
                    db.add(
                        CompetitorBreakoutAlert(
                            id=uuid.uuid4(),
                            user_id=comp.user_id,
                            competitor_id=comp.id,
                            youtube_video_id=vid,
                            title=b["title"][:500],
                            thumbnail_url=b["thumbnail_url"],
                            published_at=b["published_at"],
                            view_count=b["view_count"],
                            like_count=b["like_count"],
                            comment_count=b["comment_count"],
                            channel_median_views=b["channel_median_views"],
                            reach_multiplier=b["reach_multiplier"],
                        )
                    )
                    new_alerts += 1

        await db.commit()
        return {
            "competitors_checked": len(competitors),
            "competitors_synced": synced_count,
            "new_breakout_alerts": new_alerts,
        }

    async def _fetch_channel_metadata(self, youtube_channel_id: str) -> dict[str, Any]:
        api_key = await youtube_pool.get_active_key()
        if not api_key:
            return {}
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                r = await client.get(
                    YT_CHANNELS_URL,
                    params={
                        "part": "snippet,statistics,contentDetails",
                        "id": youtube_channel_id,
                        "key": api_key,
                    },
                )
                if r.status_code != 200:
                    return {}
                await youtube_pool.record_usage(api_key, cost=1)
                items = r.json().get("items") or []
                if not items:
                    return {}
                item = items[0]
                snippet = item.get("snippet") or {}
                stats = item.get("statistics") or {}
                related = (item.get("contentDetails") or {}).get("relatedPlaylists") or {}
                return {
                    "channel_name": snippet.get("title"),
                    "handle": snippet.get("customUrl"),
                    "thumbnail_url": ((snippet.get("thumbnails") or {}).get("default") or {}).get("url"),
                    "subscriber_count": int(stats.get("subscriberCount") or 0),
                    "uploads_playlist_id": related.get("uploads") or derive_uploads_playlist_id(youtube_channel_id),
                }
        except Exception as exc:
            logger.debug("Competitor metadata fetch skipped for %s: %s", youtube_channel_id, exc)
            return {}

    async def _fetch_recent_uploads_2units(self, uploads_playlist_id: str, max_results: int = 15) -> list[dict[str, Any]]:
        """2-quota-unit sync: playlistItems.list (1 unit) + videos.list batch (1 unit)."""
        api_key = await youtube_pool.get_active_key()
        if not api_key:
            return []
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                pl_resp = await client.get(
                    YT_PLAYLIST_ITEMS_URL,
                    params={
                        "part": "snippet,contentDetails",
                        "playlistId": uploads_playlist_id,
                        "maxResults": max_results,
                        "key": api_key,
                    },
                )
                if pl_resp.status_code != 200:
                    if pl_resp.status_code in (403, 429):
                        await youtube_pool.mark_exhausted(api_key, reason=f"http_{pl_resp.status_code}")
                    return []
                await youtube_pool.record_usage(api_key, cost=1)
                pl_items = pl_resp.json().get("items") or []
                video_ids = [
                    (it.get("contentDetails") or {}).get("videoId")
                    for it in pl_items
                    if (it.get("contentDetails") or {}).get("videoId")
                ]
                if not video_ids:
                    return []

                vid_resp = await client.get(
                    YT_VIDEOS_URL,
                    params={
                        "part": "snippet,statistics",
                        "id": ",".join(video_ids[:50]),
                        "key": api_key,
                    },
                )
                if vid_resp.status_code != 200:
                    return []
                await youtube_pool.record_usage(api_key, cost=1)
                uploads: list[dict[str, Any]] = []
                for it in vid_resp.json().get("items") or []:
                    snip = it.get("snippet") or {}
                    stats = it.get("statistics") or {}
                    uploads.append(
                        {
                            "video_id": it.get("id"),
                            "title": snip.get("title") or "",
                            "thumbnail_url": ((snip.get("thumbnails") or {}).get("high") or (snip.get("thumbnails") or {}).get("default") or {}).get("url"),
                            "published_at": snip.get("publishedAt"),
                            "view_count": int(stats.get("viewCount") or 0),
                            "like_count": int(stats.get("likeCount") or 0),
                            "comment_count": int(stats.get("commentCount") or 0),
                        }
                    )
                return uploads
        except Exception as exc:
            logger.warning("Competitor 2-unit upload sync failed for playlist %s: %s", uploads_playlist_id, exc)
            return []

    @staticmethod
    def _serialize_competitor(c: TrackedCompetitor) -> dict[str, Any]:
        return {
            "id": str(c.id),
            "youtube_channel_id": c.youtube_channel_id,
            "channel_name": c.channel_name,
            "handle": c.handle,
            "thumbnail_url": c.thumbnail_url,
            "subscriber_count": int(c.subscriber_count),
            "median_views_30d": round(float(c.median_views_30d), 1),
            "niche": c.niche,
            "last_synced_at": c.last_synced_at.isoformat() if c.last_synced_at else None,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }


competitor_radar_service = CompetitorRadarService()
