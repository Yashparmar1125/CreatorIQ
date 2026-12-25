"""Phase 4 Verification Suite — Creator Product Moat:
- Closed-Loop Content Execution State Machine (`idea -> ... -> published -> post_mortem`)
- Closed-Loop Attribution Diagnosis Matrix (Packaging CTR vs. Hook Retention vs. Breakout Win)
- Transcript & First-30s Hook Deconstruction Engine (strong proof-led hook vs. filler intro)
- Multimodal Packaging Lab (Title <-> Thumbnail complementarity, redundancy penalty, Vision-LLM contract)
- Proactive Weekly Opportunity Brief composition, ARQ cron registration, and Producer Copilot tools
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest

from app.agent.schemas import SPECIALIST_TOOL_MAP, TOOL_SPECS
from app.agent.tool_registry import ToolRegistry
from app.core.llm_router import LLMGateway
from app.models.studio_models import ContentStage
from app.services.packaging_lab import (
    MultimodalPackagingLab,
    VisionPackagingCritique,
    evaluate_packaging_deterministic,
)
from app.services.proactive_briefs import compose_weekly_brief_payload
from app.services.studio_pipeline import (
    compute_closed_loop_attribution,
    validate_stage_transition,
)
from app.services.transcript_analyzer import analyze_hook_structure
from app.worker import WorkerSettings


def test_content_execution_state_machine_enforces_workflow_invariants():
    ok, err = validate_stage_transition(ContentStage.idea, ContentStage.research)
    assert ok is True and err is None

    # Cannot jump directly from idea -> published without production stages
    bad_jump, err_jump = validate_stage_transition(ContentStage.idea, ContentStage.published)
    assert bad_jump is False
    assert "Invalid stage transition" in (err_jump or "")

    # Cannot enter post_mortem without linking a real published YouTube video ID
    bad_pm, err_pm = validate_stage_transition(
        ContentStage.published, ContentStage.post_mortem, published_video_id=None
    )
    assert bad_pm is False
    assert "published_youtube_video_id" in (err_pm or "")

    good_pm, err_good = validate_stage_transition(
        ContentStage.published, ContentStage.post_mortem, published_video_id="dQw4w9WgXcQ"
    )
    assert good_pm is True and err_good is None


def test_closed_loop_attribution_diagnoses_packaging_vs_hook_vs_breakout():
    # Case 1: Breakout win (3.2x baseline, strong CTR & AVP)
    win = compute_closed_loop_attribution(
        observed_views=64_000,
        baseline_median_views=20_000,
        predicted_opportunity_score=84.0,
        ctr_pct=8.2,
        avg_view_pct=58.0,
    )
    assert win["outcome_verdict"] == "breakout_win"
    assert win["outcome_multiplier"] == 3.2
    assert any("Compounding winner" in d for d in win["diagnoses"])

    # Case 2: Low CTR + High Retention -> Packaging bottleneck
    pkg = compute_closed_loop_attribution(
        observed_views=11_000,
        baseline_median_views=20_000,
        predicted_opportunity_score=78.0,
        ctr_pct=2.8,
        avg_view_pct=61.0,
    )
    assert pkg["outcome_verdict"] == "underperformed"
    assert any("Packaging bottleneck" in d for d in pkg["diagnoses"])

    # Case 3: High CTR + Weak Retention -> Hook/delivery gap
    hook_gap = compute_closed_loop_attribution(
        observed_views=16_000,
        baseline_median_views=20_000,
        predicted_opportunity_score=75.0,
        ctr_pct=8.5,
        avg_view_pct=29.0,
    )
    assert any("Hook/delivery gap" in d for d in hook_gap["diagnoses"])


def test_transcript_hook_analyzer_separates_proof_led_hook_from_filler_intro():
    strong_segments = [
        {"start": 0.0, "duration": 6.0, "text": "I spent 14 days testing 5 production AI coding agents on a live codebase."},
        {"start": 6.0, "duration": 8.0, "text": "Look at this benchmark chart: 4 of them crashed within 10 minutes, but here's the catch nobody noticed."},
        {"start": 14.0, "duration": 10.0, "text": "Wait until you see the third failure mode because it silently corrupted our Postgres migrations and cost us $400."},
        {"start": 24.0, "duration": 6.0, "text": "Let me show you the exact fix live on screen right now."},
    ]
    weak_segments = [
        {"start": 0.0, "duration": 10.0, "text": "Hey guys welcome back to my channel, before we get started don't forget to like and subscribe and hit the bell."},
        {"start": 10.0, "duration": 15.0, "text": "In today's video we are going to talk a little bit about some software tools that I think are kind of interesting."},
    ]

    strong = analyze_hook_structure(segments=strong_segments)
    weak = analyze_hook_structure(segments=weak_segments)

    assert strong["status"] == "analyzed"
    assert strong["hook_archetype"] == "direct_proof"
    assert strong["hook_strength_score"] > weak["hook_strength_score"] + 25.0
    assert strong["metrics"]["filler_phrases_detected"] == 0
    assert weak["metrics"]["filler_phrases_detected"] >= 2
    assert strong["metrics"]["open_loops_in_30s"] >= 2


@pytest.mark.asyncio
async def test_multimodal_packaging_lab_penalizes_redundancy_and_supports_vision(monkeypatch):
    complementary = evaluate_packaging_deterministic(
        title="Why 90% of AI Coding Agents Fail in Production (7 Fixes)",
        thumbnail_text="SILENT CRASH",
        competing_titles=["Intro to AI Agents for Beginners"],
    )
    redundant = evaluate_packaging_deterministic(
        title="Why AI Coding Agents Fail in Production",
        thumbnail_text="WHY AI CODING AGENTS FAIL IN PRODUCTION NOW",
        competing_titles=["Why AI Coding Agents Fail in Production"],
    )
    assert complementary["overall_packaging_score"] > redundant["overall_packaging_score"] + 20.0
    assert redundant["breakdown"]["thumbnail_redundancy_pct"] >= 80.0
    assert complementary["breakdown"]["thumbnail_redundancy_pct"] == 0.0

    # Verify Vision-LLM structured integration when thumbnail_url is provided
    gateway = LLMGateway()

    async def fake_structured(messages, response_model, **kwargs):
        # Ensure multimodal image_url block was sent to gateway
        user_content = messages[-1]["content"]
        assert isinstance(user_content, list)
        assert any(part.get("type") == "image_url" for part in user_content)
        return VisionPackagingCritique(
            visual_clarity_score=88,
            mobile_readability_score=90,
            emotional_curiosity_score=84,
            focal_point_verdict="High-contrast error terminal focal point stands out cleanly on mobile.",
            top_visual_fixes=["Increase font weight on 'SILENT CRASH' by 15%."],
        )

    monkeypatch.setattr(gateway, "chat_structured", fake_structured)
    lab = MultimodalPackagingLab(gateway=gateway)
    res = await lab.evaluate(
        title="Why 90% of AI Coding Agents Fail in Production (7 Fixes)",
        thumbnail_text="SILENT CRASH",
        thumbnail_url="https://example.com/thumb.png",
        topic="AI Coding Agents",
        use_vision_llm=True,
    )
    assert res["vision_analysis_status"] == "completed"
    assert res["vision_critique"]["visual_clarity_score"] == 88


def test_proactive_weekly_brief_composition_and_arq_cron():
    composed = compose_weekly_brief_payload(
        top_trends=[
            {"topic": "Local AI Coding Agents", "opportunity_score": 88.5, "lifecycle": "growing", "why_trending": "Small dev channels hitting 6x reach"}
        ],
        competitor_breakouts=[
            {"channel_name": "DevBench", "title": "Claude vs Local Qwen Coder", "reach_multiplier": 5.4, "view_count": 92000}
        ],
        active_projects=[
            {"id": str(uuid.uuid4()), "working_title": "Building a Production LangGraph Agent", "stage": "script"}
        ],
        now=datetime(2026, 12, 28, 3, 0, tzinfo=timezone.utc),
    )
    assert "Local AI Coding Agents" in composed["title"]
    assert "DevBench" in composed["summary"]
    assert "5.4x" in composed["summary"]
    assert len(composed["payload"]["top_opportunity_bets"]) == 1

    worker_fns = {fn.__name__ for fn in WorkerSettings.functions}
    assert "generate_weekly_briefs_job" in worker_fns


@pytest.mark.asyncio
async def test_phase4_copilot_tools_execute_via_pydantic_registry():
    assert {"analyze_video_hook", "evaluate_packaging"}.issubset(TOOL_SPECS.keys())
    assert {"analyze_video_hook", "evaluate_packaging"}.issubset(SPECIALIST_TOOL_MAP["producer"])

    registry = ToolRegistry()
    uid = uuid.uuid4()
    pkg_res = await registry.execute(
        db=None,  # type: ignore[arg-type]
        user_id=uid,
        tool_name="evaluate_packaging",
        arguments={
            "title": "I Tested 5 Local AI Agents for 7 Days — Only 1 Survived",
            "thumbnail_text": "1 SURVIVED",
            "topic": "Local AI Agents",
        },
        creator_context={"niches": ["Tech"]},
    )
    assert pkg_res["overall_packaging_score"] >= 70.0
    assert pkg_res["vision_analysis_status"] == "skipped_no_image"
