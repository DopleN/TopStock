"""Application settings, loaded from environment / .env.

All secrets live here and are read from the environment only — never hardcoded
and never shipped to the mobile bundle. See .env.example for the full list.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "TopStock"
    environment: str = "development"

    # Infra
    database_url: str = "postgresql+asyncpg://topstock:topstock_dev@127.0.0.1:5433/topstock"
    redis_url: str = "redis://localhost:6379/0"

    # Auth (Clerk)
    clerk_secret_key: str = ""
    clerk_publishable_key: str = ""
    clerk_jwt_issuer: str = ""

    # Market data
    finnhub_api_key: str = ""

    # AI
    anthropic_api_key: str = ""
    openai_api_key: str = ""

    # Player chat
    stream_api_key: str = ""
    stream_api_secret: str = ""

    # Trading
    starting_cash_cents: int = 1_000_000  # $10,000.00


@lru_cache
def get_settings() -> Settings:
    return Settings()
