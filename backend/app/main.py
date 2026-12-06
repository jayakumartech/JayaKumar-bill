from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from app import company_approval, company_registration, identity_provisioning, db_authorization
from app.authorization import AuthorizationDenied, BusinessRole, Permission, ROLE_PERMISSIONS, require_permission
from app.auth import require_authenticated_user
from app.config import settings
from app.database import database_is_reachable
from app.middleware import RequestContextMiddleware
from app.schemas.company import CompanyRegistrationInput

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.6.0",
    description="Backend foundation with verified identity, company onboarding and audited platform-admin review primitives.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
)

app.add_middleware(RequestContextMiddleware)


class CompanyRegistrationResponse(BaseModel):
    company_id: str
    membership_id: str
    branch_id: str
    company_status: str


class CompanyDecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    decision: str
    reason: str | None = Field(default=None, max_length=1000)


class CompanyAccessResponse(BaseModel):
    company_id: str
    role: str
    branch_scope: str
    assigned_branch_ids: list[str]
    permissions: list[str]


class CompanyDecisionResponse(BaseModel):
    company_id: str
    previous_status: str
    new_status: str
    decision: str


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
    return {"subject": claims["sub"], "issuer": claims["iss"]}



@app.get("/api/v1/companies/{company_id}/access",
         response_model=CompanyAccessResponse, tags=["authorization"])
async def company_access(company_id: str,
                         claims: dict = Depends(require_authenticated_user)):
    """Return the caller's own server-resolved access scope."""
    try:
        loaded = db_authorization.load_access_context(
            issuer=claims["iss"], subject=claims["sub"], company_id=company_id,
        )
        require_permission(loaded.context, Permission.BRANCH_READ)
    except db_authorization.AccessContextNotConfigured:
        raise HTTPException(status_code=503, detail="authorization_database_not_configured") from None
    except db_authorization.AccessContextNotFound:
        raise HTTPException(status_code=403, detail="active_company_membership_required") from None
    except AuthorizationDenied:
        raise HTTPException(status_code=403, detail="branch_read_permission_required") from None

    is_owner = loaded.context.role is BusinessRole.OWNER
    return CompanyAccessResponse(
        company_id=loaded.context.company_id,
        role=loaded.context.role.value,
        branch_scope="company_wide" if is_owner else "assigned_branches",
        assigned_branch_ids=list(loaded.active_branch_ids),
        permissions=sorted(permission.value for permission in ROLE_PERMISSIONS[loaded.context.role]),
    )


@app.post("/api/v1/companies/register", response_model=CompanyRegistrationResponse,
          status_code=status.HTTP_201_CREATED, tags=["companies"])
async def register_company(payload: CompanyRegistrationInput,
                           claims: dict = Depends(require_authenticated_user)):
    try:
        identity_provisioning.provision_verified_identity(issuer=claims["iss"], subject=claims["sub"])
        result = company_registration.register_company(payload, issuer=claims["iss"], subject=claims["sub"])
    except (identity_provisioning.IdentityProvisioningNotConfigured,
            company_registration.RegistrationNotConfigured):
        raise HTTPException(status_code=503, detail="registration_database_not_configured") from None
    except identity_provisioning.IdentityProvisioningConflict:
        raise HTTPException(status_code=409, detail="identity_provisioning_conflict") from None
    except company_registration.IdentityNotProvisioned:
        raise HTTPException(status_code=409, detail="identity_not_provisioned") from None
    return CompanyRegistrationResponse(
        company_id=result.company_id, membership_id=result.membership_id,
        branch_id=result.branch_id, company_status=result.company_status,
    )


@app.post("/api/v1/platform/companies/{company_id}/decision",
          response_model=CompanyDecisionResponse, tags=["platform-admin"])
async def company_decision(company_id: str, payload: CompanyDecisionInput,
                           claims: dict = Depends(require_authenticated_user)):
    try:
        result = company_approval.decide_company(
            company_id, issuer=claims["iss"], subject=claims["sub"],
            decision=payload.decision, reason=payload.reason,
        )
    except company_approval.ApprovalNotConfigured:
        raise HTTPException(status_code=503, detail="approval_database_not_configured") from None
    except company_approval.PlatformAdminRequired:
        raise HTTPException(status_code=403, detail="platform_admin_required") from None
    except company_approval.CompanyNotFound:
        raise HTTPException(status_code=404, detail="company_not_found") from None
    except company_approval.CompanyNotPending:
        raise HTTPException(status_code=409, detail="company_not_pending") from None
    except company_approval.SelfApprovalDenied:
        raise HTTPException(status_code=403, detail="cannot_review_own_company") from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return CompanyDecisionResponse(
        company_id=result.company_id, previous_status=result.previous_status,
        new_status=result.new_status, decision=result.decision,
    )
