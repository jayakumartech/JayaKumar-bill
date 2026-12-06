import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    database_url: str = os.getenv("DATABASE_URL", "")
    auth_jwks_url: str = os.getenv("AUTH_JWKS_URL", "")
    auth_issuer: str = os.getenv("AUTH_ISSUER", "")
    auth_audience: str = os.getenv("AUTH_AUDIENCE", "")
    allowed_origins: tuple[str, ...] = tuple(
        item.strip() for item in os.getenv("ALLOWED_ORIGINS", "").split(",") if item.strip()
    )


settings = Settings()
