"""Request correlation and OpenTelemetry observability middleware for the Trend service."""

from __future__ import annotations

import logging
import time
import uuid
from contextvars import ContextVar

from fastapi import FastAPI, Request
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)

_request_id_ctx: ContextVar[str] = ContextVar("trend_request_id", default="unassigned")

try:
    from opentelemetry import trace as otel_trace

    _OTEL_AVAILABLE = True
except ImportError:  # pragma: no cover - optional dependency
    otel_trace = None  # type: ignore[assignment]
    _OTEL_AVAILABLE = False


def get_request_id() -> str:
    """Return the active X-Request-Id correlation ID for the current async context."""
    return _request_id_ctx.get()


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Propagates X-Request-Id, records latency, and annotates OpenTelemetry spans."""

    def __init__(self, app, *, service_name: str) -> None:
        super().__init__(app)
        self.service_name = service_name

    async def dispatch(self, request: Request, call_next):
        incoming_id = request.headers.get("x-request-id") or request.headers.get("X-Request-Id")
        request_id = (incoming_id or str(uuid.uuid4())).strip()
        token = _request_id_ctx.set(request_id)
        t0 = time.perf_counter()

        if _OTEL_AVAILABLE and otel_trace is not None:
            span = otel_trace.get_current_span()
            if span is not None and span.is_recording():
                span.set_attribute("request.id", request_id)
                span.set_attribute("service.name", self.service_name)
                span.set_attribute("http.route", request.url.path)

        try:
            response = await call_next(request)
        finally:
            duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            _request_id_ctx.reset(token)

        response.headers["X-Request-Id"] = request_id
        response.headers["X-Process-Time-Ms"] = f"{duration_ms:.2f}"
        logger.info(
            "[%s] %s %s -> %s (%.2fms) req_id=%s",
            self.service_name,
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
            request_id,
        )
        return response


def install_observability(app: FastAPI, *, service_name: str) -> None:
    """Attach request correlation middleware to a FastAPI app."""
    app.add_middleware(RequestContextMiddleware, service_name=service_name)
