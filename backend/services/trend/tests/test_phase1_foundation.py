"""Phase 1 Trend Foundation Verification Suite:
- Unified LLMGateway true streaming, failover, and Pydantic structured output repair
- LLMConceptExtractor Pydantic validation
- ARQ Redis URL parsing & worker job registration
- Non-blocking async vector generation via asyncio.to_thread
- X-Request-Id correlation middleware
"""

from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.core.llm_router import LLMGateway, StreamChunk
from app.core.observability import get_request_id, install_observability
from app.services.discovery.llm_concept_extractor import LLMConceptExtractor
from app.services.vector_service import async_generate_semantic_vector
from app.worker import WorkerSettings, parse_redis_settings


class _SampleBrief(BaseModel):
    headline: str = Field(..., min_length=3)
    score: int = Field(..., ge=1, le=100)


class _DummyPool:
    def __init__(self, keys: list[str]) -> None:
        self._keys = list(keys)
        self.exhausted: list[str] = []
        self.used: list[str] = []

    def get_all_keys(self) -> list[str]:
        return list(self._keys)

    async def get_active_key(self) -> str | None:
        for k in self._keys:
            if k not in self.exhausted:
                return k
        return None

    async def mark_exhausted(self, key: str, cooldown_seconds: int = 60, reason: str = "") -> None:
        self.exhausted.append(key)

    async def record_usage(self, key: str, cost: int = 1) -> None:
        self.used.append(key)


@pytest.mark.asyncio
async def test_llm_gateway_structured_output_with_repair_retry(monkeypatch):
    gateway = LLMGateway()
    calls = {"count": 0}

    async def fake_chat(messages, **kwargs):
        calls["count"] += 1
        if calls["count"] == 1:
            # First response is malformed JSON; gateway should auto-repair on retry
            return {"role": "assistant", "content": "not-json-at-all", "provider": "groq", "model": "test"}
        return {
            "role": "assistant",
            "content": '```json\n{"headline": "Breakout Opportunity", "score": 88}\n```',
            "provider": "groq",
            "model": "test",
        }

    monkeypatch.setattr(gateway, "chat", fake_chat)
    parsed = await gateway.chat_structured(
        [{"role": "user", "content": "Return brief"}],
        response_model=_SampleBrief,
        max_retries=1,
    )
    assert calls["count"] == 2
    assert parsed.headline == "Breakout Opportunity"
    assert parsed.score == 88


@pytest.mark.asyncio
async def test_llm_gateway_true_streaming_and_failover(monkeypatch):
    gateway = LLMGateway()
    groq_dummy = _DummyPool(["gsk_bad_key"])
    gemini_dummy = _DummyPool(["gem_good_key"])
    or_dummy = _DummyPool([])

    monkeypatch.setattr(
        gateway,
        "_pool_for",
        lambda p: {"groq": groq_dummy, "gemini": gemini_dummy, "openrouter": or_dummy}[p],
    )
    monkeypatch.setattr(gateway, "_models_for", lambda p: ["m1"])

    async def fake_invoke_stream(*, provider, model_name, api_key, messages, tools, temperature):
        if provider == "groq":
            raise RuntimeError("HTTP 429: rate limit exceeded")
        yield StreamChunk(delta="Hello ")
        yield StreamChunk(delta="Creator!")
        yield StreamChunk(done=True, usage={"total_tokens": 12})

    monkeypatch.setattr(gateway, "_invoke_stream", fake_invoke_stream)

    deltas = []
    final_provider = None
    async for chunk in gateway.stream_chat([{"role": "user", "content": "hi"}], prefer_provider="groq"):
        if chunk.delta:
            deltas.append(chunk.delta)
        if chunk.done:
            final_provider = chunk.provider

    assert "".join(deltas) == "Hello Creator!"
    assert final_provider == "gemini"
    assert "gsk_bad_key" in groq_dummy.exhausted
    assert "gem_good_key" in gemini_dummy.used


@pytest.mark.asyncio
async def test_concept_extractor_uses_structured_pydantic_output(monkeypatch):
    gateway = LLMGateway()

    async def fake_chat(messages, **kwargs):
        return {
            "role": "assistant",
            "content": (
                '{"concepts": [{"proposed_name": "Local AI Coding Agents", "category": "Tech", '
                '"description": "Creators testing local coding agents on consumer laptops.", '
                '"include_terms": ["local coding agent", "ollama coding"], '
                '"exclude_terms": ["crypto"], "confidence_score": 0.86}]}'
            ),
            "provider": "groq",
            "model": "test",
        }

    monkeypatch.setattr(gateway, "chat", fake_chat)
    extractor = LLMConceptExtractor(gateway=gateway)
    results = await extractor.extract_concepts_from_signals(
        category="Tech",
        signals=[{"title": "Running Local AI Coding Agents on Mac Mini M4"}],
    )
    assert len(results) == 1
    assert results[0]["proposed_name"] == "Local AI Coding Agents"
    assert results[0]["confidence_score"] == 0.86


@pytest.mark.asyncio
async def test_async_vector_generation_returns_384_dims():
    vec = await async_generate_semantic_vector("YouTube retention hook strategy", ["Tech"])
    assert len(vec) == 384
    assert any(v != 0.0 for v in vec)


def test_arq_worker_settings_and_redis_parser():
    parsed = parse_redis_settings("redis://:secretpass@redis-host:6380/2")
    assert parsed["host"] == "redis-host"
    assert parsed["port"] == 6380
    assert parsed["database"] == 2
    assert parsed["password"] == "secretpass"
    assert parsed["ssl"] is False

    fn_names = {fn.__name__ for fn in WorkerSettings.functions}
    assert {
        "run_concept_collection_job",
        "run_discovery_cycle_job",
        "extract_creator_memories_job",
        "trigger_ml_retrain_job",
    }.issubset(fn_names)


def test_trend_observability_middleware_propagates_request_id():
    test_app = FastAPI()
    install_observability(test_app, service_name="trend-test")

    @test_app.get("/ping")
    async def ping():
        return {"request_id": get_request_id()}

    client = TestClient(test_app)
    r = client.get("/ping", headers={"X-Request-Id": "trend-trace-999"})
    assert r.status_code == 200
    assert r.headers["X-Request-Id"] == "trend-trace-999"
    assert r.json()["request_id"] == "trend-trace-999"
