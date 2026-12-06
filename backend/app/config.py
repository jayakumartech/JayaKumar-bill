import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    database_url: str = os.getenv("DATABASE_URL", "")
    auth_jwks_url: str = os.getenv("AUTH_JWKS_URL", "")
    allowed_origins: tuple[str, ...] = tuple(
        item.strip() for item in os.getenv("ALLOWED_ORIGINS", "").split(",") if item.strip()
    )


settings = Settings()
