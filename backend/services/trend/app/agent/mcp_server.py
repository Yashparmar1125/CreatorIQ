"""Official Model Context Protocol (MCP) Connector Server for CreatorIQ.

Exposes CreatorIQ's 4 external workspace connectors (YouTube, Google Calendar,
Google Drive/Docs, and Notion Vault) plus Creator Intelligence catalog queries
through the industry-standard `mcp.server.fastmcp.FastMCP` protocol.

Benefits:
  1. Standardized JSON-RPC tool discovery (`list_tools`) & typed execution (`call_tool`).
  2. One connector boundary usable both internally by the LangGraph Copilot and externally
     by MCP-compatible IDEs/agents (Claude Desktop, Cursor, Antigravity) over stdio/SSE.
  3. Clean separation between OAuth token vault calls (`auth` service) and agent reasoning.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

import httpx

from app.core.config import settings
from app.core.observability import get_request_id

logger = logging.getLogger(__name__)

try:
    # MCP Python SDK v2+ (`MCPServer`)
    from mcp.server.mcpserver import MCPServer as _MCPServerClass  # type: ignore[import-not-found]

    MCP_AVAILABLE = True
except ImportError:
    try:
        # Backward compatibility for MCP Python SDK v1.x (`FastMCP`)
        from mcp.server.fastmcp import FastMCP as _MCPServerClass  # type: ignore[import-not-found]

        MCP_AVAILABLE = True
    except ImportError:  # pragma: no cover
        _MCPServerClass = None  # type: ignore[assignment]
        MCP_AVAILABLE = False


def _internal_headers() -> dict[str, str]:
    return {
        "X-Internal-Service-Token": settings.internal_service_token,
        "X-Request-Id": get_request_id(),
    }


class ConnectorMCPBridge:
    """
    Async bridge backing both the official FastMCP server tools and internal LangGraph tool calls.
    Routes OAuth-authenticated workspace actions through the Auth service's Fernet token vault.
    """

    async def get_calendar_schedule(
        self,
        *,
        user_id: str,
        days_ahead: int = 14,
        primary_geo: str = "IN",
    ) -> dict[str, Any]:
        peak_window = (
            "6:00 PM – 9:00 PM IST (Peak India & Global overlap)"
            if primary_geo == "IN"
            else "11:00 AM – 3:00 PM EST / 8:30 PM – 11:30 PM IST (Peak US & Western audience window)"
        )
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.get(
                f"{settings.auth_service_url}/internal/auth/calendar/{user_id}/events",
                params={"days_ahead": days_ahead},
                headers=_internal_headers(),
            )
            if r.status_code == 200:
                data = r.json().get("data", {})
                return {
                    "calendar_connected": data.get("connected", False),
                    "upcoming_events": data.get("events", []),
                    "recommended_peak_publish_window": peak_window,
                    "primary_audience_geo": primary_geo,
                }
        return {
            "calendar_connected": False,
            "upcoming_events": [],
            "recommended_peak_publish_window": peak_window,
            "primary_audience_geo": primary_geo,
        }

    async def schedule_content_milestone(
        self,
        *,
        user_id: str,
        title: str,
        start_iso: str,
        duration_minutes: int = 60,
        description: str = "",
    ) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(
                f"{settings.auth_service_url}/internal/auth/calendar/{user_id}/events",
                json={
                    "title": title,
                    "start_iso": start_iso,
                    "duration_minutes": duration_minutes,
                    "description": description,
                },
                headers=_internal_headers(),
            )
            if r.status_code < 400:
                ev = r.json().get("data", {}).get("event", {})
                return {"scheduled": True, "event": ev}
            err_msg = r.text[:250]
            try:
                err_msg = r.json().get("detail", {}).get("message") or err_msg
            except Exception:
                pass
            return {"scheduled": False, "error": err_msg}

    async def search_knowledge_vault(
        self,
        *,
        user_id: str,
        query: str = "",
        max_results: int = 5,
    ) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            r = await client.get(
                f"{settings.auth_service_url}/internal/auth/vault/{user_id}/search",
                params={"query": query, "max_results": max_results},
                headers=_internal_headers(),
            )
            if r.status_code == 200:
                data = r.json().get("data", {})
                return {
                    "drive_connected": data.get("drive_connected", False),
                    "notion_connected": data.get("notion_connected", False),
                    "documents": data.get("documents", []),
                }
        return {"drive_connected": False, "notion_connected": False, "documents": []}

    async def export_script_to_vault(
        self,
        *,
        user_id: str,
        title: str,
        content: str,
        destination: str = "auto",
    ) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=25.0) as client:
            r = await client.post(
                f"{settings.auth_service_url}/internal/auth/vault/{user_id}/export",
                json={"title": title, "content": content, "destination": destination},
                headers=_internal_headers(),
            )
            if r.status_code < 400:
                doc = r.json().get("data", {}).get("document", {})
                return {"exported": True, "document": doc}
            err_msg = r.text[:250]
            try:
                err_msg = r.json().get("detail", {}).get("message") or err_msg
            except Exception:
                pass
            return {"exported": False, "error": err_msg}


connector_bridge = ConnectorMCPBridge()


def create_creatoriq_mcp_server() -> Any:
    """
    Construct the official `FastMCP` server exposing CreatorIQ's workspace connectors.
    Can be mounted over SSE/streamable-HTTP or launched via stdio:
        python -m app.agent.mcp_server
    """
    if not MCP_AVAILABLE or _MCPServerClass is None:
        return None

    mcp = _MCPServerClass(
        name="creatoriq-connectors",
        instructions=(
            "CreatorIQ Workspace & Creator Intelligence MCP Server. "
            "Provides authenticated access to Google Calendar scheduling, Google Docs & Notion vault "
            "search/export, live YouTube discovery, and CreatorIQ trend intelligence."
        ),
    )

    @mcp.tool(name="get_calendar_schedule")
    async def mcp_get_calendar_schedule(
        user_id: str,
        days_ahead: int = 14,
        primary_geo: str = "IN",
    ) -> dict[str, Any]:
        """Fetch upcoming Google Calendar events and recommended peak audience publish windows."""
        return await connector_bridge.get_calendar_schedule(
            user_id=user_id,
            days_ahead=days_ahead,
            primary_geo=primary_geo,
        )

    @mcp.tool(name="schedule_content_milestone")
    async def mcp_schedule_content_milestone(
        user_id: str,
        title: str,
        start_iso: str,
        duration_minutes: int = 60,
        description: str = "",
    ) -> dict[str, Any]:
        """Book a video production or publish milestone directly on Google Calendar."""
        return await connector_bridge.schedule_content_milestone(
            user_id=user_id,
            title=title,
            start_iso=start_iso,
            duration_minutes=duration_minutes,
            description=description,
        )

    @mcp.tool(name="search_knowledge_vault")
    async def mcp_search_knowledge_vault(
        user_id: str,
        query: str = "",
        max_results: int = 5,
    ) -> dict[str, Any]:
        """Search connected Google Drive / Docs and Notion workspace for past scripts and style guides."""
        return await connector_bridge.search_knowledge_vault(
            user_id=user_id,
            query=query,
            max_results=max_results,
        )

    @mcp.tool(name="export_script_to_vault")
    async def mcp_export_script_to_vault(
        user_id: str,
        title: str,
        content: str,
        destination: str = "auto",
    ) -> dict[str, Any]:
        """Export a formatted video script or strategy brief to Google Docs or Notion."""
        return await connector_bridge.export_script_to_vault(
            user_id=user_id,
            title=title,
            content=content,
            destination=destination,
        )

    @mcp.tool(name="search_youtube_live")
    async def mcp_search_youtube_live(query: str, days: int = 7) -> dict[str, Any]:
        """Search YouTube in real time for recent videos and view counts."""
        from app.integrations.youtube_data_client import YouTubeDataClient

        yt = YouTubeDataClient()
        vids = await yt.search_videos(q=query, published_after_days=days, order="viewCount", max_results=5)
        video_ids = [v["video_id"] for v in vids if v.get("video_id")]
        stats_map = await yt.get_video_statistics(video_ids) if video_ids else {}
        return {
            "query": query,
            "timeframe_days": days,
            "videos": [
                {
                    "title": v.get("title"),
                    "channel": v.get("channel_title"),
                    "views": stats_map.get(v.get("video_id"), {}).get("view_count", 0),
                    "url": f"https://www.youtube.com/watch?v={v.get('video_id')}" if v.get("video_id") else None,
                    "published_at": v.get("published_at"),
                }
                for v in vids[:4]
            ],
        }

    return mcp


mcp_server = create_creatoriq_mcp_server()

if __name__ == "__main__" and mcp_server is not None:  # pragma: no cover
    mcp_server.run()
