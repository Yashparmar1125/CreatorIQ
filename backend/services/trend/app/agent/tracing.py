"""Agentic AI Observability & Tracing Layer (Langfuse + OpenTelemetry).

Provides structured trace waterfalls for every Copilot turn:
  Trace (session_id, user_id, request_id)
   ├── Span: supervisor_route (selected specialist + reasoning)
   ├── Span: specialist_node (tool calls, args, durations, success)
   └── Generation: synthesizer_stream (provider, model, tokens, latency_ms)

Automatically activates Langfuse when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are
configured, and always emits lightweight OpenTelemetry attributes + structured logs without
ever blocking or crashing agent execution.
"""

from __future__ import annotations

import logging
import os
import time
from dataclasses import dataclass, field
from typing import Any

from app.core.observability import get_request_id

logger = logging.getLogger(__name__)

try:
    from opentelemetry import trace as otel_trace

    _OTEL_AVAILABLE = True
except ImportError:  # pragma: no cover
    otel_trace = None  # type: ignore[assignment]
    _OTEL_AVAILABLE = False

try:
    from langfuse import Langfuse  # type: ignore[import-not-found]

    _LANGFUSE_AVAILABLE = True
except ImportError:  # pragma: no cover
    Langfuse = None  # type: ignore[assignment]
    _LANGFUSE_AVAILABLE = False

_langfuse_client: Any = None
_langfuse_checked = False


def _get_langfuse_client() -> Any | None:
    global _langfuse_client, _langfuse_checked
    if _langfuse_checked:
        return _langfuse_client
    _langfuse_checked = True
    pub = os.environ.get("LANGFUSE_PUBLIC_KEY", "").strip()
    sec = os.environ.get("LANGFUSE_SECRET_KEY", "").strip()
    host = os.environ.get("LANGFUSE_HOST", "https://cloud.langfuse.com").strip()
    if _LANGFUSE_AVAILABLE and Langfuse is not None and pub and sec:
        try:
            _langfuse_client = Langfuse(public_key=pub, secret_key=sec, host=host)
            logger.info("AgentTracer: Langfuse observability active (%s).", host)
        except Exception as exc:
            logger.warning("AgentTracer: Failed to initialize Langfuse client: %s", exc)
    return _langfuse_client


@dataclass
class AgentTraceSession:
    """Per-turn observability collector emitting to Langfuse, OTel, and structured metadata."""

    trace_name: str
    user_id: str
    session_id: str
    request_id: str = field(default_factory=get_request_id)
    started_at: float = field(default_factory=time.perf_counter)
    events: list[dict[str, Any]] = field(default_factory=list)
    _lf_trace: Any = None

    def __post_init__(self) -> None:
        lf = _get_langfuse_client()
        if lf is not None:
            try:
                self._lf_trace = lf.trace(
                    name=self.trace_name,
                    user_id=self.user_id,
                    session_id=self.session_id,
                    metadata={"request_id": self.request_id},
                )
            except Exception:
                self._lf_trace = None

    def record_route(self, route: str, reasoning: str, needs_tools: bool) -> None:
        ev = {"kind": "route", "route": route, "reasoning": reasoning, "needs_tools": needs_tools}
        self.events.append(ev)
        if _OTEL_AVAILABLE and otel_trace is not None:
            span = otel_trace.get_current_span()
            if span is not None and span.is_recording():
                span.set_attribute("agent.route", route)
                span.set_attribute("agent.needs_tools", needs_tools)
        if self._lf_trace is not None:
            try:
                self._lf_trace.span(name="supervisor_route", output=ev)
            except Exception:
                pass

    def record_tool(
        self,
        *,
        tool_name: str,
        duration_ms: int,
        success: bool,
        specialist: str,
    ) -> None:
        ev = {
            "kind": "tool",
            "tool": tool_name,
            "specialist": specialist,
            "duration_ms": duration_ms,
            "success": success,
        }
        self.events.append(ev)
        if self._lf_trace is not None:
            try:
                self._lf_trace.span(name=f"tool:{tool_name}", metadata=ev)
            except Exception:
                pass

    def record_generation(
        self,
        *,
        provider: str,
        model: str,
        usage: dict[str, Any] | None = None,
    ) -> None:
        ev = {"kind": "generation", "provider": provider, "model": model, "usage": usage or {}}
        self.events.append(ev)
        if self._lf_trace is not None:
            try:
                self._lf_trace.generation(
                    name="copilot_synthesis",
                    model=f"{provider}/{model}",
                    usage=usage or None,
                )
            except Exception:
                pass

    def summary(self) -> dict[str, Any]:
        total_ms = round((time.perf_counter() - self.started_at) * 1000.0, 2)
        return {
            "request_id": self.request_id,
            "total_duration_ms": total_ms,
            "events_count": len(self.events),
            "langfuse_enabled": self._lf_trace is not None,
        }
