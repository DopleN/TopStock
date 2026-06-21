"""Shared async Redis client.

Used for quote caching, rate-limit counters, and WebSocket fan-out in later
phases. A single pooled client is created at import time.
"""

import redis.asyncio as redis

from app.config import get_settings

settings = get_settings()

redis_client: redis.Redis = redis.from_url(
    settings.redis_url, encoding="utf-8", decode_responses=True
)
