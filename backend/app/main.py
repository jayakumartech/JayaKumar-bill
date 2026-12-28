from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from app import company_approval, company_registration, identity_provisioning, db_authorization, branch_management, member_directory, member_updates, member_invitations, invitation_acceptance, invitation_revocation, invitation_directory
from app.authorization import AuthorizationDenied, BusinessRole, Permission, ROLE_PERMISSIONS, require_permission
from app.auth import require_authenticated_user
from app.config import settings
from app.database import database_is_reachable
from app.middleware import RequestContextMiddleware
from app.schemas.company import CompanyRegistrationInput

app = FastAPI(
    title="JayaKumar Bill API",
    version="0.7.0",
    description="Backend foundation with verified identity, company onboarding and audited platform-admin review primitives.",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
)

if settings.allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )

app.add_middleware(RequestContextMiddleware)


class CompanyRegistrationResponse(BaseModel):
    company_id: str
    membership_id: str
    branch_id: str
    company_status: str


class BranchCreateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    branch_code: str = Field(min_length=1, max_length=40)
    branch_name: str = Field(min_length=1, max_length=160)


class BranchResponse(BaseModel):
    branch_id: str
    company_id: str
    branch_code: str
    branch_name: str
    status: str


class CompanyMemberItem(BaseModel):
    membership_id: str
    user_id: str
    display_name: str | None
    role: str
    status: str
    assigned_branch_ids: list[str]


class CompanyMembersResponse(BaseModel):
    company_id: str
    members: list[CompanyMemberItem]


class MemberInvitationInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: str = Field(min_length=3, max_length=320)
    role: str
    branch_ids: list[str] = Field(min_length=1, max_length=100)


class MemberInvitationResponse(BaseModel):
    invitation_id: str
    company_id: str
    email: str
    role: str
    expires_at: str
    invitation_token: str



class InvitationDirectoryItem(BaseModel):
    invitation_id: str
    email: str
    role: str
    status: str
    expires_at: str
    created_at: str
    branch_ids: list[str]


class InvitationDirectoryResponse(BaseModel):
    company_id: str
    invitations: list[InvitationDirectoryItem]

class InvitationAcceptInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    invitation_token: str = Field(min_length=20, max_length=256)


class InvitationAcceptResponse(BaseModel):
    company_id: str
    membership_id: str
    role: str
    assigned_branch_ids: list[str]


class MemberUpdateInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    role: str
    branch_ids: list[str] = Field(min_length=1, max_length=100)


class MemberUpdateResponse(BaseModel):
    membership_id: str
    role: str
    assigned_branch_ids: list[str]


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




@app.post("/api/v1/companies/{company_id}/branches",
          response_model=BranchResponse, status_code=status.HTTP_201_CREATED,
          tags=["branches"])
async def create_company_branch(company_id: str, payload: BranchCreateInput,
                                claims: dict = Depends(require_authenticated_user)):
    try:
        result = branch_management.create_branch(
            company_id=company_id, issuer=claims["iss"], subject=claims["sub"],
            branch_code=payload.branch_code, branch_name=payload.branch_name,
        )
    except branch_management.BranchManagementNotConfigured:
        raise HTTPException(status_code=503, detail="branch_database_not_configured") from None
    except branch_management.BranchManagementDenied:
        raise HTTPException(status_code=403, detail="owner_or_admin_required") from None
    except branch_management.BranchConflict:
        raise HTTPException(status_code=409, detail="branch_code_already_exists") from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return BranchResponse(
        branch_id=result.branch_id, company_id=result.company_id,
        branch_code=result.branch_code, branch_name=result.branch_name,
        status=result.status,
    )


@app.post("/api/v1/companies/{company_id}/branches/{branch_id}/deactivate",
          response_model=BranchResponse, tags=["branches"])
async def deactivate_company_branch(company_id: str, branch_id: str,
                                    claims: dict = Depends(require_authenticated_user)):
    try:
        result = branch_management.deactivate_branch(
            company_id=company_id, branch_id=branch_id,
            issuer=claims["iss"], subject=claims["sub"],
        )
    except branch_management.BranchManagementNotConfigured:
        raise HTTPException(status_code=503, detail="branch_database_not_configured") from None
    except branch_management.BranchManagementDenied:
        raise HTTPException(status_code=403, detail="owner_or_admin_required") from None
    except branch_management.BranchNotFound:
        raise HTTPException(status_code=404, detail="branch_not_found") from None
    except branch_management.BranchAlreadyInactive:
        raise HTTPException(status_code=409, detail="branch_not_active") from None
    except branch_management.LastActiveBranch:
        raise HTTPException(status_code=409, detail="cannot_deactivate_last_active_branch") from None
    return BranchResponse(
        branch_id=result.branch_id, company_id=result.company_id,
        branch_code=result.branch_code, branch_name=result.branch_name,
        status=result.status,
    )


@app.get("/api/v1/companies/{company_id}/members",
         response_model=CompanyMembersResponse, tags=["memberships"])
async def list_company_members(company_id: str,
                               claims: dict = Depends(require_authenticated_user)):
    """List company memberships for Owner/Admin; roles and scope come from PostgreSQL."""
    try:
        members = member_directory.list_members(
            company_id=company_id, issuer=claims["iss"], subject=claims["sub"],
        )
    except member_directory.MemberDirectoryNotConfigured:
        raise HTTPException(status_code=503, detail="member_directory_database_not_configured") from None
    except member_directory.MemberDirectoryDenied:
        raise HTTPException(status_code=403, detail="owner_or_admin_required") from None
    return CompanyMembersResponse(company_id=company_id, members=[
        CompanyMemberItem(
            membership_id=item.membership_id, user_id=item.user_id,
            display_name=item.display_name, role=item.role, status=item.status,
            assigned_branch_ids=list(item.assigned_branch_ids),
        ) for item in members
    ])



@app.get("/api/v1/companies/{company_id}/invitations",
         response_model=InvitationDirectoryResponse, tags=["invitations"])
async def list_company_invitations(company_id: str,
                                   claims: dict = Depends(require_authenticated_user)):
    """List invitations; Owner sees all roles, Admin cannot view Admin invitations."""
    try:
        items = invitation_directory.list_invitations(
            company_id=company_id, issuer=claims["iss"], subject=claims["sub"],
        )
    except invitation_directory.InvitationDirectoryNotConfigured:
        raise HTTPException(status_code=503, detail="invitation_database_not_configured") from None
    except invitation_directory.InvitationDirectoryDenied:
        raise HTTPException(status_code=403, detail="owner_or_admin_required") from None
    return InvitationDirectoryResponse(
        company_id=company_id,
        invitations=[InvitationDirectoryItem(
            invitation_id=item.invitation_id, email=item.email, role=item.role,
            status=item.status, expires_at=item.expires_at,
            created_at=item.created_at, branch_ids=list(item.branch_ids),
        ) for item in items],
    )


@app.post("/api/v1/companies/{company_id}/invitations",
          response_model=MemberInvitationResponse, status_code=status.HTTP_201_CREATED,
          tags=["invitations"])
async def create_company_invitation(company_id: str, payload: MemberInvitationInput,
                                    claims: dict = Depends(require_authenticated_user)):
    # The token is returned once for manual sharing; no email/SMS delivery is configured.
    try:
        result = member_invitations.create_invitation(
            company_id=company_id, issuer=claims["iss"], subject=claims["sub"],
            email=payload.email, role=payload.role, branch_ids=payload.branch_ids,
        )
    except member_invitations.InvitationNotConfigured:
        raise HTTPException(status_code=503, detail="invitation_database_not_configured") from None
    except member_invitations.InvitationDenied:
        raise HTTPException(status_code=403, detail="invitation_forbidden") from None
    except member_invitations.InvitationConflict:
        raise HTTPException(status_code=409, detail="member_or_pending_invitation_exists") from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return MemberInvitationResponse(
        invitation_id=result.invitation_id, company_id=result.company_id,
        email=result.email, role=result.role, expires_at=result.expires_at,
        invitation_token=result.token,
    )




@app.post("/api/v1/companies/{company_id}/invitations/{invitation_id}/revoke",
          tags=["invitations"])
async def revoke_company_invitation(company_id: str, invitation_id: str,
                                    claims: dict = Depends(require_authenticated_user)):
    """Revoke a still-pending invitation; authority is resolved from PostgreSQL."""
    try:
        result = invitation_revocation.revoke_invitation(
            company_id=company_id, invitation_id=invitation_id,
            issuer=claims["iss"], subject=claims["sub"],
        )
    except invitation_revocation.InvitationRevocationNotConfigured:
        raise HTTPException(status_code=503, detail="invitation_database_not_configured") from None
    except invitation_revocation.InvitationRevocationDenied:
        raise HTTPException(status_code=403, detail="invitation_revocation_forbidden") from None
    except invitation_revocation.InvitationRevocationNotFound:
        raise HTTPException(status_code=404, detail="invitation_not_found") from None
    except invitation_revocation.InvitationRevocationConflict:
        raise HTTPException(status_code=409, detail="invitation_not_pending_or_expired") from None
    return {"invitation_id": result.invitation_id, "company_id": result.company_id,
            "email": result.email, "role": result.role, "status": result.status}

@app.post("/api/v1/invitations/accept", response_model=InvitationAcceptResponse,
          tags=["invitations"])
async def accept_company_invitation(payload: InvitationAcceptInput,
                                    claims: dict = Depends(require_authenticated_user)):
    # Never trust an email address supplied by the client; require OIDC's verified claim.
    if claims.get("email_verified") is not True or not isinstance(claims.get("email"), str):
        raise HTTPException(status_code=403, detail="verified_email_required")
    try:
        result = invitation_acceptance.accept_invitation(
            token=payload.invitation_token, issuer=claims["iss"], subject=claims["sub"],
            verified_email=claims["email"],
        )
    except invitation_acceptance.InvitationAcceptanceNotConfigured:
        raise HTTPException(status_code=503, detail="invitation_database_not_configured") from None
    except invitation_acceptance.InvitationAcceptanceNotFound:
        raise HTTPException(status_code=404, detail="invitation_not_found") from None
    except invitation_acceptance.InvitationAcceptanceDenied:
        raise HTTPException(status_code=403, detail="invitation_email_mismatch_or_identity_denied") from None
    except invitation_acceptance.InvitationAcceptanceConflict:
        raise HTTPException(status_code=409, detail="invitation_not_usable_or_membership_exists") from None
    return InvitationAcceptResponse(
        company_id=result.company_id, membership_id=result.membership_id,
        role=result.role, assigned_branch_ids=list(result.assigned_branch_ids),
    )

@app.patch("/api/v1/companies/{company_id}/members/{membership_id}",
           response_model=MemberUpdateResponse, tags=["memberships"])
async def update_company_member(company_id: str, membership_id: str, payload: MemberUpdateInput,
                                claims: dict = Depends(require_authenticated_user)):
    try:
        result = member_updates.update_member(
            company_id=company_id, membership_id=membership_id,
            issuer=claims["iss"], subject=claims["sub"],
            new_role=payload.role, branch_ids=payload.branch_ids,
        )
    except member_updates.MemberUpdateNotConfigured:
        raise HTTPException(status_code=503, detail="member_update_database_not_configured") from None
    except member_updates.MemberUpdateDenied:
        raise HTTPException(status_code=403, detail="member_update_forbidden") from None
    except member_updates.MemberUpdateNotFound:
        raise HTTPException(status_code=404, detail="membership_not_found") from None
    except member_updates.MemberUpdateConflict:
        raise HTTPException(status_code=409, detail="membership_not_active") from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return MemberUpdateResponse(**result)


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
