from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app import company_registration, identity_provisioning
from app.auth import require_authenticated_user
from app.config import settings
from app.database import database_is_reachable
from app.middleware import RequestContextMiddleware
from app.schemas.company import CompanyRegistrationInput

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.4.0",
    description="Backend foundation with verified OIDC identity and initial company onboarding endpoint. Business APIs remain restricted until approval and membership authorization are implemented.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
)

app.add_middleware(RequestContextMiddleware)


class CompanyRegistrationResponse(BaseModel):
    company_id: str
    membership_id: str
    branch_id: str
    company_status: str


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


@app.post(
    "/api/v1/companies/register",
    response_model=CompanyRegistrationResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["companies"],
)
async def register_company(
    payload: CompanyRegistrationInput,
    claims: dict = Depends(require_authenticated_user),
):
    """Provision verified identity, then create a pending company and first branch."""
    try:
        identity_provisioning.provision_verified_identity(
            issuer=claims["iss"],
            subject=claims["sub"],
        )
        result = company_registration.register_company(
            payload,
            issuer=claims["iss"],
            subject=claims["sub"],
        )
    except (
        identity_provisioning.IdentityProvisioningNotConfigured,
        company_registration.RegistrationNotConfigured,
    ):
        raise HTTPException(status_code=503, detail="registration_database_not_configured") from None
    except identity_provisioning.IdentityProvisioningConflict:
        raise HTTPException(status_code=409, detail="identity_provisioning_conflict") from None
    except company_registration.IdentityNotProvisioned:
        # Defensive: if the trusted provisioning transaction did not persist,
        # do not create a company or infer an internal user.
        raise HTTPException(status_code=409, detail="identity_not_provisioned") from None

    return CompanyRegistrationResponse(
        company_id=result.company_id,
        membership_id=result.membership_id,
        branch_id=result.branch_id,
        company_status=result.company_status,
    )
