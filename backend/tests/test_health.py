"""Smoke tests that don't require infra to be up.

These cover routing + the auth gate. Tests that need Postgres/Redis (e.g.
/health/ready) are added once the trading engine lands in Phase 1.
"""

import httpx
import pytest
from httpx import ASGITransport

from app.main import app


@pytest.fixture
def client() -> httpx.AsyncClient:
    transport = ASGITransport(app=app)
    return httpx.AsyncClient(transport=transport, base_url="http://test")


async def test_root(client: httpx.AsyncClient) -> None:
    async with client:
        resp = await client.get("/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "running"


async def test_health_ok(client: httpx.AsyncClient) -> None:
    async with client:
        resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


async def test_me_requires_auth(client: httpx.AsyncClient) -> None:
    """No bearer token → 401 (the Clerk gate is wired in)."""
    async with client:
        resp = await client.get("/me")
    assert resp.status_code == 401


async def test_me_rejects_garbage_token(client: httpx.AsyncClient) -> None:
    async with client:
        resp = await client.get("/me", headers={"Authorization": "Bearer not.a.jwt"})
    assert resp.status_code == 401
