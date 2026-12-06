from fastapi import Depends
from fastapi.responses import JSONResponse
from fastapi import FastAPI

from app.auth import require_authenticated_user
from app.config import settings
from app.database import database_is_reachable
from app.middleware import RequestContextMiddleware

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.3.0",
    description="Backend foundation with verified OIDC bearer identity. Tenant and business APIs remain disabled until membership and branch authorization are implemented.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
)

app.add_middleware(RequestContextMiddleware)


@app.get("/health/live", tags=["health"])
async def liveness() -> dict[str, str]:
    return {"status": "ok", "service": "jayakumar-bill-api"}


@app.get("/health/ready", tags=["health"])
async def readiness():
    if not settings.database_url:
        return JSONResponse(status_code=503, content={"status": "not_ready", "reason": "database_not_configured"})
    if not database_is_reachable():
        return JSONResponse(status_code=503, content={"status": "not_ready", "reason": "database_unreachable"})
    if not settings.auth_jwks_url or not settings.auth_issuer or not settings.auth_audience:
        return JSONResponse(status_code=503, content={"status": "not_ready", "reason": "authentication_not_configured"})
    return JSONResponse(status_code=503, content={"status": "not_ready", "reason": "dependency_probe_not_implemented"})


@app.get("/api/v1", tags=["meta"])
async def api_version() -> dict[str, str]:
    return {"name": "JayaKumar Bill API", "version": "v1", "status": "foundation"}


@app.get("/api/v1/me", tags=["identity"])
async def current_user(claims: dict = Depends(require_authenticated_user)) -> dict[str, str]:
    """Return verified identity claims only; this does not grant company access."""
    return {"subject": claims["sub"], "issuer": claims["iss"]}
