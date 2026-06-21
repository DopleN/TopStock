# TopStock backend

FastAPI service for TopStock. See the root [`Plan.md`](../Plan.md) for architecture.

## Run

```bash
uv sync --extra dev                       # install deps (creates .venv)
uv run uvicorn app.main:app --reload      # http://localhost:8000
uv run pytest                             # tests
uv run ruff check .                        # lint
```

Requires Postgres + Redis running (`docker compose up -d` from the repo root) and
a `.env` (copy `../.env.example`). The `/health/ready`, `/me`, and later endpoints
need infra and Clerk configured; plain `/health` and the unit tests do not.

## Layout

```
app/
  main.py            FastAPI app + router wiring
  config.py          Settings (env-driven)
  db.py              Async SQLAlchemy engine/session + ORM Base
  redis_client.py    Shared async Redis client
  auth/clerk.py      Clerk JWT verification → AuthedUser dependency
  routers/
    health.py        /health, /health/ready
    me.py            /me (auth-gated identity echo)
tests/               pytest (asyncio_mode=auto)
db/init/             SQL run on first DB container init (pgvector extension)
```

## Conventions

- **Money is integer cents** (or `Decimal`) — never floats. Centralize P&L math.
- All secrets come from the environment (`app/config.py`), never hardcoded.
