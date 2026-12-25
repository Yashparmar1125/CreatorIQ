# CreatorIQ — Agentic AI Growth Studio, Honest Forecasting & Closed-Loop YouTube Intelligence

CreatorIQ is a production-grade, containerized microservice SaaS platform built for YouTube & Shorts creators. It unifies **live multilingual signal discovery** (YouTube Data API v3, YouTube Analytics API v2, SerpApi Google Trends, Tavily Web Search), **multilingual Dense + BM25 Reciprocal Rank Fusion (RRF)** retrieval (`intfloat/multilingual-e5-small` / `BAAI/bge-m3` + Qdrant), **honest time-series forecasting & offline-trained ML** (Holt Damped Local Linear Trend + Split Conformal Prediction + leakage-free offline LightGBM `ModelRegistry`), a **LangGraph Multi-Agent Copilot with Human-in-the-Loop (`interrupt()`) & MCP v2 workspace connectors**, **Competitor Breakout Radar**, and a **Closed-Loop Creator Studio** (Execution State Machine, Transcript Hook Analyzer, Multimodal Packaging Lab, and Proactive Weekly Briefs).

---

## 🏗️ High-Level System Architecture

CreatorIQ runs as containerized FastAPI microservices + a dedicated Redis-backed **ARQ** async worker over an internal bridge network (`creatoriq-net`).

```mermaid
flowchart TB
    subgraph Client["Light-Theme Frontend SPA (React 19 + TypeScript + Vite + Tailwind CSS 4)"]
        UI_Dash["Dashboard & Proactive Weekly Briefs Inbox"]
        UI_Trends["Trends Radar, Forecast Evidence & Competitor Breakout Radar"]
        UI_Copilot["LangGraph Copilot Studio (True SSE Streaming + HITL Approval Cards)"]
        UI_Planner["Studio Planner (Execution State Machine, Packaging Lab & Hook Analyzer)"]
        UI_Settings["Settings, OAuth Telemetry & Semantic Memory"]
    end

    subgraph Edge["API Gateway (:8000)"]
        GW["FastAPI Reverse Proxy\nRS256 JWT Verification · X-Request-Id & OpenTelemetry Correlation\nSSE Pass-Through · /v1/{auth,channels,trends,strategy,competitors,studio,ml}"]
    end

    subgraph CoreServices["Core Backend Microservices (Docker Network: creatoriq-net)"]
        Auth["Auth & Connectors Service (:8001)\n• Google / YouTube / Notion OAuth 2.0\n• Fernet AES-128-CBC + HMAC Token Vault\n• 3-Unit YouTube Deep Sync & Analytics API v2\n• Google Docs, Calendar & Notion API Clients"]
        Channel["Channel Service (:8002)\n• Creator Profile, Maturity & 19-Niche Taxonomy\n• Channel Baselines, Demographics & Outliers"]
        Trend["Trend, Agent & Studio API (:8003)\n• LangGraph Multi-Agent Runtime (Supervisor + 4 Specialists + HITL)\n• Official MCP v2 Server (17 Pydantic-Typed Tools)\n• Unified LiteLLM Streaming Gateway + RedisKeyPool\n• Hybrid Semantic Memory + Langfuse/OTel Tracing\n• Multilingual Hybrid RRF + Creator-DNA Personalization\n• Competitor Breakout Radar & Closed-Loop Studio API"]
        Worker["Dedicated ARQ Worker (ciq-trend-worker)\n• Scheduled 6h Concept Collection & Discovery\n• Scheduled 6h Competitor Radar Sync (2 units/channel)\n• Daily 03:00 UTC Offline ML Retraining Trigger\n• Monday Weekly Opportunity Briefs & Durable Memory Jobs"]
        ML["Honest ML Forecasting Service (:8007)\n• Holt Damped Trend + Split Conformal Prediction Intervals\n• Honest Cold-Start (<7 obs refuses fabricated history)\n• Offline Leakage-Free 85-Feature LightGBM + ModelRegistry\n• Feature-Based Packaging Scorer (Zero Hash Placeholders)"]
    end

    subgraph DataAndExternal["Persistence & External Intelligence Layer"]
        PG[("PostgreSQL 16 (:5432)\nCore, Competitor & Studio Tables")]
        Redis[("Redis 7 (:6379)\nKey Pools, Cooldowns & ARQ Queue")]
        Qdrant[("Qdrant Vector DB\nMultilingual Trends & Creator Memories")]
        ExtAPIs["External APIs (Pooled)\n• YouTube Data v3 & Analytics v2\n• SerpApi Google Trends & Tavily Web\n• Groq / Gemini 2.5 / OpenRouter (via LiteLLM)"]
    end

    Client <-->|"HTTPS / REST + SSE"| GW
    GW --> Auth
    GW --> Channel
    GW --> Trend
    GW --> ML

    Trend <-->|"Internal RPC (X-Internal-Service-Token + X-Request-Id)"| Auth
    Trend <-->|"Internal RPC"| Channel
    Trend <-->|"POST /internal/ml/trend-forecast"| ML
    Worker <-->|"POST /internal/ml/train"| ML

    Auth & Channel & Trend & Worker & ML <--> PG
    Auth & Trend & Worker <--> Redis
    Trend & Worker <--> Qdrant
    Trend & Worker & Auth <--> ExtAPIs
```

---

## 🧠 Core Engineering Pillars

### 1. LangGraph Multi-Agent Copilot, HITL Checkpoints & Official MCP v2 Connectors
- **Stateful Multi-Agent Graph (`graph_runtime.py`)**: Replaces single-loop prompts with a compiled **LangGraph `StateGraph`** (`Supervisor → Signal Researcher / Channel Analyst / Executive Producer / Workspace Operator`) keyed by `thread_id = session_id`.
- **Native Human-in-the-Loop (`interrupt()` + `Command(resume=...)`)**: When **Confirm writes** is enabled, side-effecting workspace mutations (`schedule_content_milestone`, `export_script_to_vault`) suspend durably in the checkpointer, stream an `approval_required` card to the UI, and let the creator edit, approve (`POST /v1/strategy/chat/approve`), or cancel before any external write runs.
- **17 Pydantic v2 Typed Tools & Official MCP v2 Server (`schemas.py`, `mcp_server.py`)**: Every tool schema is generated from Pydantic v2 models (validating LLM arguments before execution) and workspace connectors are exposed on an official **MCP Python SDK v2 `MCPServer`**.
- **Unified LiteLLM Streaming Gateway (`llm_router.py`)**: Routes **Groq → Gemini 2.5 Flash → OpenRouter** through LiteLLM with **true token-by-token async streaming** (`stream_chat`), Pydantic-validated structured outputs with automatic repair retry (`chat_structured`), and atomic `RedisKeyPool` key rotation + `429` TTL quarantine.
- **Hybrid Semantic Memory & Observability (`semantic_memory.py`, `tracing.py`)**: Consolidates semantically duplicate memories (`cosine >= 0.86`), recalls only prompt-relevant facts (while always pinning `avoid`/`dislike` guardrails), and traces routes/tools/generations via **OpenTelemetry** + optional **Langfuse**.

### 2. Honest Probabilistic ML Forecasting & Offline `ModelRegistry` (`:8007`)
- **Zero Per-Request Training & Zero Target Leakage**: `ForecastEngine` never calls `.fit()` on an API request. Offline training (`POST /internal/ml/train` via `model_trainer.py`) trains on real longitudinal `concept_daily_signals` using **strictly forward future targets** ($[t+1 \dots t+7]$) and chronological `TimeSeriesSplit` walk-forward CV, persisting versioned artifacts to `ModelRegistry` (`joblib` + `manifest.json` + optional MLflow mirror) for `<5ms` online inference.
- **Honest Cold-Start & Calibrated Conformal Intervals**: Concepts with `< 7` genuine daily observations return `forecast_status: "insufficient_history"` with an empty trajectory instead of fabricated sine waves. Series with `≥ 7` days run **Holt's Damped Local Linear Trend** (+ additive weekly seasonality at `≥ 14` days) auto-tuned on rolling 1-step out-of-sample MAE with **Split Conformal Prediction intervals** (`± q_90 * sqrt(h)`).
- **Explainable Packaging Scorer (`packaging_scorer.py`)**: Replaces hash placeholders with feature-based YouTube title & idea diagnostics (42–65 char mobile fit, curiosity tension, numeric specificity, topic alignment, spam penalty).

### 3. Multilingual Hybrid Search, Creator-DNA Personalization & Competitor Radar
- **Multilingual Embeddings + Hybrid Dense/BM25 RRF (`vector_service.py`)**: Uses `intfloat/multilingual-e5-small` (configurable to `BAAI/bge-m3`), Okapi BM25 lexical scoring, and Reciprocal Rank Fusion (`k = 60`), paired with a multilingual quality gate supporting English, Hinglish, Hindi/Devanagari, and major global scripts.
- **Creator-DNA Centroid Ranking (`scoring.py`, `feed_service.py`)**: Builds a reach-weighted centroid embedding from the creator's **actual breakout videos (`top_outliers`)** to score semantic audience affinity beyond static keyword matching.
- **Competitor & Breakout Channel Radar (`competitor_radar.py`, `/v1/competitors/*`)**: Tracks peer channels at **2 YouTube quota units per channel** (`UC... → UU...` playlist derivation + `playlistItems.list` + batch `videos.list`), computes a trimmed median baseline resistant to mega-outliers, alerts on uploads hitting `≥ 2.5×` median views, and feeds real `competitor_coverage` into opportunity scoring.

### 4. Closed-Loop Creator Studio & Decoupled ARQ Worker (`/v1/studio/*`)
- **Execution Pipeline & Attribution (`studio_pipeline.py`)**: Enforced workflow state machine (`idea → research → script → film → edit → scheduled → published → post_mortem`) linking published YouTube videos back to predicted opportunity scores, grading realized multipliers against channel baselines, and diagnosing **CTR × Retention** bottlenecks.
- **First-30s Hook Analyzer (`transcript_analyzer.py`)**: Deconstructs YouTube captions (`youtube-transcript-api`) or pasted draft scripts for hook archetype, WPM pacing, throat-clearing filler count, proof density, and open loops.
- **Multimodal Packaging Lab (`packaging_lab.py`)**: Scores Title + Thumbnail overlay complementarity (penalizing title-text duplication and word clutter) plus optional Vision-LLM visual critique via `LLMGateway`.
- **Proactive Weekly Briefs & Dedicated ARQ Worker (`proactive_briefs.py`, `worker.py`)**: `ciq-trend-worker` owns all scheduled cron jobs (6h collection, 6h discovery, 6h competitor radar sync, daily 03:00 UTC ML retrain, Monday weekly opportunity briefs) and durable post-chat memory extraction — keeping the FastAPI web containers stateless and horizontally scalable.

---

## 🎨 Psychology-Driven Light-Theme SaaS Frontend

Built around the creator decision journey (**DISCOVER → EVALUATE → DECIDE → CREATE → PLAN → LEARN**), the frontend enforces a strict **Light-Only Design System** (`#FBFAF8` canvas, `#FFFFFF` surfaces, `#F6F3FF` lavender accents, `#FF98C1` pink primary CTAs, `#91F5D3` mint signals, `#171717` high-contrast typography):
- **Overview (`/app/dashboard`)**: Research composer, Top Predicted Opportunities, and **Executive Opportunity Briefs Inbox** (`ProactiveBriefsPanel`).
- **Trends Radar (`/app/trends` & `/app/trends/detail/:trendId`)**: Personalized multilingual opportunity feed, calibrated demand trajectory charts, and **Competitor Breakout Radar** (`CompetitorRadarPanel`).
- **AI Strategy Copilot (`/app/strategy`)**: Live token streaming, specialist route pills, tool execution accordions, interactive **HITL Approval Cards** (`HitlApprovalCard`), and 1-click Docs/Notion/Calendar actions.
- **Studio Planner (`/app/planner`)**: Unified **Execution & Attribution Pipeline**, **Multimodal Packaging Lab**, and **First-30s Hook Analyzer** (`StudioPlannerPage`).

---

## ⚡ Quick Start (Local Development)

### 1. Start All Backend Microservices & ARQ Worker (Docker Compose)
```powershell
cd backend
docker compose up -d --build
```
Verify live health & worker logs:
```powershell
curl http://localhost:8000/full-health
curl http://localhost:8000/v1/ml/registry/status
docker logs ciq-trend-worker --tail 30
```

### 2. Start Frontend Development Server
```bash
cd frontend
npm install
npm run dev
```
- **Frontend UI:** `http://localhost:5173`
- **API Gateway Entrypoint:** `http://localhost:8000/v1`

### 3. Run Automated Test Suites (45 Backend Tests + Frontend TypeScript/Vite Build)
```powershell
# Trend (Phase 1-4: LLMGateway, LangGraph HITL, MCP v2, Semantic Memory, Hybrid RRF, Competitor Radar, Studio Moat)
$env:PYTHONPATH="$PWD\backend\services\trend"; python -m pytest backend\services\trend\tests -v

# ML (Cold-Start Honesty, Holt Damped Conformal Forecast, Leakage-Free Offline Trainer, Packaging Scorer)
$env:PYTHONPATH="$PWD\backend\services\ml"; python -m pytest backend\services\ml\tests -v

# Channel & Auth
$env:PYTHONPATH="$PWD\backend\services\channel"; python -m pytest backend\services\channel\tests -v
$env:PYTHONPATH="$PWD\backend\services\auth"; python -m pytest backend\services\auth\tests -v

# Frontend TypeScript & Production Bundle
cd frontend; npm run build
```

---

## 🔌 Microservice Port Registry

| Service | Container Name | Port | Responsibility |
| :--- | :--- | :--- | :--- |
| **API Gateway** | `ciq-api-gateway` | `8000` | Reverse proxy, RS256 JWT validation, `X-Request-Id` correlation, SSE streaming |
| **Auth & Connectors** | `ciq-auth` | `8001` | User auth, RS256 JWT signing, Fernet OAuth vault, YouTube/Docs/Calendar/Notion sync |
| **Channel Service** | `ciq-channel` | `8002` | Creator profile, maturity classification, 19-niche taxonomy, channel metrics & outliers |
| **Trend, Agent & Studio** | `ciq-trend` | `8003` | LangGraph Copilot + HITL, MCP v2 server, LiteLLM gateway, Hybrid RRF, Competitor Radar, Studio API |
| **ARQ Background Worker** | `ciq-trend-worker` | — | Redis-backed async crons (collection, discovery, competitor sync, ML retrain, weekly briefs, memory jobs) |
| **ML Forecast Engine** | `ciq-ml` | `8007` | Holt Damped Conformal forecasting, offline leakage-free LightGBM `ModelRegistry`, Packaging Scorer |
| **PostgreSQL 16** | `ciq-postgres` | `5432` | Relational persistence across core, competitor radar, studio pipeline, and brief tables |
| **Redis 7** | `ciq-redis` | `6379` | Atomic multi-key rotation pools, cooldown locks, and ARQ job queue |
| **Qdrant** | `ciq-qdrant` | `6333` | Multilingual vector storage for `trend_concepts` and per-user `creator_memories` |

---

## 📚 Additional Technical Documentation

| Document | Core Subject |
| :--- | :--- |
| [`docs/ALGORITHMS_AND_MATHEMATICAL_MODELS.md`](./docs/ALGORITHMS_AND_MATHEMATICAL_MODELS.md) | Mathematical formulations & scoring models |
| [`docs/COPILOT_AGENT_AND_CONNECTORS_ARCHITECTURE.md`](./docs/COPILOT_AGENT_AND_CONNECTORS_ARCHITECTURE.md) | Copilot architecture & OAuth workspace connectors |
| [`docs/PROPHET_PIPELINE_AND_ARCHITECTURE.md`](./docs/PROPHET_PIPELINE_AND_ARCHITECTURE.md) | Forecasting & ML evaluation reference |
| [`docs/TRENDS_ENGINE_SPEC.md`](./docs/TRENDS_ENGINE_SPEC.md) | Trends discovery & niche taxonomy spec |
| [`backend/README.md`](./backend/README.md) | Backend service registry & environment configuration |
| [`backend/docs/master_schema.md`](./backend/docs/master_schema.md) | PostgreSQL + Qdrant schema reference |
