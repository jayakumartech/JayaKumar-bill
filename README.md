# JayaKumar Bill

A mobile-first billing, inventory, and business-management project for small businesses, designed around a **local-first** data model.

> **Development status:** Early-stage development. This repository contains a working web/PWA storage foundation and an optional FastAPI backend foundation. It is not yet a production-ready billing system.

## Project principles

- **Local-first data:** the web/PWA uses IndexedDB; the planned Android application uses a local Room database.
- **Backup, not cloud sync:** Google Drive is intended for encrypted backup and restore only. It is not a cloud database or a live synchronization service.
- **Privacy and security:** company, branch, member, and role authorization must be enforced by trusted code, not client-submitted roles or permissions.
- **No paid hosting requirement:** the baseline product is designed to work locally. The FastAPI/PostgreSQL backend is an optional future self-hosted/LAN foundation, not a required production service.

## Current implementation

### Web/PWA
- Static web/PWA shell and service-worker foundation.
- IndexedDB workspace storage with versioned data and legacy-storage migration.
- Restore-file validation work is present; encrypted backup, key recovery, and full cross-device restore workflows are not yet complete.

### Optional backend foundation
- FastAPI application with verified OIDC/JWKS bearer-token validation boundary.
- Company registration and platform approval primitives.
- Database-backed company access resolution and role/branch authorization.
- Branch lifecycle, member directory/update, and invitation creation/acceptance/revocation/directory APIs.
- PostgreSQL migrations and integration tests are exercised in CI against an ephemeral test database.

**Important limits:** no production database or live identity provider is configured. The backend is not deployed as a production service and is not connected as a required dependency of the local-first client. Google login, OTP, central sessions, remote logout, and live cross-device synchronization must not be considered implemented.

## Repository guide

- [Master project documentation](PROJECT_DOCUMENTATION.md)
- [Backend setup and API status](backend/README.md)
- [Local-first authentication and session-security decisions](docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md)
- [Web application](index.html)
- [Automated tests](tests/)

## Running checks

### Backend

Use Python 3.12 or later:

```sh
cd backend
python -m venv .venv
# Activate the virtual environment for your platform
pip install -r requirements.txt
pytest -q
```

### Web/PWA browser tests

Use Node.js 22 or later:

```sh
npm install
npx playwright install --with-deps chromium
npm run test:e2e
```

GitHub Actions contains separate backend/PostgreSQL integration checks and web/PWA browser checks. Check the latest workflow results before treating a change as verified.

## Contributing

Please open an issue to discuss substantial changes before starting implementation. Keep changes focused, include tests for behavior changes, and do not commit credentials, private customer data, production backups, or secrets.

## License

This project is licensed under the [MIT License](LICENSE).
