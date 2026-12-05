# Backend Provider Comparison — JayaKumar Bill

**Review date:** 2026-12-05  
**Status:** Research comparison; no provider selected and no account created.  
**Branch policy:** `main` only.

## 1. Requirements that matter most

JayaKumar Bill needs relational transactions, multi-company isolation, branch-level permissions, a shared API for Android and web/PWA, reliable backups, and an offline sync service. A free tier is useful for a synthetic proof-of-concept, but it is not automatically suitable for live billing or accounting.

## 2. Current provider comparison

| Provider | Current free-tier facts from official sources | Strength for this project | Important limitation |
|---|---|---|---|
| Supabase | $0; 500 MB database, 1 GB file storage, 5 GB egress, 50,000 MAU; free projects pause after one week of inactivity | PostgreSQL plus integrated Auth, Storage, APIs, and database Row Level Security make a small tenant-isolation PoC straightforward | No automatic backups on Free; project pausing; small quotas; production reliability requires paid plan and separate recovery design |
| Neon | Free plan announcement (Oct 2, 2026): 1 GB storage/project, 100 CU-hours/project/month, up to 2 CU autoscaling, 10 branches, 6-hour instant restore; Managed Better Auth up to 60,000 MAU and 5 GB object storage are also announced | PostgreSQL-focused option; generous experiment/project capacity; useful when the team wants to own more of the API/application layer | It is not automatically a full Supabase replacement; verify current product availability, authentication features, backup/restore guarantees, and regional requirements before relying on it |
| Render | Free web services spin down after 15 minutes idle; free Postgres is 1 GB and expires after 30 days | Can preview a backend service and test deployment mechanics | Official docs explicitly say free instances are not for production; database expiry makes it unsuitable for retaining PoC or business data without paid upgrade/export |

## 3. Recommendation

### For a synthetic security-first PoC: Supabase is the first candidate to test

Reason:
- PostgreSQL fits financial and inventory relationships.
- Integrated authentication and database RLS reduce the number of moving parts in the first isolation test.
- A small two-company test can be run without committing to a production subscription.

This is a **PoC recommendation only**, not final production vendor approval.

### Keep Neon as the second candidate

Neon's announced Free plan is attractive for PostgreSQL experimentation. It may be a better fit if we choose to build and operate more of the backend ourselves. Before selecting it, validate the current auth offering, function runtime, data access controls, backup/restore semantics, and operational pricing in a disposable test.

### Do not use Render Free Postgres for retained project data

Its official documentation states that Free Postgres expires 30 days after creation. It can be used for a short throwaway demo only, not for our persistent PoC data or any business records.

## 4. What must be tested before provider approval

1. Create only fictional Company A and Company B records.
2. Verify RLS/authorization blocks cross-company reads and writes.
3. Verify branch-restricted access.
4. Verify a server-side transaction can atomically write an invoice test record and journal test rows.
5. Verify duplicate idempotency keys cannot duplicate a transaction.
6. Export and restore synthetic data into a clean environment.
7. Measure actual cold-start/idle behavior, request latency, and free-tier quotas.
8. Confirm data region, privacy terms, deletion/export behavior, and service status.
9. Confirm a migration path to standard PostgreSQL without vendor-specific business logic.

## 5. Costs and service boundaries

- SMS OTP is not free by default. Firebase pricing states Phone Auth is billed per SMS sent.
- Firebase Cloud Messaging is listed as no-cost, but that does not cover WhatsApp Business messages or SMS.
- Google Play Console registration has a separate fee if/when a Play Store release is approved.
- Production needs a budget for always-on compute, database, backups, storage, domain, messaging, monitoring, and support.
- No paid account or plan should be started without explicit user approval.

## 6. Decision status

- **PoC first candidate:** Supabase Free, using synthetic data only, subject to user approval before account/project creation.
- **Alternative:** Neon Free, pending feature and operational verification.
- **Not recommended for retained data:** Render Free Postgres.
- **Production selection:** Open; decide only after PoC results, backup restore test, security review, and a realistic monthly cost estimate.

## 7. Official sources

- Supabase pricing: https://supabase.com/pricing
- Supabase free-project pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase billing details: https://supabase.com/docs/guides/platform/billing-on-supabase
- Neon Free plan update, Oct 2, 2026: https://neon.com/blog/neon-free-plan-1-gb-per-project
- Render free service limits: https://render.com/docs/free
- Firebase pricing / Phone Auth SMS: https://firebase.google.com/pricing/
- Firebase Cloud Messaging: https://firebase.google.com/products/cloud-messaging

**Gate:** This comparison does not authorize account creation, paid usage, public deployment, or production data migration.
