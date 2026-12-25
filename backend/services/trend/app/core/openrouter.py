"""Backward-compatible wrapper routing legacy OpenRouter calls through the unified LLMGateway."""

from __future__ import annotations

from typing import Any

from app.core.llm_router import llm_gateway


async def chat_completion(
    messages: list[dict[str, Any]],
    *,
    temperature: float = 0.6,
    response_format_json: bool = False,
    tools: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Delegate directly to the unified LLMGateway (LiteLLM-first + multi-key Redis failover)."""
    return await llm_gateway.chat(
        messages,
        tools=tools,
        temperature=temperature,
        prefer_provider="openrouter",
        response_format_json=response_format_json,
    )
