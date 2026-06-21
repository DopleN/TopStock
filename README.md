# TopStock

A mobile app (iOS + Android) that teaches investing through **risk-free,
simulated paper trading**. Real market data, fake money, an AI tutor, a leveled
course system, XP, and player chat.

> ⚠️ Educational simulator — **not** a brokerage and **not** financial advice.

See [`Plan.md`](./Plan.md) for the full product plan, architecture, decisions,
and test checklist.

## Stack

| Layer | Tech |
|-------|------|
| Mobile | React Native + Expo |
| Backend | FastAPI (Python) |
| Database | PostgreSQL + pgvector |
| Cache / fan-out | Redis |
| Auth | Clerk |
| Market data | Finnhub |
| AI tutor | Claude (generation) + OpenAI (embeddings), RAG over pgvector |
| Player chat | Stream |

## Repository layout

```
backend/    FastAPI service (app/, tests/)
mobile/     Expo app (React Native + TypeScript)
docker-compose.yml   Postgres+pgvector and Redis for local dev
Plan.md     Product plan, architecture, roadmap, test checklist
```

## Quick start (local dev)

1. **Infra** — start Postgres (with pgvector) and Redis:
   ```bash
   cp .env.example .env        # fill in keys
   docker compose up -d
   ```

2. **Backend** — FastAPI on http://localhost:8000:
   ```bash
   cd backend
   uv sync --extra dev
   uv run uvicorn app.main:app --reload
   uv run pytest                # run tests
   ```

3. **Mobile** — Expo app:
   ```bash
   cd mobile
   cp .env.example .env         # add EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY
   npm install
   npx expo start
   ```

## Status

**Phase 0 — Foundations** (in progress): repo scaffolding, Docker infra, FastAPI
skeleton with Clerk JWT verification, Expo app with end-to-end Clerk auth.
Next up is **Phase 1 — the paper-trading engine**. See `Plan.md` §9 for the roadmap.
