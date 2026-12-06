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

## Authorization foundation
- `app/authorization.py` defines the initial business roles, permissions, active-membership guard, and branch-scope guard.
- The Owner has company-wide branch scope. Admin, Manager, Accountant, Billing Staff, and Stock Manager are limited to explicitly assigned branches.
- Permission checks fail closed. Unknown roles are rejected.
- These are tested authorization primitives only. They are not connected to an identity-to-membership lookup or database, and no business API currently calls them. Do not trust role or branch IDs supplied by a client or token claims; construct `AccessContext` only from trusted server-side membership records.
- Custom roles are not enabled yet.

## Authentication boundary
The current identity endpoint requires server configuration for the OIDC JWKS URL, issuer, and audience. Tokens are verified using RS256 and required standard claims. No live identity provider is configured in this repository, and this code does not yet implement Google sign-in, mobile OTP, account linking, 2FA enrollment, or session management.

## Safety boundary
Company registration, membership provisioning, branch authorization, and business-data endpoints remain disabled. A verified identity is not authorization to access a company. Do not treat this foundation as a production-ready billing service. No secrets belong in this repository.
