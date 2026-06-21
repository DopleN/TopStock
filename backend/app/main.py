"""FastAPI application entrypoint.

Run locally:  uv run uvicorn app.main:app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import health, me

settings = get_settings()

app = FastAPI(title=settings.app_name)

# The Expo app (and Expo web during dev) calls this API cross-origin.
# Tighten origins before production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(me.router)


@app.get("/")
async def root() -> dict:
    return {"app": settings.app_name, "status": "running"}
