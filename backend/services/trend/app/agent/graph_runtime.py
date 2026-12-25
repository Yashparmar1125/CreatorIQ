"""LangGraph Multi-Agent Copilot Runtime (Supervisor + 4 Specialists + HITL `interrupt()`).

Architecture:
    START
      │
      ▼
    [supervisor]  ── Pydantic-structured intent routing (`SupervisorDecision`)
      │
      ├─ route == "direct" or needs_tools == False ──► END (CopilotAgent streams live tokens)
      │
      └─ route in {"research", "analyst", "producer", "operator"}
            │
            ▼
         [specialist_plan]  ── Calls LLM with ONLY that specialist's prompt & filtered tools
            │
            ├─ No tool_calls ──► END (returns specialist's draft_response)
            │
            └─ Has tool_calls
                  │
                  ▼
               [tool_executor]
                  ├─ If tool ∈ SIDE_EFFECT_TOOLS & require_approval == True:
                  │    Calls native LangGraph `interrupt(ApprovalRequestPayload)`!
                  │    Graph suspends durably under `thread_id = session_id`.
                  │    Resumes cleanly via `Command(resume={"approved": ..., "edited_arguments": ...})`.
                  ├─ Executes approved / read-only tools in parallel via Pydantic-validated `ToolRegistry`
                  └─ Loops back to `specialist_plan` (up to `MAX_TOOL_ROUNDS`) or finishes -> END

Runtime Dependency Isolation:
  All non-serializable objects (`db: AsyncSession`, `ToolRegistry`, `AgentTraceSession`) live in an
  async-task-local `ContextVar` (`_runtime_deps_ctx`), keeping `CopilotGraphState` 100% pure JSON
  for seamless compatibility with both `MemorySaver` and `AsyncPostgresSaver`.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any, Iterator, TypedDict

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.schemas import (
    SIDE_EFFECT_TOOLS,
    TOOL_SPECS,
    SupervisorDecision,
    build_openai_tools,
)
from app.agent.tool_registry import ToolRegistry
from app.agent.tracing import AgentTraceSession
from app.core.db import SessionLocal
from app.core.llm_router import LLMGateway, llm_gateway

logger = logging.getLogger(__name__)

MAX_TOOL_ROUNDS = 2

SPECIALIST_DIRECTIVES: dict[str, str] = {
    "research": (
        "ACTIVE SPECIALIST: Signal & Competitor Researcher.\n"
        "Focus on gathering verified evidence using your research tools (trends catalog, small-channel "
        "outliers, live YouTube uploads, and web news). Always cite real metrics and proof videos."
    ),
    "analyst": (
        "ACTIVE SPECIALIST: Channel & Retention Analyst.\n"
        "Focus on evaluating this creator's actual channel DNA, breakout outliers, audience fit, "
        "saved opportunities, and retention patterns before making recommendations."
    ),
    "producer": (
        "ACTIVE SPECIALIST: Executive Packaging & Script Producer.\n"
        "Focus on high-conviction Title + Thumbnail pairs, 0–30s visual hook blueprints, retention "
        "pacing, and structured outlines tailored to this creator's style and past vault scripts."
    ),
    "operator": (
        "ACTIVE SPECIALIST: Workspace & Publishing Operator.\n"
        "Focus on checking Google Calendar availability, booking content milestones, searching past "
        "Drive/Notion notes, or exporting formatted scripts/briefs to the Knowledge Vault."
    ),
    "direct": (
        "ACTIVE MODE: Direct Creative Partner.\n"
        "Respond directly, concisely, and conversationally without unnecessary tool lookups."
    ),
}


@dataclass
class GraphRuntimeDeps:
    """Task-scoped non-serializable dependencies injected outside LangGraph checkpoint state."""

    db: AsyncSession
    user_id: uuid.UUID
    tool_registry: ToolRegistry
    gateway: LLMGateway
    tracer: AgentTraceSession | None = None


_runtime_deps_ctx: ContextVar[GraphRuntimeDeps | None] = ContextVar("copilot_graph_deps", default=None)


@contextmanager
def bind_graph_runtime_deps(deps: GraphRuntimeDeps) -> Iterator[None]:
    token = _runtime_deps_ctx.set(deps)
    try:
        yield
    finally:
        _runtime_deps_ctx.reset(token)


def _get_deps() -> GraphRuntimeDeps:
    deps = _runtime_deps_ctx.get()
    if deps is None:
        raise RuntimeError("CopilotGraphRuntime executed without bound GraphRuntimeDeps.")
    return deps


class CopilotGraphState(TypedDict, total=False):
    """100% JSON-serializable state persisted across LangGraph checkpoints & HITL interrupts."""

    user_id: str
    session_id: str
    prompt: str
    system_prompt: str
    messages: list[dict[str, Any]]
    active_connectors: list[str]
    creator_context: dict[str, Any]
    require_approval: bool

    # Supervisor routing outputs
    route: str
    route_reasoning: str
    needs_tools: bool

    # Execution accumulators
    round_count: int
    pending_tool_calls: list[dict[str, Any]]
    executed_tools: list[dict[str, Any]]
    emitted_cards: list[dict[str, Any]]
    draft_response: str
    hitl_cancelled: bool

    # Telemetry
    provider: str
    model: str
    usage: dict[str, Any]


def _compact_tool_result_for_llm(tool_result: dict[str, Any], max_chars: int = 2400) -> str:
    raw = json.dumps(tool_result, ensure_ascii=False)
    return raw if len(raw) <= max_chars else raw[:max_chars] + "...(truncated)"


def _format_step_summary(name: str, args: dict[str, Any]) -> tuple[str, str]:
    step_label = name.replace("_", " ").title()
    target_label = (
        args.get("title")
        or args.get("query")
        or args.get("niche")
        or args.get("trend_id_or_topic")
        or ("calendar" if "calendar" in name or "schedule" in name else "channel")
    )
    if name == "schedule_content_milestone" and args.get("title"):
        summary = f"Scheduling '{args.get('title')}' on Google Calendar"
    elif name == "get_calendar_schedule":
        summary = f"Checking Google Calendar schedule ({args.get('days_ahead', 14)} days)"
    elif name == "search_knowledge_vault":
        summary = f"Searching Knowledge Vault for '{args.get('query') or 'recent docs'}'"
    elif name == "export_script_to_vault":
        summary = f"Exporting '{args.get('title') or 'Script Brief'}' to Knowledge Vault"
    elif name == "remember":
        summary = f"Saving preference '{args.get('key', '')}' to Creator Memory"
    else:
        summary = f"Querying {step_label} for '{target_label}'"
    return step_label, summary


def _extract_cards_from_tool_result(tool_name: str, tool_result: dict[str, Any]) -> list[dict[str, Any]]:
    cards: list[dict[str, Any]] = []
    if tool_name == "search_trends" and tool_result.get("trends"):
        for tr in tool_result["trends"][:2]:
            cards.append({"card_type": "trend", "payload": tr})
    elif tool_name == "find_small_channel_outliers" and tool_result.get("outlier_videos"):
        for ov in tool_result["outlier_videos"][:2]:
            cards.append({"card_type": "video", "payload": ov})
    elif tool_name == "search_youtube_live" and tool_result.get("videos"):
        for yv in tool_result["videos"][:2]:
            cards.append({"card_type": "video", "payload": yv})
    elif tool_name == "get_competitor_breakouts" and tool_result.get("alerts"):
        for al in tool_result["alerts"][:2]:
            cards.append({"card_type": "video", "payload": al})
    elif tool_name == "schedule_content_milestone" and tool_result.get("scheduled") and tool_result.get("event"):
        cards.append({"card_type": "calendar", "payload": tool_result["event"]})
    elif tool_name == "export_script_to_vault" and tool_result.get("exported") and tool_result.get("document"):
        cards.append({"card_type": "document", "payload": tool_result["document"]})
    return cards


def _fast_heuristic_route(prompt: str, active_connectors: list[str]) -> SupervisorDecision | None:
    """Fast zero-LLM routing for unambiguous intents to minimize TTFT latency."""
    p = (prompt or "").lower().strip()
    if any(k in p for k in ("schedule ", "book ", "calendar", "free slot", "when am i free", "export to ", "save to google doc", "save to notion", "create a doc", "notion page")):
        return SupervisorDecision(
            route="operator",
            reasoning="Explicit calendar scheduling or Google Docs/Notion vault operation requested.",
            needs_tools=True,
        )
    if any(k in p for k in ("what's trending", "trending right now", "small channel outlier", "search youtube", "search the web", "latest news")):
        return SupervisorDecision(
            route="research",
            reasoning="Explicit live trend, outlier, or web/YouTube research requested.",
            needs_tools=True,
        )
    if any(k in p for k in ("my channel stats", "my outliers", "saved trends", "why did my video", "my retention")):
        return SupervisorDecision(
            route="analyst",
            reasoning="Explicit channel analytics, outlier review, or saved-trends inspection requested.",
            needs_tools=True,
        )
    return None


# ─────────────────────────────────────────────────────────────────────────────
# LangGraph Nodes
# ─────────────────────────────────────────────────────────────────────────────
async def supervisor_node(state: CopilotGraphState) -> dict[str, Any]:
    """Classify creator intent into one of 4 specialist agents or fast direct mode."""
    deps = _get_deps()
    prompt = state.get("prompt", "")
    active_connectors = state.get("active_connectors") or []

    decision = _fast_heuristic_route(prompt, active_connectors)
    if decision is None:
        try:
            router_messages = [
                {
                    "role": "system",
                    "content": (
                        "You are the Supervisor Router for CreatorIQ Copilot, a YouTube creator studio.\n"
                        "Classify the creator's latest message into the single best specialist route:\n"
                        "- 'research': discovering trends, checking live YouTube competition, small-channel outliers, or current web news.\n"
                        "- 'analyst': auditing the creator's own channel stats, historical outliers, saved trends, or retention fit.\n"
                        "- 'producer': crafting titles, thumbnails, hooks, script outlines, or full video strategies.\n"
                        "- 'operator': checking Google Calendar, scheduling milestones, searching/exporting scripts to Google Docs or Notion.\n"
                        "- 'direct': quick conversational follow-up, rewriting a sentence/hook already in chat, or simple Q&A that needs ZERO tool calls."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Active connectors: {active_connectors}\nCreator message: {prompt[:600]}",
                },
            ]
            decision = await deps.gateway.chat_structured(
                router_messages,
                response_model=SupervisorDecision,
                temperature=0.0,
                prefer_provider="groq",
                max_retries=1,
            )
        except Exception as exc:
            logger.debug("Supervisor LLM routing fallback to 'producer': %s", exc)
            decision = SupervisorDecision(
                route="producer",
                reasoning="Defaulting to Executive Producer specialist.",
                needs_tools=True,
            )

    if deps.tracer is not None:
        deps.tracer.record_route(decision.route, decision.reasoning, decision.needs_tools)

    # Append specialist directive to system message cleanly
    messages = list(state.get("messages") or [])
    directive = SPECIALIST_DIRECTIVES.get(decision.route, SPECIALIST_DIRECTIVES["producer"])
    if messages and messages[0].get("role") == "system":
        messages[0] = {
            **messages[0],
            "content": f"{messages[0]['content']}\n\n=== SPECIALIST AGENT ROLE ===\n{directive}",
        }

    return {
        "route": decision.route,
        "route_reasoning": decision.reasoning,
        "needs_tools": decision.needs_tools,
        "messages": messages,
        "round_count": 0,
        "executed_tools": list(state.get("executed_tools") or []),
        "emitted_cards": list(state.get("emitted_cards") or []),
        "pending_tool_calls": [],
        "draft_response": "",
        "hitl_cancelled": False,
    }


async def specialist_plan_node(state: CopilotGraphState) -> dict[str, Any]:
    """Invoke the selected specialist with ONLY its scoped, Pydantic-derived tools."""
    deps = _get_deps()
    route = state.get("route", "producer")
    active_connectors = state.get("active_connectors") or []
    messages = list(state.get("messages") or [])

    scoped_tools = build_openai_tools(active_connectors=active_connectors, specialist=route)
    if not scoped_tools:
        # No tools enabled for this specialist -> skip straight to streamed synthesis
        return {"pending_tool_calls": [], "draft_response": ""}

    response = await deps.gateway.chat(messages, tools=scoped_tools, temperature=0.45)
    tool_calls = response.get("tool_calls") or []
    content = (response.get("content") or "").strip()
    provider = response.get("provider", "groq")
    model = response.get("model", "openai/gpt-oss-120b")
    usage = response.get("usage") or {}

    if not tool_calls:
        return {
            "pending_tool_calls": [],
            "draft_response": content,
            "provider": provider,
            "model": model,
            "usage": usage,
        }

    # Normalize & prepare tool calls for execution / HITL check
    prepared: list[dict[str, Any]] = []
    for tc in tool_calls[:3]:
        fn = tc.get("function", {})
        name = fn.get("name") or ""
        call_id = tc.get("id") or f"call_{uuid.uuid4().hex[:10]}"
        raw_args = fn.get("arguments", "{}")
        if isinstance(raw_args, dict):
            args = raw_args
        else:
            try:
                args = json.loads(raw_args) if raw_args else {}
            except Exception:
                args = {}
        label, summary = _format_step_summary(name, args)
        prepared.append(
            {
                "id": call_id,
                "name": name,
                "arguments": args,
                "label": label,
                "summary": summary,
            }
        )

    messages.append(
        {
            "role": "assistant",
            "content": response.get("content") or None,
            "tool_calls": tool_calls[:3],
        }
    )

    return {
        "messages": messages,
        "pending_tool_calls": prepared,
        "provider": provider,
        "model": model,
        "usage": usage,
    }


async def tool_executor_node(state: CopilotGraphState) -> dict[str, Any]:
    """
    Execute pending tool calls via Pydantic-validated `ToolRegistry`.

    HITL Safety Gate:
      If any pending tool is in `SIDE_EFFECT_TOOLS` (`schedule_content_milestone`,
      `export_script_to_vault`) AND `state["require_approval"]` is True, invokes native
      LangGraph `interrupt(...)` to pause execution and wait for explicit creator approval.
    """
    deps = _get_deps()
    pending = list(state.get("pending_tool_calls") or [])
    messages = list(state.get("messages") or [])
    executed = list(state.get("executed_tools") or [])
    cards = list(state.get("emitted_cards") or [])
    creator_context = state.get("creator_context") or {}
    require_approval = bool(state.get("require_approval", False))
    route = state.get("route", "operator")
    hitl_cancelled = False

    approved_calls: list[dict[str, Any]] = []
    for call in pending:
        name = call["name"]
        args = dict(call.get("arguments") or {})

        if require_approval and name in SIDE_EFFECT_TOOLS:
            spec = TOOL_SPECS.get(name)
            approval_payload = {
                "action_id": call["id"],
                "thread_id": state.get("session_id", ""),
                "tool": name,
                "label": call["label"],
                "summary": call["summary"],
                "arguments": args,
                "connector": spec.connector if spec else None,
            }
            # REAL LangGraph durable HITL pause — resumes via Command(resume={...})
            human_decision = interrupt(approval_payload)
            is_approved = bool(
                human_decision.get("approved", False)
                if isinstance(human_decision, dict)
                else human_decision
            )
            if not is_approved:
                hitl_cancelled = True
                note = (
                    str(human_decision.get("note") or "").strip()
                    if isinstance(human_decision, dict)
                    else ""
                )
                cancel_result = {
                    "cancelled_by_user": True,
                    "message": note or f"Creator declined executing '{name}'.",
                }
                executed.append(
                    {
                        "tool": name,
                        "label": call["label"],
                        "summary": f"Cancelled: {call['summary']}",
                        "duration_ms": 0,
                        "data": cancel_result,
                        "cancelled": True,
                    }
                )
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call["id"],
                        "name": name,
                        "content": _compact_tool_result_for_llm(cancel_result),
                    }
                )
                continue

            if isinstance(human_decision, dict) and isinstance(human_decision.get("edited_arguments"), dict):
                args.update(human_decision["edited_arguments"])
                call = {**call, "arguments": args}

        approved_calls.append(call)

    async def _exec_one(pc: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any], int]:
        t0 = time.perf_counter()
        if len(approved_calls) > 1:
            async with SessionLocal() as tool_db:
                res = await deps.tool_registry.execute(
                    tool_db,
                    user_id=deps.user_id,
                    tool_name=pc["name"],
                    arguments=pc["arguments"],
                    creator_context=creator_context,
                )
                await tool_db.commit()
        else:
            res = await deps.tool_registry.execute(
                deps.db,
                user_id=deps.user_id,
                tool_name=pc["name"],
                arguments=pc["arguments"],
                creator_context=creator_context,
            )
        dur_ms = int((time.perf_counter() - t0) * 1000)
        return pc, res, dur_ms

    if approved_calls:
        completed = await asyncio.gather(*[_exec_one(pc) for pc in approved_calls])
        for pc, tool_result, dur_ms in completed:
            name = pc["name"]
            if deps.tracer is not None:
                deps.tracer.record_tool(
                    tool_name=name,
                    duration_ms=dur_ms,
                    success="error" not in tool_result,
                    specialist=route,
                )
            executed.append(
                {
                    "tool": name,
                    "label": pc["label"],
                    "summary": pc["summary"],
                    "duration_ms": dur_ms,
                    "args": pc["arguments"],
                    "data": tool_result,
                }
            )
            cards.extend(_extract_cards_from_tool_result(name, tool_result))
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": pc["id"],
                    "name": name,
                    "content": _compact_tool_result_for_llm(tool_result),
                }
            )

    return {
        "messages": messages,
        "executed_tools": executed,
        "emitted_cards": cards,
        "pending_tool_calls": [],
        "round_count": int(state.get("round_count", 0)) + 1,
        "hitl_cancelled": hitl_cancelled,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Conditional Edge Routers
# ─────────────────────────────────────────────────────────────────────────────
def _route_after_supervisor(state: CopilotGraphState) -> str:
    if state.get("route") == "direct" or not state.get("needs_tools", True):
        return END
    return "specialist_plan"


def _route_after_specialist(state: CopilotGraphState) -> str:
    if state.get("pending_tool_calls"):
        return "tool_executor"
    return END


def _route_after_tools(state: CopilotGraphState) -> str:
    if state.get("hitl_cancelled"):
        return END
    if int(state.get("round_count", 0)) >= MAX_TOOL_ROUNDS:
        return END
    if len(state.get("executed_tools") or []) >= 3:
        return END
    return "specialist_plan"


class CopilotGraphRuntime:
    """Compiled LangGraph StateGraph wrapper with pluggable checkpointer (MemorySaver / Postgres)."""

    def __init__(self, checkpointer: Any | None = None) -> None:
        self.checkpointer = checkpointer or MemorySaver()
        self.graph = self._compile()

    def _compile(self):
        builder = StateGraph(CopilotGraphState)
        builder.add_node("supervisor", supervisor_node)
        builder.add_node("specialist_plan", specialist_plan_node)
        builder.add_node("tool_executor", tool_executor_node)

        builder.add_edge(START, "supervisor")
        builder.add_conditional_edges("supervisor", _route_after_supervisor)
        builder.add_conditional_edges("specialist_plan", _route_after_specialist)
        builder.add_conditional_edges("tool_executor", _route_after_tools)

        return builder.compile(checkpointer=self.checkpointer)

    def thread_config(self, session_id: str) -> dict[str, Any]:
        return {"configurable": {"thread_id": str(session_id)}}

    async def get_pending_interrupt(self, session_id: str) -> dict[str, Any] | None:
        """Inspect whether a session thread is currently paused awaiting HITL approval."""
        snapshot = await self.graph.aget_state(self.thread_config(session_id))
        if snapshot is None or not getattr(snapshot, "tasks", None):
            return None
        for task in snapshot.tasks:
            interrupts = getattr(task, "interrupts", None) or ()
            if interrupts:
                val = getattr(interrupts[0], "value", None)
                if isinstance(val, dict):
                    return val
        return None


# Process-wide singleton compiled graph (shares MemorySaver across HTTP chat + approve calls)
copilot_graph_runtime = CopilotGraphRuntime()
