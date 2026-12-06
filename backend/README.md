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

On Android, these commands may be run in a compatible Python environment, but the recommended workflow is GitHub Codespaces or another browser-based development environment if local package compilation is difficult.

## Endpoints
- `GET /health/live`: process liveness only.
- `GET /health/ready`: fails closed until database connectivity and the configured authentication boundary are ready. It currently remains HTTP 503; no production readiness is claimed.
- `GET /api/v1`: API foundation metadata.
- `GET /api/v1/me`: returns only the subject and issuer from a cryptographically verified OIDC bearer token. It does not establish company membership, branch access, or a business role.
- `POST /api/v1/companies/register`: requires a verified OIDC bearer token and a validated company/first-branch payload. It provisions the internal identity, then creates a pending company, active Owner membership, and first active branch. Returns identifiers and the pending status.

## Company onboarding API
Example request body:

```json
{
  "company_name": "Sri Devi Metals & Furniture",
  "gstin": null,
  "first_branch_name": "Kallakurichi",
  "first_branch_code": "MAIN"
}
```

The endpoint never accepts a user ID or role from the request. Identity issuer/subject come only from the verified bearer token. The identity mapping and company creation currently run in separate database transactions: if company creation fails, the verified internal identity remains provisioned and can safely retry registration. A successful response means the company is pending review, not approved for billing or other business operations.

## Trusted identity provisioning
- `app/identity_provisioning.py` creates an internal `app_users` record and its `auth_identities` mapping from a cryptographically verified OIDC issuer/subject pair.
- Repeated provisioning of the same active identity returns the same internal user. Disabled internal users and unique-identity conflicts fail closed.
- This service must be called only by the trusted server-side authentication lifecycle after token verification. It must never accept arbitrary client-supplied issuer/subject values.
- Profile claims are intentionally not copied into user records yet; verified email/profile synchronization needs a separate explicit policy.

## Company registration service
- `app/company_registration.py` creates a pending company, active Owner membership, and first active branch in one database transaction.
- An unmapped identity is rejected. Any insert failure rolls back the company/membership/branch transaction.
- Approval and activation workflows are not implemented. Do not treat a pending company as approved for billing operations.
- Automated tests use fake transactions/cursors and API dependency overrides. No live PostgreSQL integration test has run because no database provider is configured.

## Authorization foundation
- `app/authorization.py` defines the initial business roles, permissions, active-membership guard, and branch-scope guard.
- The Owner has company-wide branch scope. Admin, Manager, Accountant, Billing Staff, and Stock Manager are limited to explicitly assigned branches.
- These are authorization primitives only; they are not yet connected to a database membership lookup or business API. Never trust role or branch IDs supplied by a client or token claims.

## Authentication boundary
The identity endpoint requires server configuration for the OIDC JWKS URL, issuer, and audience. Tokens are verified using RS256 and required standard claims. No live identity provider is configured, and Google sign-in, mobile OTP, account linking, 2FA enrollment, and session management are not implemented.

## Safety boundary
No production database is configured. The migration is a draft and has not been applied. Company registration, membership provisioning, branch authorization, and business-data endpoints are not production-ready. No secrets belong in this repository.
