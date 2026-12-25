"""CreatorIQ Autonomous Copilot Agent (Phase 2 — LangGraph Multi-Agent + Semantic Memory + HITL).

Preserves 100% wire compatibility with the React SSE frontend (`session`, `step`, `card`,
`token`, `done`) while upgrading the engine underneath to:
  1. Real LangGraph `StateGraph` orchestration (Supervisor -> 4 Specialists -> Tool Executor).
  2. Native LangGraph `interrupt()` + `Command(resume=...)` Human-in-the-Loop approval gates
     for external workspace writes (`schedule_content_milestone`, `export_script_to_vault`).
  3. Mem0-style Hybrid Semantic Memory (`SemanticMemoryService`) retrieving only prompt-relevant
     creator facts + pinned `avoid`/`dislike` guardrails.
  4. True token-by-token streaming via `llm_gateway.stream_chat()`.
  5. Langfuse + OpenTelemetry turn tracing (`AgentTraceSession`).
"""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, AsyncGenerator, Literal

from langgraph.types import Command
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.graph_runtime import (
    CopilotGraphRuntime,
    GraphRuntimeDeps,
    bind_graph_runtime_deps,
    copilot_graph_runtime,
)
from app.agent.semantic_memory import SemanticMemoryService
from app.agent.tool_registry import ToolRegistry
from app.agent.tracing import AgentTraceSession
from app.core.db import SessionLocal
from app.core.llm_router import LLMGateway, llm_gateway
from app.models.chat_models import AgentToolCallLog, ChatMessage, ChatSession
from app.repositories.memory_repository import MemoryRepository

logger = logging.getLogger(__name__)

CONVERSATIONAL_GREETINGS = {"hi", "hello", "hey", "hii", "hiii", "yo", "sup", "thanks", "thank you"}


class ExtractedMemoryItem(BaseModel):
    category: Literal["preference", "project", "schedule", "style", "avoid"] = "preference"
    key: str = Field(..., min_length=2, max_length=120)
    value: str = Field(..., min_length=2, max_length=500)


class MemoryExtractionEnvelope(BaseModel):
    memories: list[ExtractedMemoryItem] = Field(default_factory=list, max_length=3)


class CopilotAgent:
    """High-level SSE streaming facade backed by LangGraph, Semantic Memory, and MCP tools."""

    def __init__(
        self,
        *,
        runtime: CopilotGraphRuntime | None = None,
        gateway: LLMGateway | None = None,
        tool_registry: ToolRegistry | None = None,
        semantic_memory: SemanticMemoryService | None = None,
    ) -> None:
        self.memory_repo = MemoryRepository()
        self.semantic_memory = semantic_memory or SemanticMemoryService(repo=self.memory_repo)
        self.tool_registry = tool_registry or ToolRegistry(semantic_memory=self.semantic_memory)
        self.gateway = gateway or llm_gateway
        self.runtime = runtime or copilot_graph_runtime

    async def _extract_and_save_memories_bg(
        self,
        user_id: uuid.UUID,
        user_prompt: str,
        assistant_reply: str,
    ) -> None:
        """Pydantic-validated silent background memory extraction with semantic deduplication."""
        if len(user_prompt.strip()) < 12:
            return
        try:
            extraction_messages = [
                {
                    "role": "system",
                    "content": (
                        "You are a silent memory extractor for a YouTube creator copilot.\n"
                        "Inspect the user's message. If the user reveals any lasting personal preference, "
                        "active video project they are working on, filming/publishing schedule preference, "
                        "format constraint, or topic they want to avoid, extract up to 3 concise memory items.\n"
                        "If no new personal fact, project decision, or preference is stated by the user, "
                        "return an empty `memories` list."
                    ),
                },
                {
                    "role": "user",
                    "content": f"User message: {user_prompt[:800]}\nAssistant summary: {assistant_reply[:400]}",
                },
            ]
            parsed = await self.gateway.chat_structured(
                extraction_messages,
                response_model=MemoryExtractionEnvelope,
                temperature=0.1,
                prefer_provider="gemini",
            )
            if not parsed.memories:
                return

            async with SessionLocal() as bg_db:
                for item in parsed.memories[:3]:
                    await self.semantic_memory.remember_semantic(
                        bg_db,
                        user_id=user_id,
                        category=item.category[:64],
                        key=item.key[:120],
                        value=item.value[:500],
                        confidence=0.95,
                    )
                await bg_db.commit()
        except Exception as e:
            logger.debug("Silent background memory extraction skipped: %s", e)

    async def _dispatch_memory_extraction(
        self,
        user_id: uuid.UUID,
        user_prompt: str,
        assistant_reply: str,
    ) -> None:
        """Enqueue memory extraction onto the durable ARQ worker if available, else run in-process."""
        try:
            from app.worker import enqueue_memory_extraction

            if await enqueue_memory_extraction(str(user_id), user_prompt, assistant_reply):
                return
        except Exception:
            pass
        asyncio.create_task(self._extract_and_save_memories_bg(user_id, user_prompt, assistant_reply))

    def _build_system_prompt(
        self,
        creator_context: dict[str, Any],
        relevant_memories: list[dict[str, Any]],
    ) -> str:
        ist = timezone(timedelta(hours=5, minutes=30))
        now_ist = datetime.now(ist)
        upcoming_days_map = ", ".join(
            [
                f"{(now_ist + timedelta(days=d)).strftime('%A %b %d, %Y')} ({(now_ist + timedelta(days=d)).strftime('%Y-%m-%d')})"
                for d in range(1, 8)
            ]
        )

        memory_bullets = (
            "\n".join(
                [
                    f"• [{m['category']}] {m['key']}: {m['value']}"
                    for m in relevant_memories
                ]
            )
            if relevant_memories
            else "None recorded yet."
        )

        niches = ", ".join(creator_context.get("niches") or ["General"])
        channel_name = creator_context.get("channel_name")
        handle = creator_context.get("handle")
        sub_count = creator_context.get("subscriber_count", 0)
        is_oauth_connected = creator_context.get("is_oauth_connected", False)

        channel_desc = (
            f"{channel_name} ({handle or ''}, {sub_count:,} subscribers) [Connected YouTube Channel]"
            if is_oauth_connected and channel_name
            else f"{channel_name} ({sub_count:,} subscribers)"
            if channel_name
            else "Manual Creator Profile"
        )

        reach_ratio = float(creator_context.get("median_reach_ratio") or 0.35)
        dominant_traffic = str(creator_context.get("dominant_traffic_source") or "browse")
        raw_retention = creator_context.get("median_retention_30s_pct")
        retention_str = (
            f" | {float(raw_retention):.1f}% measured average view percentage"
            if raw_retention is not None and float(raw_retention) != 55.0
            else ""
        )
        outliers = creator_context.get("top_outliers", [])
        outliers_summary = (
            "; ".join(
                [
                    f"\"{o.get('title')}\" ({o.get('reach_ratio')}x reach ratio, {o.get('view_count', 0):,} views)"
                    for o in outliers[:3]
                ]
            )
            if outliers
            else "No historical outlier videos indexed yet."
        )

        dash_trends = creator_context.get("dashboard_trends") or []
        dash_trends_summary = (
            "\n".join(
                [
                    f"  {t.get('rank')}. \"{t.get('topic')}\" (Score: {t.get('opportunity_score')}, Status: {t.get('lifecycle')}) — {t.get('why_predicted')}"
                    for t in dash_trends
                ]
            )
            if dash_trends
            else "  None loaded."
        )
        saved_trends = creator_context.get("saved_trends") or []
        saved_summary = ", ".join([f'"{s}"' for s in saved_trends]) if saved_trends else "None saved yet."

        episodic_notes = creator_context.get("recent_sessions_summary") or []
        episodic_summary = (
            "\n".join([f"  • {note}" for note in episodic_notes])
            if episodic_notes
            else "  No prior chat sessions."
        )

        attached_trend = creator_context.get("attached_trend_context")
        attached_trend_block = ""
        if isinstance(attached_trend, dict) and attached_trend.get("topic"):
            at_proofs = attached_trend.get("proof_videos") or []
            proof_lines = "; ".join(
                [
                    f"\"{pv.get('title')}\" by {pv.get('channel_title') or pv.get('channel') or 'Creator'} "
                    f"({pv.get('view_count') or pv.get('views') or 0:,} views, {pv.get('reach_ratio') or pv.get('reach_multiplier') or ''}x reach)"
                    for pv in at_proofs[:3]
                    if isinstance(pv, dict)
                ]
            )
            attached_trend_block = (
                "=== ATTACHED TREND OPPORTUNITY BRIEF (SELECTED BY CREATOR ON TREND DETAIL PAGE) ===\n"
                f"• Topic: {attached_trend.get('topic')}\n"
                f"• Opportunity Score: {attached_trend.get('opportunity_score', 'N/A')} | Lifecycle: {attached_trend.get('lifecycle', 'N/A')} | "
                f"Reach Multiple: {attached_trend.get('reach_ratio', 'N/A')}x | Outlier Streak: {attached_trend.get('outlier_streak', 0)} days\n"
                f"• Why Trending: {attached_trend.get('why_trending') or attached_trend.get('why_predicted') or 'Strong niche momentum'}\n"
                f"• Recommended Angle / Hook Blueprint: {attached_trend.get('content_angle') or attached_trend.get('hook_blueprint') or 'Direct proof-led hook'}\n"
                f"• Curated Title Angles: {', '.join(attached_trend.get('curated_titles') or []) or 'None'}\n"
                f"• Breakout Proof Videos: {proof_lines or 'None listed'}\n\n"
            )

        return (
            "You are CreatorIQ Copilot—a sharp, deeply personal YouTube Executive Producer and creative partner.\n"
            "You know this creator, their channel DNA, their best-performing videos, their active dashboard trends, "
            "and their past conversations intimately.\n\n"
            "=== LIVE TEMPORAL ANCHOR (USE THIS EXACT DATE/TIME) ===\n"
            f"• Current Date & Time (IST): {now_ist.strftime('%A, %B %d, %Y at %I:%M %p IST')} ({now_ist.isoformat()})\n"
            f"• Next 7 Days Calendar Reference: {upcoming_days_map}\n"
            "• NEVER hallucinate past years like 2024 or 2025. Always anchor schedules to the live dates above.\n\n"
            "=== WHO YOU ARE WORKING WITH (LIVE CREATOR CONTEXT) ===\n"
            f"• Channel: {channel_desc}\n"
            f"• Core Niches: {niches}\n"
            f"• Audience Geography: {creator_context.get('country', 'India')} (Peak publish window: 6:00 PM – 9:00 PM IST)\n"
            f"• Creator Tone & Style: {creator_context.get('tone', 'Direct, analytical, high-conviction')}\n"
            f"• Performance DNA: {reach_ratio:.2f}x median reach ratio | Primarily {dominant_traffic} traffic{retention_str}\n"
            f"• Proven Channel Outliers: {outliers_summary}\n\n"
            f"{attached_trend_block}"
            "=== CREATOR'S LIVE DASHBOARD & SAVED OPPORTUNITIES ===\n"
            f"• Current Top Ranked Opportunities on Dashboard:\n{dash_trends_summary}\n"
            f"• Creator's Saved Trends: {saved_summary}\n\n"
            "=== RELEVANT SEMANTIC CREATOR MEMORY & RECENT CONTINUITY ===\n"
            f"• Semantically Recalled Preferences & Guardrails:\n{memory_bullets}\n"
            f"• Recent Cross-Session Continuity:\n{episodic_summary}\n\n"
            "=== RESPONSE STANDARDS ===\n"
            "1. Match format, length, and tone to what the creator actually asked for.\n"
            "2. Ground feedback in real channel evidence and tool outputs—never invent numbers or guarantees.\n"
            "3. Zero raw JSON payloads, zero HTML tags (`<br>`), zero robotic internal formulas.\n"
            "4. When a workspace write action succeeds, share the exact date/time or clickable link cleanly.\n"
        )

    async def _stream_graph_execution(
        self,
        *,
        db: AsyncSession,
        user_id: uuid.UUID,
        session: ChatSession,
        graph_input: Any,
        tracer: AgentTraceSession,
        prompt_for_memory: str,
    ) -> AsyncGenerator[str, None]:
        """Execute (or resume) the compiled LangGraph graph and yield real-time SSE frames."""
        config = self.runtime.thread_config(str(session.id))
        deps = GraphRuntimeDeps(
            db=db,
            user_id=user_id,
            tool_registry=self.tool_registry,
            gateway=self.gateway,
            tracer=tracer,
        )

        seen_tools_count = 0
        seen_cards_count = 0
        interrupted_payload: dict[str, Any] | None = None

        with bind_graph_runtime_deps(deps):
            async for update in self.runtime.graph.astream(
                graph_input,
                config=config,
                stream_mode="updates",
            ):
                if "__interrupt__" in update:
                    interrupts = update["__interrupt__"]
                    if interrupts:
                        first = interrupts[0]
                        interrupted_payload = (
                            getattr(first, "value", first)
                            if not isinstance(first, dict)
                            else first
                        )
                    break

                for node_name, node_out in update.items():
                    if not isinstance(node_out, dict):
                        continue

                    if node_name == "supervisor" and node_out.get("route"):
                        yield (
                            f"data: {json.dumps({'type': 'agent_route', 'route': node_out['route'], 'reasoning': node_out.get('route_reasoning', ''), 'needs_tools': node_out.get('needs_tools', True)})}\n\n"
                        )

                    elif node_name == "specialist_plan":
                        for pc in node_out.get("pending_tool_calls") or []:
                            yield (
                                f"data: {json.dumps({'type': 'step', 'tool': pc['name'], 'label': pc['label'], 'summary': pc['summary'], 'status': 'running'})}\n\n"
                            )

                    elif node_name == "tool_executor":
                        all_exec = node_out.get("executed_tools") or []
                        for item in all_exec[seen_tools_count:]:
                            db.add(
                                AgentToolCallLog(
                                    id=uuid.uuid4(),
                                    user_id=user_id,
                                    session_id=session.id,
                                    tool_name=item["tool"],
                                    args_json=item.get("args") or {},
                                    duration_ms=int(item.get("duration_ms") or 0),
                                    provider_model=str(node_out.get("model") or "langgraph"),
                                    success="error" not in (item.get("data") or {}),
                                )
                            )
                            yield (
                                f"data: {json.dumps({'type': 'step', 'tool': item['tool'], 'label': item['label'], 'summary': item['summary'], 'duration_ms': item.get('duration_ms', 0), 'status': 'done'})}\n\n"
                            )
                        seen_tools_count = len(all_exec)

                        all_cards = node_out.get("emitted_cards") or []
                        for card in all_cards[seen_cards_count:]:
                            yield (
                                f"data: {json.dumps({'type': 'card', 'card_type': card['card_type'], 'payload': card['payload']})}\n\n"
                            )
                        seen_cards_count = len(all_cards)

        # ── Case A: Paused at LangGraph HITL interrupt() awaiting creator confirmation ──
        if interrupted_payload is not None:
            summary_line = interrupted_payload.get("summary") or f"Run `{interrupted_payload.get('tool')}`"
            pause_text = (
                f"Before I make changes to your connected workspace (**{summary_line}**), "
                "please confirm below so I can proceed."
            )
            yield f"data: {json.dumps({'type': 'approval_required', 'approval': interrupted_payload})}\n\n"
            yield f"data: {json.dumps({'type': 'token', 'delta': pause_text})}\n\n"

            asst_msg = ChatMessage(
                id=uuid.uuid4(),
                session_id=session.id,
                user_id=user_id,
                role="assistant",
                content=pause_text,
                metadata_json={
                    "awaiting_approval": True,
                    "approval": interrupted_payload,
                    "trace": tracer.summary(),
                },
            )
            db.add(asst_msg)
            session.updated_at = datetime.now(timezone.utc)
            await db.commit()
            yield f"data: {json.dumps({'type': 'done', 'message_id': str(asst_msg.id), 'awaiting_approval': True})}\n\n"
            return

        # ── Case B: Graph completed -> stream final synthesis token-by-token ──
        snapshot = await self.runtime.graph.aget_state(config)
        final_state: dict[str, Any] = dict(snapshot.values) if snapshot and snapshot.values else {}

        final_text = (final_state.get("draft_response") or "").strip()
        executed_tools = list(final_state.get("executed_tools") or [])
        emitted_cards = list(final_state.get("emitted_cards") or [])
        last_provider = str(final_state.get("provider") or "groq")
        last_model = str(final_state.get("model") or "openai/gpt-oss-120b")
        last_usage: dict[str, Any] = dict(final_state.get("usage") or {})
        streamed_live = False

        if not final_text:
            synth_messages = list(final_state.get("messages") or [])
            if executed_tools:
                synth_messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Respond directly to the creator's request using the tool results above. "
                            "Keep your response natural, accurate to the tool outputs, and tailored to their intent. "
                            "Do not call any more tools."
                        ),
                    }
                )
            streamed_parts: list[str] = []
            try:
                async for chunk in self.gateway.stream_chat(
                    synth_messages,
                    temperature=0.55,
                    prefer_provider="groq",
                ):
                    if chunk.delta:
                        streamed_live = True
                        streamed_parts.append(chunk.delta)
                        yield f"data: {json.dumps({'type': 'token', 'delta': chunk.delta})}\n\n"
                    if chunk.done:
                        last_provider = chunk.provider or last_provider
                        last_model = chunk.model or last_model
                        if chunk.usage:
                            last_usage = chunk.usage
                final_text = "".join(streamed_parts).strip()
            except Exception as stream_err:
                logger.warning("True streaming synthesis failed (%s); falling back to Gemini.", stream_err)
                try:
                    gemini_resp = await self.gateway.chat(
                        synth_messages,
                        prefer_provider="gemini",
                        temperature=0.55,
                    )
                    final_text = (gemini_resp.get("content") or "").strip()
                    last_provider = gemini_resp.get("provider", "gemini")
                    last_model = gemini_resp.get("model", "gemini-2.5-flash")
                    last_usage = gemini_resp.get("usage") or last_usage
                except Exception as g_err:
                    logger.warning("Gemini synthesis fallback failed: %s", g_err)

        if not final_text:
            final_text = "I completed the action above. Let me know how you'd like to build on this next."

        if not streamed_live:
            yield f"data: {json.dumps({'type': 'token', 'delta': final_text})}\n\n"

        tracer.record_generation(provider=last_provider, model=last_model, usage=last_usage)

        asst_msg = ChatMessage(
            id=uuid.uuid4(),
            session_id=session.id,
            user_id=user_id,
            role="assistant",
            content=final_text,
            metadata_json={
                "route": final_state.get("route", "direct"),
                "route_reasoning": final_state.get("route_reasoning", ""),
                "tools_used": executed_tools,
                "cards": emitted_cards,
                "provider": last_provider,
                "model": last_model,
                "usage": last_usage,
                "streamed_live": streamed_live,
                "trace": tracer.summary(),
            },
        )
        db.add(asst_msg)
        session.updated_at = datetime.now(timezone.utc)
        if session.title in ("New Strategy Chat", "Strategy Session") and prompt_for_memory:
            session.title = prompt_for_memory[:42].strip()
        await db.commit()

        if prompt_for_memory:
            await self._dispatch_memory_extraction(user_id, prompt_for_memory, final_text)

        yield f"data: {json.dumps({'type': 'done', 'message_id': str(asst_msg.id)})}\n\n"

    async def run_chat_stream(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        session_id: uuid.UUID | None,
        prompt: str,
        creator_context: dict[str, Any],
        *,
        active_connectors: list[str] | None = None,
        require_approval: bool = False,
    ) -> AsyncGenerator[str, None]:
        """Run a full LangGraph multi-agent turn and stream SSE events."""
        session = None
        if session_id:
            s_res = await db.execute(
                select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == user_id)
            )
            session = s_res.scalar_one_or_none()

        if not session:
            session = ChatSession(
                id=uuid.uuid4(),
                user_id=user_id,
                title=prompt[:42].strip() if len(prompt) > 42 else prompt.strip() or "Strategy Session",
            )
            db.add(session)
            await db.flush()

        yield f"data: {json.dumps({'type': 'session', 'session_id': str(session.id)})}\n\n"

        user_msg = ChatMessage(
            id=uuid.uuid4(),
            session_id=session.id,
            user_id=user_id,
            role="user",
            content=prompt,
        )
        db.add(user_msg)
        await db.flush()

        # Zero-latency greeting fast-path
        if prompt.lower().strip() in CONVERSATIONAL_GREETINGS:
            channel_name = creator_context.get("channel_name")
            dash_trends = creator_context.get("dashboard_trends") or []
            top_topic = dash_trends[0].get("topic") if dash_trends else None
            if channel_name and top_topic:
                greeting = (
                    f"Hey {channel_name}! Good to see you. I have your latest channel context loaded—"
                    f"and I noticed **{top_topic}** is sitting at the top of your opportunity feed right now. "
                    f"Want to break down an angle for that, work on a script, or check your schedule?"
                )
            elif channel_name:
                greeting = (
                    f"Hey {channel_name}! I have your channel profile and recent outliers loaded. "
                    f"What are we building today—brainstorming your next video, tightening a hook, or planning your upload schedule?"
                )
            else:
                greeting = (
                    "Hey! What are we working on today—exploring a video idea, sharpening a title and hook, or mapping out your content schedule?"
                )
            yield f"data: {json.dumps({'type': 'token', 'delta': greeting})}\n\n"
            asst_msg = ChatMessage(
                id=uuid.uuid4(),
                session_id=session.id,
                user_id=user_id,
                role="assistant",
                content=greeting,
                metadata_json={"tools_used": [], "route": "direct"},
            )
            db.add(asst_msg)
            session.updated_at = datetime.now(timezone.utc)
            await db.commit()
            yield f"data: {json.dumps({'type': 'done', 'message_id': str(asst_msg.id)})}\n\n"
            return

        # Semantic memory recall (top-6 relevant facts + pinned avoid/dislike guardrails)
        relevant_memories = await self.semantic_memory.recall_relevant(
            db,
            user_id,
            query=prompt,
            limit=6,
            always_include_constraints=True,
        )
        system_prompt = self._build_system_prompt(creator_context, relevant_memories)

        # Rolling 8-turn conversation history
        hist_res = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session.id, ChatMessage.id != user_msg.id)
            .order_by(ChatMessage.created_at.desc())
            .limit(8)
        )
        recent_history = list(reversed(hist_res.scalars().all()))

        messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
        for m in recent_history:
            hist_content = m.content if len(m.content) <= 2200 else m.content[:2200] + "\n...(trimmed)"
            messages.append({"role": m.role, "content": hist_content})
        messages.append({"role": "user", "content": prompt})

        tracer = AgentTraceSession(
            trace_name="creatoriq_copilot_turn",
            user_id=str(user_id),
            session_id=str(session.id),
        )
        initial_state = {
            "user_id": str(user_id),
            "session_id": str(session.id),
            "prompt": prompt,
            "system_prompt": system_prompt,
            "messages": messages,
            "active_connectors": list(active_connectors or []),
            "creator_context": creator_context,
            "require_approval": require_approval,
        }

        async for frame in self._stream_graph_execution(
            db=db,
            user_id=user_id,
            session=session,
            graph_input=initial_state,
            tracer=tracer,
            prompt_for_memory=prompt,
        ):
            yield frame

    async def resume_approval_stream(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        session_id: uuid.UUID,
        *,
        approved: bool,
        edited_arguments: dict[str, Any] | None = None,
        note: str | None = None,
    ) -> AsyncGenerator[str, None]:
        """Resume a LangGraph HITL checkpoint paused at `interrupt()` and stream the outcome."""
        s_res = await db.execute(
            select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == user_id)
        )
        session = s_res.scalar_one_or_none()
        if not session:
            yield f"data: {json.dumps({'type': 'token', 'delta': 'Session not found.'})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
            return

        pending = await self.runtime.get_pending_interrupt(str(session.id))
        if pending is None:
            yield f"data: {json.dumps({'type': 'token', 'delta': 'No pending workspace action requires approval in this session.'})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
            return

        yield f"data: {json.dumps({'type': 'session', 'session_id': str(session.id)})}\n\n"

        tracer = AgentTraceSession(
            trace_name="creatoriq_copilot_hitl_resume",
            user_id=str(user_id),
            session_id=str(session.id),
        )
        resume_cmd = Command(
            resume={
                "approved": approved,
                "edited_arguments": edited_arguments,
                "note": note,
            }
        )

        async for frame in self._stream_graph_execution(
            db=db,
            user_id=user_id,
            session=session,
            graph_input=resume_cmd,
            tracer=tracer,
            prompt_for_memory="",
        ):
            yield frame
