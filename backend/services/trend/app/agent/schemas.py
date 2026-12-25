"""Pydantic v2 Typed Tool Contracts, Supervisor Routing Schema, and HITL Approval Models.

Single source of truth for all 14 CreatorIQ Copilot tools:
  - Generates OpenAI-compatible function schemas directly from Pydantic models (eliminating
    hand-written duplicate JSON schemas across `tool_registry.py` and `strategy_service.py`).
  - Validates every LLM tool call BEFORE execution so malformed arguments fail gracefully.
  - Classifies read-only vs. side-effecting external write tools for LangGraph HITL `interrupt()`.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

from pydantic import BaseModel, Field


# ─────────────────────────────────────────────────────────────────────────────
# 1. Typed Input Schemas for All 14 CreatorIQ Tools
# ─────────────────────────────────────────────────────────────────────────────
class GetMyChannelInput(BaseModel):
    """Get the creator's connected channel profile, subscriber baseline, tone, and formats."""


class GetChannelOutliersInput(BaseModel):
    """Fetch the creator's historical breakout uploads (>= 1.5x channel median reach)."""

    limit: int = Field(default=5, ge=1, le=20, description="Max outlier videos to return.")


class GetMySavedTrendsInput(BaseModel):
    """Fetch all concepts and topics the creator has saved to their content pipeline."""


class SearchTrendsInput(BaseModel):
    """Search CreatorIQ's verified catalog of breakout topics, momentum scores, and outlier streaks."""

    query: str = Field(..., min_length=1, max_length=200, description="Search term or niche keyword.")
    min_opportunity_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Minimum momentum score (0-100).")
    limit: int = Field(default=5, ge=1, le=15, description="Max results to return.")


class GetTrendDetailInput(BaseModel):
    """Get complete intelligence for a specific trend: verdict, proof videos, window, and hook blueprint."""

    trend_id_or_topic: str = Field(..., min_length=1, max_length=250, description="Exact UUID or topic title.")


class FindSmallChannelOutliersInput(BaseModel):
    """Find recent breakout videos where small creators (<50K subs) beat their normal baseline."""

    niche: str = Field(..., min_length=1, max_length=120, description="Niche or category (e.g. 'Tech', 'Finance').")
    min_multiplier: float = Field(default=2.5, ge=1.0, le=50.0, description="Minimum reach ratio multiplier.")


class RememberInput(BaseModel):
    """Persist a creator preference, audience insight, or constraint into long-term semantic memory."""

    category: str = Field(
        default="preference",
        max_length=64,
        description="Category: 'niche', 'format', 'tone', 'dislike', 'avoid', 'audience', 'goal', 'schedule', or 'project'.",
    )
    key: str = Field(..., min_length=1, max_length=120, description="Short snake_case memory key.")
    value: str = Field(..., min_length=1, max_length=500, description="The exact preference or fact to remember.")


class RecallInput(BaseModel):
    """Semantically recall stored creator preferences and past project constraints."""

    query: str = Field(default="", max_length=300, description="Optional semantic query to focus recall.")
    limit: int = Field(default=8, ge=1, le=25, description="Max memories to return.")


class SearchWebInput(BaseModel):
    """Search the live web via Tavily for current events, news, algorithm updates, or viral discussions."""

    query: str = Field(..., min_length=1, max_length=300, description="Specific web search query.")


class GetCalendarScheduleInput(BaseModel):
    """Fetch upcoming Google Calendar events, busy slots, and peak audience publish windows."""

    days_ahead: int = Field(default=14, ge=1, le=60, description="Number of days ahead to inspect.")


class ScheduleContentMilestoneInput(BaseModel):
    """Book a video production milestone (script, shoot, edit, publish) onto Google Calendar."""

    title: str = Field(..., min_length=1, max_length=250, description="Calendar event title.")
    start_iso: str = Field(
        default="",
        max_length=64,
        description="ISO 8601 start timestamp (e.g. '2026-10-25T19:30:00+05:30'). Leave empty for next peak slot.",
    )
    duration_minutes: int = Field(default=60, ge=15, le=480, description="Duration in minutes.")
    description: str = Field(default="", max_length=3000, description="Hook outline, production notes, or SEO tags.")


class SearchKnowledgeVaultInput(BaseModel):
    """Search connected Google Drive / Docs and Notion workspace for past scripts, notes, or style guides."""

    query: str = Field(default="", max_length=250, description="Search keywords (empty lists recent docs).")
    max_results: int = Field(default=5, ge=1, le=20, description="Maximum documents to return.")


class ExportScriptToVaultInput(BaseModel):
    """Create and save a formatted Google Doc or Notion page containing a video script or strategy brief."""

    title: str = Field(..., min_length=1, max_length=250, description="Document title.")
    content: str = Field(..., min_length=1, max_length=40000, description="Full formatted script or strategy brief.")
    destination: Literal["auto", "drive", "notion"] = Field(
        default="auto",
        description="'drive' for Google Docs, 'notion' for Notion page, or 'auto'.",
    )


class SearchYoutubeLiveInput(BaseModel):
    """Search YouTube in real time for recent uploads to inspect competitor titles and view velocity."""

    query: str = Field(..., min_length=1, max_length=200, description="YouTube search query.")
    days: int = Field(default=7, ge=1, le=90, description="Lookback window in days.")


class GetCompetitorBreakoutsInput(BaseModel):
    """Fetch recent breakout uploads (>= min_multiplier x channel median) from tracked competitor channels."""

    min_multiplier: float = Field(default=2.0, ge=1.0, le=50.0, description="Minimum reach multiplier.")
    limit: int = Field(default=6, ge=1, le=20, description="Maximum breakout alerts to return.")


class AnalyzeVideoHookInput(BaseModel):
    """Deconstruct the opening 30-second hook of a YouTube video ID or pasted draft script."""

    youtube_video_id: str | None = Field(default=None, max_length=32, description="Optional YouTube video ID.")
    transcript_text: str | None = Field(default=None, max_length=15000, description="Optional draft script or transcript.")


class EvaluatePackagingInput(BaseModel):
    """Score a draft YouTube Title + Thumbnail overlay pair for CTR synergy and competitive differentiation."""

    title: str = Field(..., min_length=1, max_length=250, description="Candidate video title.")
    thumbnail_text: str = Field(default="", max_length=150, description="Text shown inside the thumbnail.")
    thumbnail_url: str | None = Field(default=None, description="Optional thumbnail image URL for Vision-LLM critique.")
    topic: str = Field(default="", max_length=200, description="Target video topic.")


# ─────────────────────────────────────────────────────────────────────────────
# 2. Tool Metadata Catalog (Single Source of Truth)
# ─────────────────────────────────────────────────────────────────────────────
@dataclass(frozen=True)
class ToolSpec:
    name: str
    description: str
    input_model: type[BaseModel]
    specialist: Literal["research", "analyst", "producer", "operator", "shared"]
    connector: str | None = None  # None => always available natively
    is_side_effect: bool = False  # True => triggers LangGraph HITL interrupt() before execution

    def to_openai_tool(self) -> dict[str, Any]:
        schema = self.input_model.model_json_schema()
        # Strip Pydantic metadata keys that confuse some OpenAI-compat tool parsers
        schema.pop("title", None)
        schema.pop("description", None)
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": schema,
            },
        }


TOOL_SPECS: dict[str, ToolSpec] = {
    spec.name: spec
    for spec in [
        ToolSpec(
            name="get_my_channel",
            description="Get the creator's connected channel profile: subscriber count, channel name, primary niches, tone, retention baseline, and content formats.",
            input_model=GetMyChannelInput,
            specialist="analyst",
            connector=None,
        ),
        ToolSpec(
            name="get_channel_outliers",
            description="Fetch the creator's historical breakout outlier uploads (>= 1.5x their channel median reach baseline) to identify winning topics and hook precedents.",
            input_model=GetChannelOutliersInput,
            specialist="analyst",
            connector="youtube",
        ),
        ToolSpec(
            name="get_my_saved_trends",
            description="Fetch all concepts and topics the creator has previously saved to their content pipeline.",
            input_model=GetMySavedTrendsInput,
            specialist="analyst",
            connector=None,
        ),
        ToolSpec(
            name="search_trends",
            description="Search CreatorIQ's catalog of verified breakout topics, momentum scores, and outlier streaks by niche or keywords.",
            input_model=SearchTrendsInput,
            specialist="research",
            connector=None,
        ),
        ToolSpec(
            name="get_trend_detail",
            description="Get complete intelligence for a specific trend: actionable verdict (make now vs test short), proof videos from small creators, optimal publishing window, and hook blueprint.",
            input_model=GetTrendDetailInput,
            specialist="research",
            connector=None,
        ),
        ToolSpec(
            name="find_small_channel_outliers",
            description="Find recent breakout videos where small creators (<50K subs) beat their normal baseline by 2.5x–20x.",
            input_model=FindSmallChannelOutliersInput,
            specialist="research",
            connector=None,
        ),
        ToolSpec(
            name="search_web",
            description="Search the live web using Tavily for current events, news, algorithm updates, or viral creator discussions.",
            input_model=SearchWebInput,
            specialist="research",
            connector=None,
        ),
        ToolSpec(
            name="search_youtube_live",
            description="Search YouTube in real time for recent uploads (past N days) on any topic to inspect competitor titles, channels, and view counts.",
            input_model=SearchYoutubeLiveInput,
            specialist="research",
            connector="youtube",
        ),
        ToolSpec(
            name="remember",
            description="Persist a creator preference, audience insight, or constraint into long-term semantic memory.",
            input_model=RememberInput,
            specialist="shared",
            connector=None,
        ),
        ToolSpec(
            name="recall",
            description="Retrieve relevant stored creator preferences, constraints, and active project memories.",
            input_model=RecallInput,
            specialist="shared",
            connector=None,
        ),
        ToolSpec(
            name="get_calendar_schedule",
            description="Fetch the creator's upcoming Google Calendar events, busy slots, and recommended peak audience publish windows.",
            input_model=GetCalendarScheduleInput,
            specialist="operator",
            connector="calendar",
        ),
        ToolSpec(
            name="schedule_content_milestone",
            description="Book a video production milestone (script, filming, editing, or publish slot) directly onto the creator's connected Google Calendar.",
            input_model=ScheduleContentMilestoneInput,
            specialist="operator",
            connector="calendar",
            is_side_effect=True,
        ),
        ToolSpec(
            name="search_knowledge_vault",
            description="Search the creator's connected Google Drive / Docs and Notion Workspace for past scripts, research notes, outlines, or brand style guides.",
            input_model=SearchKnowledgeVaultInput,
            specialist="producer",
            connector="vault",
        ),
        ToolSpec(
            name="export_script_to_vault",
            description="Create and save a new Google Doc or Notion page containing a video script, hook outline, or strategy brief.",
            input_model=ExportScriptToVaultInput,
            specialist="operator",
            connector="vault",
            is_side_effect=True,
        ),
        ToolSpec(
            name="get_competitor_breakouts",
            description="Fetch recent breakout outlier videos (>= 2x channel median views) published by the creator's tracked competitor channels.",
            input_model=GetCompetitorBreakoutsInput,
            specialist="research",
            connector=None,
        ),
        ToolSpec(
            name="analyze_video_hook",
            description="Deconstruct the first 30 seconds of a YouTube video (via captions) or draft script: hook archetype, WPM pacing, filler penalty, proof signals, and open loops.",
            input_model=AnalyzeVideoHookInput,
            specialist="producer",
            connector=None,
        ),
        ToolSpec(
            name="evaluate_packaging",
            description="Evaluate a candidate Title + Thumbnail text/image pair for mobile length fit, curiosity tension, title-thumbnail complementarity, and competitive differentiation.",
            input_model=EvaluatePackagingInput,
            specialist="producer",
            connector=None,
        ),
    ]
}

SIDE_EFFECT_TOOLS: frozenset[str] = frozenset(
    name for name, spec in TOOL_SPECS.items() if spec.is_side_effect
)

SPECIALIST_TOOL_MAP: dict[str, set[str]] = {
    "research": {
        "search_trends",
        "get_trend_detail",
        "find_small_channel_outliers",
        "search_youtube_live",
        "search_web",
        "get_my_saved_trends",
        "get_competitor_breakouts",
    },
    "analyst": {
        "get_my_channel",
        "get_channel_outliers",
        "get_my_saved_trends",
        "get_trend_detail",
        "get_competitor_breakouts",
        "recall",
    },
    "producer": {
        "search_knowledge_vault",
        "get_channel_outliers",
        "get_trend_detail",
        "search_trends",
        "analyze_video_hook",
        "evaluate_packaging",
        "remember",
        "recall",
    },
    "operator": {
        "get_calendar_schedule",
        "schedule_content_milestone",
        "search_knowledge_vault",
        "export_script_to_vault",
        "remember",
    },
}


def build_openai_tools(
    *,
    active_connectors: list[str] | None = None,
    specialist: str | None = None,
) -> list[dict[str, Any]]:
    """Build filtered OpenAI-compatible tool definitions from Pydantic ToolSpecs."""
    allowed_connectors = set(active_connectors or [])
    if "drive" in allowed_connectors or "notion" in allowed_connectors or "vault" in allowed_connectors:
        allowed_connectors.add("vault")

    specialist_allowed = SPECIALIST_TOOL_MAP.get(specialist) if specialist else None

    result: list[dict[str, Any]] = []
    for name, spec in TOOL_SPECS.items():
        if spec.connector is not None and spec.connector not in allowed_connectors:
            continue
        if specialist_allowed is not None and name not in specialist_allowed:
            continue
        result.append(spec.to_openai_tool())
    return result


# ─────────────────────────────────────────────────────────────────────────────
# 3. Supervisor Routing & HITL Approval Contracts
# ─────────────────────────────────────────────────────────────────────────────
SpecialistRoute = Literal["research", "analyst", "producer", "operator", "direct"]


class SupervisorDecision(BaseModel):
    """Structured routing decision produced by the LangGraph Supervisor node."""

    route: SpecialistRoute = Field(
        ...,
        description=(
            "'research' for live trend/web/YouTube discovery; "
            "'analyst' for channel stats, outliers, retention diagnosis, saved trends; "
            "'producer' for titles, thumbnails, hooks, script outlines, or full video strategies; "
            "'operator' for Google Calendar scheduling or exporting scripts to Docs/Notion; "
            "'direct' for quick conversational sparring, greetings, or pure editing that needs zero tools."
        ),
    )
    reasoning: str = Field(..., min_length=3, max_length=300, description="One-sentence justification.")
    needs_tools: bool = Field(default=True, description="Whether live tool calls are needed before synthesizing.")
    secondary_focus: str | None = Field(default=None, max_length=120)


class ApprovalRequestPayload(BaseModel):
    """Structured HITL payload emitted over SSE when LangGraph calls `interrupt()`."""

    action_id: str
    thread_id: str
    tool: str
    label: str
    summary: str
    arguments: dict[str, Any]
    connector: str | None = None


class ApprovalDecisionRequest(BaseModel):
    """Client payload to resume an interrupted LangGraph HITL checkpoint."""

    session_id: str = Field(..., min_length=1)
    approved: bool = Field(...)
    edited_arguments: dict[str, Any] | None = Field(default=None)
    note: str | None = Field(default=None, max_length=500)
