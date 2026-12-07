# JayaKumar Bill

A mobile-first, multi-company billing, inventory, and business-management platform.

## Documentation

**All project documentation is consolidated into one master file:**

[Open PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)

This is the single source of truth for product requirements, architecture, database design, security, offline sync, API contracts, backend evaluation, proof-of-concept review, implementation roadmap, and unresolved decisions.

The original topic files remain in `docs/` for traceability. New documentation updates should normally be made in `PROJECT_DOCUMENTATION.md`, not split into many small files.

## Repository status

- Specification and proof-of-concept planning: in progress.
- SQL proof-of-concept files: drafted; not executed against a live database.
- Backend provider: not finalized.
- Authentication, APIs, Android app, website/PWA: not implemented.
- Production deployment: not started.

## Implemented backend foundation (not yet connected to a live database)\n\n- Verified-identity company registration and platform approval primitives.\n- Server-resolved company access context and fail-closed role/branch authorization.\n- Audited branch create/deactivate endpoints; the final active branch cannot be deactivated.\n- Owner/Admin-only member directory with role, membership status, and active branch assignments.\n- Audited member role and branch assignment updates; server-side Owner/Admin policy.\n- PostgreSQL migrations remain drafts; no database, live authentication provider, invitations, OTP, or member editing workflow is configured.\n\n## Development principles

- One repository; use the `main` branch.
- Mobile-first workflow; Android phone-friendly development.
- Secure company/tenant isolation and server-side permissions.
- Offline-first sync with safe conflict handling.
- Financial and stock records require auditability; no unsafe hard deletes.
