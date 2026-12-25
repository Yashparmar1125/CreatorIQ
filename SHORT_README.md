# CreatorIQ — Agentic AI Growth Studio, Honest Forecasting & Closed-Loop YouTube Intelligence

CreatorIQ is an autonomous AI growth studio for YouTube & Shorts creators combining **multilingual Hybrid Dense + BM25 RRF trend discovery**, **honest Holt Damped Conformal forecasting + offline leakage-free LightGBM**, a **LangGraph Multi-Agent Copilot with Human-in-the-Loop (`interrupt()`) & MCP v2 connectors**, **Competitor Breakout Radar**, and a **Closed-Loop Creator Studio** (Execution Pipeline, Packaging Lab, First-30s Hook Analyzer, and Proactive Weekly Briefs).

> See [`README.md`](./README.md) for the complete system diagram, port registry, and test commands.

---

## 🏗️ System Flow

```mermaid
graph TD
    User([Creator — Light-Theme React SPA]) -->|REST + SSE| GW[API Gateway :8000\nRS256 JWT + X-Request-Id]
    GW --> Trend[Trend, Agent & Studio API :8003]
    GW --> ML[Honest ML Service :8007\nHolt Conformal + Offline LightGBM]
    GW --> Auth[Auth & OAuth Vault :8001]
    GW --> Channel[Channel DNA :8002]

    subgraph AgenticCore["LangGraph Multi-Agent Runtime + MCP v2"]
        Trend --> Sup[Supervisor Router]
        Sup --> Spec[Research / Analyst / Producer / Operator]
        Spec --> HITL[LangGraph interrupt HITL Gate]
        HITL --> MCP[MCP v2 Connectors + 17 Pydantic Tools]
        Spec --> LLM[LiteLLM True Streaming Gateway\nGroq → Gemini 2.5 → OpenRouter]
        Trend --> Mem[Hybrid Semantic Memory + OTel / Langfuse]
    end

    Worker[ARQ Worker: ciq-trend-worker] -->|6h Crons + Daily ML Train + Weekly Briefs| Trend
    Worker --> ML
```

---

## ✨ Key Capabilities

1. **LangGraph Multi-Agent Copilot & HITL Safety**: Supervisor routes to 4 scoped specialists; external writes (`schedule_content_milestone`, `export_script_to_vault`) pause via native LangGraph `interrupt()` for inline user confirmation (`POST /v1/strategy/chat/approve`), with true token-by-token LiteLLM streaming and official MCP v2 connectors.
2. **Honest ML Forecasting (`:8007`)**: Zero per-request `.fit()`, zero synthetic history fabrication (`<7` obs returns `insufficient_history`), Holt Damped Trend + Split Conformal Prediction intervals, offline leakage-free LightGBM `ModelRegistry` (`POST /internal/ml/train`), and feature-based Packaging Scoring.
3. **Multilingual Hybrid Search & Competitor Radar**: `intfloat/multilingual-e5-small` (or `BAAI/bge-m3`) + Okapi BM25 RRF, Creator-DNA centroid personalization from actual channel outliers, and 2-unit/channel Competitor Breakout Radar (`>= 2.5x` trimmed-median alerts).
4. **Closed-Loop Creator Studio (`/app/planner` & `/v1/studio/*`)**: Enforced content execution state machine (`idea → post_mortem`) with CTR × Retention attribution diagnosis, Multimodal Packaging Lab, First-30s Transcript Hook Analyzer, and Monday Proactive Weekly Briefs pushed by `ciq-trend-worker`.

---

## ⚡ Quick Start

```bash
# 1. Start Backend Microservices + Dedicated ARQ Worker
cd backend
docker compose up -d --build

# 2. Start Frontend Dev Server (:5173)
cd frontend
npm install && npm run dev
```
