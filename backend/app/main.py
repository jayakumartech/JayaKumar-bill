from fastapi import FastAPI
from fastapi.responses import JSONResponse

from app.config import settings
from app.middleware import RequestContextMiddleware

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.1.0",
    description="Backend foundation. Business endpoints remain disabled until auth and database are configured.",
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
    """Fail closed until required infrastructure is configured and checked."""
    missing = []
    if not settings.database_url:
        missing.append("DATABASE_URL")
    if not settings.auth_jwks_url:
        missing.append("AUTH_JWKS_URL")
    if missing:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "missing_configuration": missing},
        )
    # A configured URL is not proof that dependencies are reachable.
    # Add bounded DB/JWKS probes when the provider is selected.
    return JSONResponse(
        status_code=503,
        content={"status": "not_ready", "reason": "dependency_probes_not_implemented"},
    )


@app.get("/api/v1", tags=["meta"])
async def api_version() -> dict[str, str]:
    return {"name": "JayaKumar Bill API", "version": "v1", "status": "foundation"}
