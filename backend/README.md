# JayaKumar Bill API — Foundation

## Run locally
Python 3.12+ is recommended.

```sh
cd backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Android, use a compatible Python environment or a browser-based development environment such as GitHub Codespaces.

## Endpoints
- `GET /health/live`: process liveness only.
- `GET /health/ready`: intentionally remains HTTP 503 until all real dependency probes are implemented.
- `GET /api/v1`: API foundation metadata.
- `GET /api/v1/me`: verified OIDC subject and issuer only.
- `POST /api/v1/companies/register`: requires a verified OIDC bearer token; creates a pending company, active Owner membership, and first active branch.
- `POST /api/v1/platform/companies/{company_id}/decision`: platform-admin-only approve/reject decision. Rejection requires a reason.

## Company onboarding
Example request:
```json
{
  "company_name": "Sri Devi Metals & Furniture",
  "gstin": null,
  "first_branch_name": "Kallakurichi",
  "first_branch_code": "MAIN"
}
```
The endpoint never accepts a user ID or role from the request. Identity issuer/subject come only from the verified bearer token. Identity provisioning and company creation currently run in separate database transactions; a failed company insert leaves the verified identity safely provisioned for retry. Registration returns `pending`, not permission to use billing.

## Platform company review
Migration draft `002_platform_company_approval.sql` adds:
- `platform_admins`: explicitly provisioned platform-level reviewers.
- `company_approval_events`: append-only decision history with reviewer, decision, old/new status, reason and timestamp.

The decision service verifies the caller's identity mapping and active platform-admin row in the database. It locks the reviewer and company, accepts only a pending company, prevents a company Owner from reviewing their own company, changes status and writes the audit event in one transaction. Approve changes `pending` to `active`; reject changes `pending` to `suspended` and requires a reason. A second decision is rejected.

**Important setup boundary:** migration 002 is a draft and has not been applied. Initial platform-admin grants must be performed by a trusted database operator or a future separate platform-security workflow; there is no public API to grant platform-admin access. Never seed an admin from client input. Approval events have no application edit/delete endpoint.

## Trusted identity
`app/identity_provisioning.py` creates an internal user and identity mapping from verified OIDC issuer/subject claims. It is server-only and must never accept arbitrary client-supplied identity claims. Google login, OTP, account linking and 2FA are not yet configured.

## Authorization and production status
Role and branch authorization primitives and company/member/branch administration APIs exist. Production database/provider configuration is not complete and production migrations have not been applied. GitHub Actions runs the migration chain and real PostgreSQL 16 integration tests against an ephemeral CI database, including tenant/branch authorization, member update/audit behavior, branch lifecycle/audit behavior, and concurrent invitation acceptance. This is CI verification only, not a production database deployment. No production readiness or live registration is claimed. Do not commit secrets.


### Company access endpoint
GET /api/v1/companies/{company_id}/access requires a verified bearer token and an active database membership. It returns only the caller's resolved role, permission names, and branch scope. Owner receives company_wide; other roles receive only active assigned branch IDs. The endpoint rejects missing membership and insufficient permission. The client cannot submit a role, permission set, or branch list. This is an access-context endpoint, not yet a complete branch-data API.

### Database-backed tenant authorization
`app/db_authorization.py` resolves a user's active company membership using only the verified OIDC issuer/subject and the requested company identifier. It checks active user, membership and company records, rejects unknown or inconsistent roles, and loads only active assigned branches. The returned `AccessContext` is trusted server-side data for use with `authorization.py`; never construct it from request fields or token role claims.

Owner branch scope is company-wide. Other roles receive only their active branch assignments. This loader is currently a tested service primitive and is not yet wired into billing or inventory endpoints. It requires migration 001 to be applied to a configured PostgreSQL database; no production database or live integration test exists.

### Branch lifecycle API
- `POST /api/v1/companies/{company_id}/branches`: creates an active branch. Only an active company Owner or Admin can perform this action; role and identity are resolved from the verified token and database membership, never request fields.
- `POST /api/v1/companies/{company_id}/branches/{branch_id}/deactivate`: deactivates a branch; the last active branch cannot be deactivated.

Migration draft `003_branch_management.sql` adds branch lifecycle audit events. Creation/deactivation and audit insertion run in one database transaction. Company row locking serializes lifecycle actions to protect the last-active-branch rule. These endpoints require migrations 001–003. Their SQL and audit behavior are exercised in the ephemeral PostgreSQL 16 integration job in GitHub Actions; no production database is configured.


### Member invitations
- `POST /api/v1/invitations/accept` accepts a token only when the verified OIDC `email_verified` claim is exactly `true` and its email matches the invitation.
- Acceptance locks the invitation and creates the internal identity (without email-based auto-linking), active membership, branch assignments, accepted status and audit event in one transaction. Reuse, expired invitations, inactive branches, existing memberships and identity/email conflicts are rejected.
- Existing login identities may accept only when their stored verified email is empty or matches; identity linking by matching email alone is deliberately not allowed.
- The acceptance endpoint does not accept a client-supplied email, user ID, role, company ID or branch list.

### Member invitations (creation)
- `POST /api/v1/companies/{company_id}/invitations` creates a seven-day, one-time-token invitation for a normalized email address and one or more active branches.
- Only active company Owner/Admin may create invitations. Admin cannot invite another Admin; Owner may invite Admin.
- Only a SHA-256 token hash is stored. The raw random token is returned once to the authorized inviter for manual sharing.
- No email/SMS provider is configured. Do not claim that invitations are delivered automatically.
- Acceptance is exposed at POST /api/v1/invitations/accept. It requires a verified OIDC email claim matching the invitation and atomically creates the membership and branch assignments, marks the invitation accepted, and writes an audit event. Expired invitations are rejected; persisting an expired status is a separate committed lifecycle operation.
- Migration draft `005_member_invitations.sql` has not been applied to a live database.


## Local-first product architecture decision

The current product baseline is local-first: Android Room and web/PWA IndexedDB are independent local data stores. Google Drive is encrypted backup/restore storage only. GitHub Pages serves static assets; there is no selected hosted API or cloud database.

This FastAPI/PostgreSQL backend remains an optional future self-hosted/LAN foundation. Its OIDC/JWKS bearer-token verifier is not a complete login/session lifecycle and is not connected to the local-only production client. Do not claim central sessions, refresh-token rotation, remote logout, OTP, or cross-device live synchronization. See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md.
