# CreatorIQ Backend — Containerized Microservices & ARQ Worker Architecture

Containerized FastAPI microservices + dedicated Redis-backed **ARQ** background worker running over `creatoriq-net`, backed by PostgreSQL 16, Redis 7, and Qdrant.

---

## 🏗️ Active Services Registry

| Service | Container Name | Port | Health Endpoint | Primary Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **API Gateway** | `ciq-api-gateway` | `8000` | `GET /full-health` | Reverse proxy, RS256 JWT validation, `X-Request-Id` & `X-Process-Time-Ms` tracing, SSE streaming across `/v1/{auth,channels,trends,strategy,competitors,studio,ml}` |
| **Auth & Connectors** | `ciq-auth` | `8001` | `GET /auth/health` | Auth, RS256 JWT signing, Fernet AES-128-CBC OAuth vault, 3-unit YouTube Deep Sync, Analytics API v2, Google Docs/Calendar & Notion clients |
| **Channel Service** | `ciq-channel` | `8002` | `GET /health` | Creator profile, maturity classification, 19-niche taxonomy, channel metrics & outlier baselines |
| **Trend, Agent & Studio** | `ciq-trend` | `8003` | `GET /health` | LangGraph Multi-Agent Copilot (`Supervisor` + 4 specialists + native HITL `interrupt()`), official MCP v2 `MCPServer` (17 Pydantic-typed tools), LiteLLM true-streaming gateway, Hybrid Semantic Memory, Multilingual Dense+BM25 RRF, Creator-DNA scoring, Competitor Breakout Radar (`/competitors/*`), Closed-Loop Studio API (`/studio/*`) |
| **ARQ Async Worker** | `ciq-trend-worker` | — | `docker logs` | Decoupled Redis-backed worker (`arq app.worker.WorkerSettings`) owning 6h concept collection, 6h discovery, 6h competitor radar sync, daily 03:00 UTC offline ML retraining, Monday weekly opportunity briefs, and durable post-chat memory extraction |
| **ML Forecast Engine** | `ciq-ml` | `8007` | `GET /ml/registry/status` | Honest Holt Damped Trend + Split Conformal Prediction (`<7` obs returns `insufficient_history`), offline leakage-free 85-feature LightGBM trainer (`POST /internal/ml/train`) + versioned `ModelRegistry`, and feature-based Packaging Scorer |
| **PostgreSQL 16** | `ciq-postgres` | `5432` | `pg_isready` | Relational persistence (users, channels, trends, concepts, `tracked_competitors`, `competitor_breakout_alerts`, `studio_projects`, `proactive_briefs`, `ml_model_evaluations`) |
| **Redis 7** | `ciq-redis` | `6379` | `redis-cli ping` | Atomic round-robin API key pools (`keypool:*`), per-key cooldown TTLs, and ARQ job queue |
| **Qdrant** | `ciq-qdrant` | `6333` | TCP `:6333` | Multilingual vector collections (`trend_concepts` and per-user `creator_memories`) |

---

## ⚡ Quick Start (Docker)

```bash
cd backend
docker compose up -d --build
```

Verify live endpoints & worker:
```powershell
curl http://localhost:8000/full-health
curl http://localhost:8000/v1/ml/registry/status
docker logs ciq-trend-worker --tail 30
```

---

## 🔑 Key Environment Variables (`backend/.env`)

- **OAuth & Security**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`, `AES_ENCRYPTION_KEY`, `INTERNAL_SERVICE_TOKEN`
- **Multi-Key Pools (`RedisKeyPool`)**: `YOUTUBE_API_KEYS`, `SERPAPI_API_KEYS`, `TAVILY_API_KEYS`, `GROQ_API_KEYS`, `GEMINI_API_KEYS`, `OPENROUTER_API_KEYS`
- **Worker & Scheduler Decoupling**: `ENABLE_EMBEDDED_SCHEDULER=false`, `ENABLE_ARQ_WORKER=true`
- **Multilingual Embeddings**: `EMBEDDING_MODEL=intfloat/multilingual-e5-small` (or `BAAI/bge-m3`), `EMBEDDING_DIM=384` (or `1024`), `SUPPORTED_LANGUAGES=en,hi,es,pt,fr,de,ja,ko,ta,te,mr,bn,id`
- **Optional Observability & MLOps**: `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_HOST`, `MLFLOW_TRACKING_URI`

---

## 🧪 Running Service Test Suites

```powershell
$env:PYTHONPATH="$PWD\backend\services\trend"; python -m pytest backend\services\trend\tests -v
$env:PYTHONPATH="$PWD\backend\services\ml"; python -m pytest backend\services\ml\tests -v
$env:PYTHONPATH="$PWD\backend\services\channel"; python -m pytest backend\services\channel\tests -v
$env:PYTHONPATH="$PWD\backend\services\auth"; python -m pytest backend\services\auth\tests -v
```
