from fastapi import FastAPI
from fastapi.responses import JSONResponse

from app.config import settings
from app.database import database_is_reachable
from app.middleware import RequestContextMiddleware

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.2.0",
    description="Backend foundation with a bounded PostgreSQL readiness probe. Business endpoints remain disabled until authentication and tenant authorization are implemented.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
)

app.add_middleware(RequestContextMiddleware)


@app.get("/health/live", tags=["health"])
async def liveness() -> dict[str, str]:
    """Process is running; this endpoint does not imply database readiness."""
    return {"status": "ok", "service": "jayakumar-bill-api"}


@app.get("/health/ready", tags=["health"])
async def readiness():
    """Report readiness only when PostgreSQL is reachable and auth is configured."""
    if not settings.database_url:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "reason": "database_not_configured"},
        )
    if not database_is_reachable():
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "reason": "database_unreachable"},
        )
    if not settings.auth_jwks_url:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "reason": "authentication_not_configured"},
        )
    # A configured JWKS URL is not proof of valid token verification.
    # Readiness stays closed until the auth provider and verifier are implemented.
    return JSONResponse(
        status_code=503,
        content={"status": "not_ready", "reason": "authentication_probe_not_implemented"},
    )


@app.get("/api/v1", tags=["meta"])
async def api_version() -> dict[str, str]:
    return {"name": "JayaKumar Bill API", "version": "v1", "status": "foundation"}
