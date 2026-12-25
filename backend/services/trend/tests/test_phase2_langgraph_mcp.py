"""Phase 2 Verification Suite — Real LangGraph StateGraph, HITL interrupt()/Command(resume),
Official FastMCP Connector Server, Pydantic Tool Validation, and Hybrid Semantic Memory.
"""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest
from langgraph.types import Command

from app.agent.graph_runtime import (
    CopilotGraphRuntime,
    GraphRuntimeDeps,
    bind_graph_runtime_deps,
)
from app.agent.mcp_server import MCP_AVAILABLE, mcp_server
from app.agent.schemas import SIDE_EFFECT_TOOLS, TOOL_SPECS, SupervisorDecision, build_openai_tools
from app.agent.semantic_memory import SemanticMemoryService
from app.agent.tool_registry import ToolRegistry
from app.agent.tracing import AgentTraceSession
from app.core.llm_router import LLMGateway


class _FakeMemoryRepo:
    """In-memory stand-in for MemoryRepository to test semantic consolidation & recall without PG."""

    def __init__(self) -> None:
        self.rows: list[dict[str, Any]] = []

    async def get_user_memories(self, db, user_id, *, category=None, limit=25):
        items = [r for r in self.rows if r["user_id"] == str(user_id)]
        if category:
            items = [r for r in items if r["category"] == category]
        return items[:limit]

    async def upsert_memory(self, db, user_id, category, key, value, confidence=1.0):
        for r in self.rows:
            if r["user_id"] == str(user_id) and r["category"] == category and r["key"] == key:
                r["value"] = value
                r["confidence"] = confidence
                return dict(r)
        new_row = {
            "id": str(uuid.uuid4()),
            "user_id": str(user_id),
            "category": category,
            "key": key,
            "value": value,
            "confidence": confidence,
        }
        self.rows.append(new_row)
        return dict(new_row)

    async def delete_memory(self, db, user_id, memory_id):
        before = len(self.rows)
        self.rows = [
            r for r in self.rows if not (r["user_id"] == str(user_id) and r["id"] == str(memory_id))
        ]
        return len(self.rows) < before


class _DisabledVectorService:
    def get_client(self):
        return None


def test_pydantic_tool_schemas_and_specialist_filtering():
    assert len(TOOL_SPECS) >= 15
    assert "get_competitor_breakouts" in TOOL_SPECS
    assert SIDE_EFFECT_TOOLS == frozenset({"schedule_content_milestone", "export_script_to_vault"})

    # Without connectors, calendar/vault/youtube tools are excluded
    research_no_conn = {t["function"]["name"] for t in build_openai_tools(active_connectors=[], specialist="research")}
    assert "search_trends" in research_no_conn
    assert "search_youtube_live" not in research_no_conn
    assert "schedule_content_milestone" not in research_no_conn

    # With calendar connector, operator specialist gets scheduling tools
    op_with_cal = {t["function"]["name"] for t in build_openai_tools(active_connectors=["calendar"], specialist="operator")}
    assert "get_calendar_schedule" in op_with_cal
    assert "schedule_content_milestone" in op_with_cal
    assert "search_trends" not in op_with_cal


@pytest.mark.asyncio
async def test_tool_registry_validates_pydantic_inputs_before_execution():
    registry = ToolRegistry()
    # Missing required `query` field for search_trends -> rejected by Pydantic validation
    res = await registry.execute(
        db=None,  # type: ignore[arg-type]
        user_id=uuid.uuid4(),
        tool_name="search_trends",
        arguments={"limit": 999},  # also violates le=15
        creator_context={},
    )
    assert "error" in res
    assert "validation_errors" in res


@pytest.mark.asyncio
async def test_official_fastmcp_server_registers_workspace_connectors():
    assert MCP_AVAILABLE is True
    assert mcp_server is not None
    tools = await mcp_server.list_tools()
    tool_names = {t.name for t in tools}
    assert {
        "get_calendar_schedule",
        "schedule_content_milestone",
        "search_knowledge_vault",
        "export_script_to_vault",
        "search_youtube_live",
    }.issubset(tool_names)


@pytest.mark.asyncio
async def test_semantic_memory_consolidates_and_pins_guardrails():
    repo = _FakeMemoryRepo()
    mem_svc = SemanticMemoryService(repo=repo, vector_service=_DisabledVectorService())  # type: ignore[arg-type]
    uid = uuid.uuid4()

    # Store 3 distinct facts including an `avoid` guardrail
    await mem_svc.remember_semantic(
        None, uid, category="style", key="hook_style", value="Always start tech videos with a live terminal demo in first 10 seconds"
    )
    await mem_svc.remember_semantic(
        None, uid, category="schedule", key="upload_day", value="Publish long-form videos every Thursday evening at 7:30 PM IST"
    )
    await mem_svc.remember_semantic(
        None, uid, category="avoid", key="banned_topics", value="Never suggest crypto trading or gambling sponsors"
    )

    # Attempt near-duplicate write under a different key -> should consolidate!
    dup = await mem_svc.remember_semantic(
        None, uid, category="style", key="opening_hook_rule", value="Always start tech videos with a live terminal demo in first 10 seconds"
    )
    assert dup["consolidated"] is True
    assert len(repo.rows) == 3

    # Recall with a hook-focused prompt -> ranks hook_style high AND always pins `avoid` guardrail
    recalled = await mem_svc.recall_relevant(
        None, uid, query="Help me write the opening 10 second live terminal demo hook", limit=2
    )
    keys = [m["key"] for m in recalled]
    assert "hook_style" in keys
    assert "banned_topics" in keys


@pytest.mark.asyncio
async def test_langgraph_hitl_interrupt_and_resume_approved_with_edits(monkeypatch):
    """End-to-end test of REAL LangGraph interrupt() -> checkpoint pause -> Command(resume=...)!"""
    runtime = CopilotGraphRuntime()
    gateway = LLMGateway()
    registry = ToolRegistry()
    user_id = uuid.uuid4()
    session_id = str(uuid.uuid4())

    executed_calls: list[dict[str, Any]] = []

    async def fake_execute(db, user_id, tool_name, arguments, creator_context):
        executed_calls.append({"tool": tool_name, "arguments": dict(arguments)})
        return {
            "scheduled": True,
            "event": {"title": arguments["title"], "start_iso": arguments.get("start_iso", "")},
        }

    monkeypatch.setattr(registry, "execute", fake_execute)

    # First LLM call in specialist_plan requests schedule_content_milestone; second call wraps up
    plan_step = {"n": 0}

    async def fake_chat(messages, **kwargs):
        plan_step["n"] += 1
        if plan_step["n"] == 1:
            return {
                "role": "assistant",
                "content": "",
                "tool_calls": [
                    {
                        "id": "call_cal_01",
                        "type": "function",
                        "function": {
                            "name": "schedule_content_milestone",
                            "arguments": json.dumps(
                                {
                                    "title": "Publish: AI Agents Deep Dive",
                                    "start_iso": "2026-12-26T19:30:00+05:30",
                                    "duration_minutes": 60,
                                }
                            ),
                        },
                    }
                ],
                "provider": "groq",
                "model": "test-model",
                "usage": {"total_tokens": 50},
            }
        return {
            "role": "assistant",
            "content": "Booked your updated publish slot on Google Calendar!",
            "tool_calls": None,
            "provider": "groq",
            "model": "test-model",
            "usage": {"total_tokens": 30},
        }

    monkeypatch.setattr(gateway, "chat", fake_chat)

    tracer = AgentTraceSession(trace_name="test_hitl", user_id=str(user_id), session_id=session_id)
    deps = GraphRuntimeDeps(db=None, user_id=user_id, tool_registry=registry, gateway=gateway, tracer=tracer)  # type: ignore[arg-type]
    config = runtime.thread_config(session_id)

    initial_state = {
        "user_id": str(user_id),
        "session_id": session_id,
        "prompt": "Schedule my AI Agents Deep Dive video on Google Calendar for tomorrow",
        "system_prompt": "You are CreatorIQ Copilot.",
        "messages": [
            {"role": "system", "content": "You are CreatorIQ Copilot."},
            {"role": "user", "content": "Schedule my AI Agents Deep Dive video on Google Calendar for tomorrow"},
        ],
        "active_connectors": ["calendar"],
        "creator_context": {"channel_name": "Yash Tech"},
        "require_approval": True,
    }

    # 1. Run until LangGraph hits interrupt() — external tool must NOT have executed yet!
    interrupt_seen = None
    with bind_graph_runtime_deps(deps):
        async for update in runtime.graph.astream(initial_state, config=config, stream_mode="updates"):
            if "__interrupt__" in update:
                interrupt_seen = update["__interrupt__"][0].value

    assert interrupt_seen is not None
    assert interrupt_seen["tool"] == "schedule_content_milestone"
    assert executed_calls == []  # Strictly blocked until human approves!

    # Verify runtime.get_pending_interrupt sees the durable checkpointed pause
    pending = await runtime.get_pending_interrupt(session_id)
    assert pending is not None
    assert pending["tool"] == "schedule_content_milestone"

    # 2. Resume with human approval + edited title via LangGraph Command(resume=...)
    with bind_graph_runtime_deps(deps):
        async for _ in runtime.graph.astream(
            Command(
                resume={
                    "approved": True,
                    "edited_arguments": {"title": "Publish: AI Agents Deep Dive (Final Cut)"},
                }
            ),
            config=config,
            stream_mode="updates",
        ):
            pass

    assert len(executed_calls) == 1
    assert executed_calls[0]["tool"] == "schedule_content_milestone"
    assert executed_calls[0]["arguments"]["title"] == "Publish: AI Agents Deep Dive (Final Cut)"

    snapshot = await runtime.graph.aget_state(config)
    assert snapshot.values["draft_response"] == "Booked your updated publish slot on Google Calendar!"
    assert len(snapshot.values["emitted_cards"]) == 1
    assert snapshot.values["emitted_cards"][0]["card_type"] == "calendar"


@pytest.mark.asyncio
async def test_langgraph_hitl_decline_cancels_cleanly_without_side_effects(monkeypatch):
    runtime = CopilotGraphRuntime()
    gateway = LLMGateway()
    registry = ToolRegistry()
    user_id = uuid.uuid4()
    session_id = str(uuid.uuid4())
    called = {"count": 0}

    async def fake_execute(*args, **kwargs):
        called["count"] += 1
        return {"exported": True}

    monkeypatch.setattr(registry, "execute", fake_execute)

    async def fake_chat(messages, **kwargs):
        return {
            "role": "assistant",
            "content": "",
            "tool_calls": [
                {
                    "id": "call_doc_01",
                    "type": "function",
                    "function": {
                        "name": "export_script_to_vault",
                        "arguments": json.dumps({"title": "Draft Script", "content": "Hook text", "destination": "drive"}),
                    },
                }
            ],
            "provider": "groq",
            "model": "test-model",
        }

    monkeypatch.setattr(gateway, "chat", fake_chat)

    deps = GraphRuntimeDeps(db=None, user_id=user_id, tool_registry=registry, gateway=gateway)  # type: ignore[arg-type]
    config = runtime.thread_config(session_id)
    initial_state = {
        "user_id": str(user_id),
        "session_id": session_id,
        "prompt": "Save to Google Doc right now",
        "system_prompt": "System",
        "messages": [{"role": "system", "content": "System"}, {"role": "user", "content": "Save to Google Doc"}],
        "active_connectors": ["vault"],
        "creator_context": {},
        "require_approval": True,
    }

    with bind_graph_runtime_deps(deps):
        async for _ in runtime.graph.astream(initial_state, config=config, stream_mode="updates"):
            pass

    assert await runtime.get_pending_interrupt(session_id) is not None

    # User declines -> graph finishes cleanly without executing the export!
    with bind_graph_runtime_deps(deps):
        async for _ in runtime.graph.astream(
            Command(resume={"approved": False, "note": "Not ready to export yet"}),
            config=config,
            stream_mode="updates",
        ):
            pass

    assert called["count"] == 0
    snapshot = await runtime.graph.aget_state(config)
    assert snapshot.values["hitl_cancelled"] is True
    assert snapshot.values["executed_tools"][0]["cancelled"] is True
