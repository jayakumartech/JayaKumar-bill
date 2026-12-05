# JayaKumar Bill

**Professional Business Management & Billing Platform**

JayaKumar Bill is planned as a free-to-use, offline-first, multi-company business platform for Android, web, and installable PWA.

## Project status

- Requirements gathering: consolidated baseline documented
- Technical architecture: design stage
- Database schema: design stage
- Application code: not started
- Production deployment: not configured

This repository currently stores the approved project documentation. No application framework or backend provider has been selected yet.

## Documentation

- [Master Requirements](docs/PROJECT_MASTER_BLUEPRINT.md)
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Open Decisions and Risks](docs/DECISIONS_AND_OPEN_ITEMS.md)

## Product principles

1. Mobile-first and accessible on Android.
2. Offline-first billing and inventory with reliable synchronization.
3. Strict tenant isolation between companies and branch-scoped permissions.
4. Accurate, auditable sales, purchase, inventory, GST, and accounting records.
5. Tamil and English user interfaces.
6. Free for all users for the initial release; avoid hard-coding subscription assumptions.
7. Production quality: automated tests, backups, monitoring, and documented recovery.

## Important

A free product does not mean infrastructure and third-party services are guaranteed to be free. Hosting, database capacity, OTP, WhatsApp, push delivery, Google Play distribution, and storage may have provider costs or limits. These must be evaluated before implementation.
