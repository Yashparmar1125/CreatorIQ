"""Unified Industry-Standard LLM Gateway (LiteLLM-first + RedisKeyPool + True Async Streaming).

Architecture:
  1. Single gateway for Groq, Gemini, and OpenRouter (eliminates duplicate HTTP clients).
  2. Uses `litellm.acompletion` as the primary unified transport when installed, with a clean
     direct async SSE/JSON HTTP fallback adapter so minimal environments remain functional.
  3. Integrates `RedisKeyPool` for atomic multi-key round-robin rotation and TTL cooldown quarantine.
  4. Provides three first-class primitives:
     - `chat(...)`: standard completion with tool-calling + token/latency telemetry.
     - `stream_chat(...)`: TRUE token-by-token async streaming (zero fake sleep chunking).
     - `chat_structured(..., response_model=PydanticModel)`: schema-validated structured output
       with automatic repair retry on malformed JSON.
"""

from __future__ import annotations

import json
import logging
import re
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, AsyncGenerator, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.core.key_pool import RedisKeyPool, gemini_pool, groq_pool, openrouter_pool

logger = logging.getLogger(__name__)

TModel = TypeVar("TModel", bound=BaseModel)

try:
    import litellm  # type: ignore[import-not-found]

    litellm.suppress_debug_info = True
    LITELLM_AVAILABLE = True
except ImportError:  # pragma: no cover - optional in local minimal test envs
    litellm = None
    LITELLM_AVAILABLE = False


@dataclass
class StreamChunk:
    """Normalized incremental chunk emitted by `LLMGateway.stream_chat`."""

    delta: str = ""
    tool_calls: list[dict[str, Any]] | None = None
    done: bool = False
    provider: str = ""
    model: str = ""
    usage: dict[str, Any] = field(default_factory=dict)


def _extract_json_payload(text: str) -> str:
    """Strip markdown code fences and isolate the primary JSON object or array."""
    raw = (text or "").strip()
    if not raw:
        return ""
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", raw)
    if fence:
        return fence.group(1).strip()
    if (raw.startswith("{") and raw.endswith("}")) or (raw.startswith("[") and raw.endswith("]")):
        return raw
    obj_match = re.search(r"\{[\s\S]*\}", raw)
    if obj_match:
        return obj_match.group(0).strip()
    arr_match = re.search(r"\[[\s\S]*\]", raw)
    if arr_match:
        return arr_match.group(0).strip()
    return raw


def _provider_order(prefer_provider: str) -> list[str]:
    pref = (prefer_provider or "groq").lower().strip()
    if pref == "gemini":
        return ["gemini", "groq", "openrouter"]
    if pref == "openrouter":
        return ["openrouter", "groq", "gemini"]
    return ["groq", "gemini", "openrouter"]


class LLMGateway:
    """Unified multi-provider LLM router with LiteLLM transport, Redis key pools, and streaming."""

    GROQ_MODELS = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"]
    GEMINI_MODEL = "gemini-2.5-flash"

    def _pool_for(self, provider: str) -> RedisKeyPool:
        if provider == "groq":
            return groq_pool
        if provider == "gemini":
            return gemini_pool
        return openrouter_pool

    def _models_for(self, provider: str) -> list[str]:
        if provider == "groq":
            return list(self.GROQ_MODELS)
        if provider == "gemini":
            return [self.GEMINI_MODEL]
        candidates: list[str] = []
        for m in [
            settings.llm_model,
            "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
            "openai/gpt-4o-mini",
        ]:
            if m and m != "openrouter/free" and m not in candidates:
                candidates.append(m)
        return candidates or ["openai/gpt-4o-mini"]

    def _litellm_model_id(self, provider: str, model_name: str) -> str:
        if provider == "groq":
            return f"groq/{model_name}"
        if provider == "gemini":
            return f"gemini/{model_name}"
        return f"openrouter/{model_name}"

    async def _handle_provider_error(
        self,
        pool: RedisKeyPool,
        key: str,
        provider: str,
        model_name: str,
        exc: Exception,
    ) -> None:
        logger.warning(
            "LLMGateway[%s/%s] failed (key ...%s): %s",
            provider,
            model_name,
            key[-6:] if len(key) >= 6 else "***",
            exc,
        )
        err_str = str(exc).lower()
        if any(tok in err_str for tok in ("429", "rate limit", "rate_limit", "quota")):
            ttl = 86400 if ("daily" in err_str or "quota" in err_str) else 60
            await pool.mark_exhausted(key, cooldown_seconds=ttl, reason="rate_limit")

    # ─────────────────────────────────────────────────────────────────────────
    # 1. Standard Completion (with tool calling + telemetry)
    # ─────────────────────────────────────────────────────────────────────────
    async def chat(
        self,
        messages: list[dict[str, Any]],
        *,
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.6,
        prefer_provider: str = "groq",
        response_format_json: bool = False,
    ) -> dict[str, Any]:
        """Execute completion across providers with automatic key rotation & failover."""
        errors: list[str] = []
        t_start = time.perf_counter()

        for provider in _provider_order(prefer_provider):
            pool = self._pool_for(provider)
            all_keys = pool.get_all_keys()
            if not all_keys:
                continue

            for model_name in self._models_for(provider):
                for _ in range(len(all_keys)):
                    key = await pool.get_active_key()
                    if not key:
                        break
                    try:
                        res = await self._invoke_completion(
                            provider=provider,
                            model_name=model_name,
                            api_key=key,
                            messages=messages,
                            tools=tools,
                            temperature=temperature,
                            response_format_json=response_format_json,
                        )
                        await pool.record_usage(key)
                        res["provider"] = provider
                        res["model"] = model_name
                        res.setdefault("usage", {})
                        res["usage"]["latency_ms"] = round((time.perf_counter() - t_start) * 1000.0, 2)
                        res["usage"]["transport"] = "litellm" if LITELLM_AVAILABLE else "httpx_direct"
                        return res
                    except Exception as exc:
                        errors.append(f"{provider}/{model_name}: {exc}")
                        await self._handle_provider_error(pool, key, provider, model_name, exc)

        raise RuntimeError(f"All LLM providers failed. Errors: {'; '.join(errors)}")

    # ─────────────────────────────────────────────────────────────────────────
    # 2. True Async Token Streaming
    # ─────────────────────────────────────────────────────────────────────────
    async def stream_chat(
        self,
        messages: list[dict[str, Any]],
        *,
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.6,
        prefer_provider: str = "groq",
    ) -> AsyncGenerator[StreamChunk, None]:
        """
        Yield real incremental token deltas as they arrive from the upstream LLM.
        Fails over automatically ONLY before the first token is emitted.
        """
        errors: list[str] = []
        t_start = time.perf_counter()

        for provider in _provider_order(prefer_provider):
            pool = self._pool_for(provider)
            all_keys = pool.get_all_keys()
            if not all_keys:
                continue

            for model_name in self._models_for(provider):
                for _ in range(len(all_keys)):
                    key = await pool.get_active_key()
                    if not key:
                        break
                    emitted_any = False
                    try:
                        async for chunk in self._invoke_stream(
                            provider=provider,
                            model_name=model_name,
                            api_key=key,
                            messages=messages,
                            tools=tools,
                            temperature=temperature,
                        ):
                            emitted_any = True
                            chunk.provider = provider
                            chunk.model = model_name
                            if chunk.done:
                                chunk.usage["latency_ms"] = round((time.perf_counter() - t_start) * 1000.0, 2)
                                chunk.usage["transport"] = "litellm" if LITELLM_AVAILABLE else "httpx_direct"
                            yield chunk

                        await pool.record_usage(key)
                        return
                    except Exception as exc:
                        errors.append(f"{provider}/{model_name} stream: {exc}")
                        await self._handle_provider_error(pool, key, provider, model_name, exc)
                        if emitted_any:
                            # Cannot cleanly switch providers mid-sentence; terminate gracefully
                            yield StreamChunk(
                                done=True,
                                provider=provider,
                                model=model_name,
                                usage={"latency_ms": round((time.perf_counter() - t_start) * 1000.0, 2), "partial": True},
                            )
                            return

        raise RuntimeError(f"All streaming LLM providers failed. Errors: {'; '.join(errors)}")

    # ─────────────────────────────────────────────────────────────────────────
    # 3. Pydantic-Validated Structured Outputs
    # ─────────────────────────────────────────────────────────────────────────
    async def chat_structured(
        self,
        messages: list[dict[str, Any]],
        response_model: type[TModel],
        *,
        temperature: float = 0.2,
        prefer_provider: str = "groq",
        max_retries: int = 1,
    ) -> TModel:
        """
        Request JSON matching `response_model`'s JSON Schema, validate strictly via Pydantic,
        and perform one targeted repair attempt if validation fails.
        """
        schema_json = json.dumps(response_model.model_json_schema(), ensure_ascii=False)
        schema_directive = (
            "Respond ONLY with valid JSON conforming strictly to this JSON Schema. "
            "Do not include markdown code fences or prose outside the JSON:\n"
            f"{schema_json}"
        )

        augmented = list(messages)
        if augmented and augmented[0].get("role") == "system":
            augmented[0] = {
                **augmented[0],
                "content": f"{augmented[0].get('content', '')}\n\n{schema_directive}",
            }
        else:
            augmented.insert(0, {"role": "system", "content": schema_directive})

        last_err: Exception | None = None
        for attempt in range(max_retries + 1):
            resp = await self.chat(
                augmented,
                temperature=temperature,
                prefer_provider=prefer_provider,
                response_format_json=True,
            )
            raw = _extract_json_payload(resp.get("content") or "")
            try:
                return response_model.model_validate_json(raw)
            except (ValidationError, ValueError) as exc:
                last_err = exc
                logger.warning(
                    "LLMGateway structured validation failed for %s (attempt %d): %s",
                    response_model.__name__,
                    attempt + 1,
                    exc,
                )
                augmented = augmented + [
                    {"role": "assistant", "content": raw or "(empty)"},
                    {
                        "role": "user",
                        "content": (
                            f"Your previous output failed JSON schema validation with error:\n{exc}\n"
                            "Return ONLY corrected valid JSON matching the exact schema."
                        ),
                    },
                ]

        raise ValueError(f"Failed to produce valid {response_model.__name__}: {last_err}")

    # ─────────────────────────────────────────────────────────────────────────
    # Transport Implementations (LiteLLM primary + Direct HTTP fallback)
    # ─────────────────────────────────────────────────────────────────────────
    async def _invoke_completion(
        self,
        *,
        provider: str,
        model_name: str,
        api_key: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None,
        temperature: float,
        response_format_json: bool,
    ) -> dict[str, Any]:
        if LITELLM_AVAILABLE and litellm is not None:
            kwargs: dict[str, Any] = {
                "model": self._litellm_model_id(provider, model_name),
                "messages": messages,
                "api_key": api_key,
                "temperature": temperature,
                "timeout": 45.0,
            }
            if tools:
                kwargs["tools"] = tools
                kwargs["tool_choice"] = "auto"
            if response_format_json and not tools:
                kwargs["response_format"] = {"type": "json_object"}
            if provider == "openrouter":
                kwargs["extra_headers"] = {
                    "HTTP-Referer": settings.openrouter_http_referer or "https://creatoriq.yashparmar.in",
                    "X-Title": settings.openrouter_app_title or "CreatorIQ",
                }

            resp = await litellm.acompletion(**kwargs)
            choice = resp.choices[0]
            msg = choice.message
            raw_tool_calls = getattr(msg, "tool_calls", None)
            tool_calls = None
            if raw_tool_calls:
                tool_calls = [
                    tc.model_dump() if hasattr(tc, "model_dump") else dict(tc)
                    for tc in raw_tool_calls
                ]
            usage_obj = getattr(resp, "usage", None)
            usage = {
                "prompt_tokens": int(getattr(usage_obj, "prompt_tokens", 0) or 0),
                "completion_tokens": int(getattr(usage_obj, "completion_tokens", 0) or 0),
                "total_tokens": int(getattr(usage_obj, "total_tokens", 0) or 0),
            }
            return {
                "role": "assistant",
                "content": getattr(msg, "content", None) or "",
                "tool_calls": tool_calls,
                "usage": usage,
            }

        # Direct HTTP fallback when LiteLLM isn't installed in a minimal local environment
        if provider == "groq":
            return await self._call_openai_compat(
                url="https://api.groq.com/openai/v1/chat/completions",
                api_key=api_key,
                model=model_name,
                messages=messages,
                tools=tools,
                temperature=temperature,
                response_format_json=response_format_json,
                extra_headers={"User-Agent": "CreatorIQ/2.0"},
            )
        if provider == "gemini":
            return await self._call_gemini_direct(
                api_key=api_key,
                model=model_name,
                messages=messages,
                tools=tools,
                temperature=temperature,
                response_format_json=response_format_json,
            )
        return await self._call_openai_compat(
            url=f"{settings.openrouter_base_url.rstrip('/')}/chat/completions",
            api_key=api_key,
            model=model_name,
            messages=messages,
            tools=tools,
            temperature=temperature,
            response_format_json=response_format_json,
            extra_headers={
                "HTTP-Referer": settings.openrouter_http_referer or "https://creatoriq.yashparmar.in",
                "X-Title": settings.openrouter_app_title or "CreatorIQ",
            },
        )

    async def _invoke_stream(
        self,
        *,
        provider: str,
        model_name: str,
        api_key: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None,
        temperature: float,
    ) -> AsyncGenerator[StreamChunk, None]:
        if LITELLM_AVAILABLE and litellm is not None:
            kwargs: dict[str, Any] = {
                "model": self._litellm_model_id(provider, model_name),
                "messages": messages,
                "api_key": api_key,
                "temperature": temperature,
                "stream": True,
                "timeout": 60.0,
            }
            if tools:
                kwargs["tools"] = tools
                kwargs["tool_choice"] = "auto"
            if provider == "openrouter":
                kwargs["extra_headers"] = {
                    "HTTP-Referer": settings.openrouter_http_referer or "https://creatoriq.yashparmar.in",
                    "X-Title": settings.openrouter_app_title or "CreatorIQ",
                }

            stream = await litellm.acompletion(**kwargs)
            usage: dict[str, Any] = {}
            async for part in stream:
                choices = getattr(part, "choices", None) or []
                if choices:
                    delta_obj = getattr(choices[0], "delta", None)
                    text_delta = getattr(delta_obj, "content", None) if delta_obj else None
                    if text_delta:
                        yield StreamChunk(delta=text_delta)
                part_usage = getattr(part, "usage", None)
                if part_usage:
                    usage = {
                        "prompt_tokens": int(getattr(part_usage, "prompt_tokens", 0) or 0),
                        "completion_tokens": int(getattr(part_usage, "completion_tokens", 0) or 0),
                        "total_tokens": int(getattr(part_usage, "total_tokens", 0) or 0),
                    }
            yield StreamChunk(done=True, usage=usage)
            return

        # Direct SSE streaming for OpenAI-compatible providers (Groq, OpenRouter)
        if provider in ("groq", "openrouter"):
            url = (
                "https://api.groq.com/openai/v1/chat/completions"
                if provider == "groq"
                else f"{settings.openrouter_base_url.rstrip('/')}/chat/completions"
            )
            headers = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Accept": "text/event-stream",
            }
            if provider == "openrouter":
                headers["HTTP-Referer"] = settings.openrouter_http_referer or "https://creatoriq.yashparmar.in"
                headers["X-Title"] = settings.openrouter_app_title or "CreatorIQ"

            body: dict[str, Any] = {
                "model": model_name,
                "messages": messages,
                "temperature": temperature,
                "stream": True,
            }
            if tools:
                body["tools"] = tools
                body["tool_choice"] = "auto"

            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream("POST", url, headers=headers, json=body) as resp:
                    if resp.status_code != 200:
                        err_body = (await resp.aread()).decode("utf-8", errors="ignore")[:300]
                        raise RuntimeError(f"HTTP {resp.status_code}: {err_body}")
                    async for line in resp.aiter_lines():
                        stripped = line.strip()
                        if not stripped.startswith("data:"):
                            continue
                        payload_str = stripped.removeprefix("data:").strip()
                        if payload_str == "[DONE]":
                            break
                        try:
                            chunk_json = json.loads(payload_str)
                            delta = ((chunk_json.get("choices") or [{}])[0].get("delta") or {}).get("content")
                            if delta:
                                yield StreamChunk(delta=delta)
                        except Exception:
                            continue
            yield StreamChunk(done=True)
            return

        # Direct Gemini SSE stream fallback
        res = await self._call_gemini_direct(
            api_key=api_key,
            model=model_name,
            messages=messages,
            tools=tools,
            temperature=temperature,
            response_format_json=False,
        )
        content = res.get("content") or ""
        if content:
            yield StreamChunk(delta=content)
        yield StreamChunk(done=True, usage=res.get("usage") or {})

    async def _call_openai_compat(
        self,
        *,
        url: str,
        api_key: str,
        model: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None,
        temperature: float,
        response_format_json: bool,
        extra_headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            **(extra_headers or {}),
        }
        body: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
        }
        if tools:
            body["tools"] = tools
            body["tool_choice"] = "auto"
        elif response_format_json:
            body["response_format"] = {"type": "json_object"}

        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(url, headers=headers, json=body)
            if resp.status_code != 200:
                raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:300]}")
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                raise RuntimeError(f"No choices returned from {model}")
            msg = choices[0].get("message", {})
            content = (msg.get("content") or "").strip()
            if not content and msg.get("reasoning") and not msg.get("tool_calls"):
                content = str(msg.get("reasoning")).strip()
            return {
                "role": "assistant",
                "content": content,
                "tool_calls": msg.get("tool_calls"),
                "usage": data.get("usage") or {},
            }

    async def _call_gemini_direct(
        self,
        *,
        api_key: str,
        model: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None,
        temperature: float,
        response_format_json: bool,
    ) -> dict[str, Any]:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json", "User-Agent": "CreatorIQ/2.0"}

        contents = []
        system_instruction = None
        for m in messages:
            role = m.get("role")
            content = m.get("content") or ""
            if role == "system":
                system_instruction = {"parts": [{"text": content}]}
            elif role == "user":
                contents.append({"role": "user", "parts": [{"text": content}]})
            elif role == "assistant":
                if content:
                    contents.append({"role": "model", "parts": [{"text": content}]})
            elif role == "tool":
                contents.append(
                    {
                        "role": "user",
                        "parts": [{"text": f"Tool response for {m.get('name')}:\n{content}"}],
                    }
                )

        gen_cfg: dict[str, Any] = {"temperature": temperature}
        if response_format_json and not tools:
            gen_cfg["responseMimeType"] = "application/json"

        body: dict[str, Any] = {"contents": contents, "generationConfig": gen_cfg}
        if system_instruction:
            body["systemInstruction"] = system_instruction
        if tools:
            fn_decls = [
                {
                    "name": t["function"]["name"],
                    "description": t["function"].get("description", ""),
                    "parameters": t["function"].get("parameters", {"type": "object", "properties": {}}),
                }
                for t in tools
                if t.get("function", {}).get("name")
            ]
            if fn_decls:
                body["tools"] = [{"functionDeclarations": fn_decls}]

        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(url, headers=headers, json=body)
            if resp.status_code != 200:
                raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:300]}")
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise RuntimeError(f"No candidates in Gemini response: {data}")
            parts = candidates[0].get("content", {}).get("parts", [])
            text_content = "".join(p.get("text", "") for p in parts if "text" in p)
            gemini_tool_calls = [
                {
                    "id": f"call_{uuid.uuid4().hex[:12]}",
                    "type": "function",
                    "function": {
                        "name": p["functionCall"].get("name"),
                        "arguments": json.dumps(p["functionCall"].get("args") or {}),
                    },
                }
                for p in parts
                if "functionCall" in p
            ]
            usage_meta = data.get("usageMetadata") or {}
            return {
                "role": "assistant",
                "content": text_content,
                "tool_calls": gemini_tool_calls or None,
                "usage": {
                    "prompt_tokens": int(usage_meta.get("promptTokenCount") or 0),
                    "completion_tokens": int(usage_meta.get("candidatesTokenCount") or 0),
                    "total_tokens": int(usage_meta.get("totalTokenCount") or 0),
                },
            }


# Backward-compatible aliases so existing imports continue working seamlessly
LLMRouter = LLMGateway
llm_gateway = LLMGateway()
llm_router = llm_gateway
