# JayaKumar Bill

A mobile-first, multi-business billing and management platform.

## Current release: V0.2 — Local database foundation

This first repository release establishes the Next.js website foundation and a responsive dashboard interface.

### Included
- Responsive desktop and mobile navigation
- Business overview dashboard
- Sales, purchases, receivables and profit summary cards (illustrative preview data)
- Sales trend visualization (illustrative)
- Quick-action entry points
- Recent transaction preview (illustrative)
- Initial language toggle control

### Local-first data architecture
- Native browser IndexedDB foundation in `src/lib/local-db.ts`.
- Separate local stores for shops, products, customers, suppliers, invoices, invoice items, expenses, settings and audit logs.
- Shop-scoped record queries and writes; no Supabase or cloud database connection.
- This is a data-layer foundation only. The dashboard still displays illustrative sample figures.

### Not yet connected
Google sign-in, Google Drive backup/restore, live billing, inventory screens, GST calculations, payment verification, PDF generation and live reports are not implemented yet. Sample figures are not real business records. Local data is stored in the current browser profile and is not automatically shared between devices.

## Development

```bash
npm install
npm run dev
```

## Deployment

Import this repository into Vercel. Framework preset: Next.js. Root directory: `./`. No environment variables are required for this preview.

## Product direction

The platform is intended to become a secure multi-tenant SaaS product. Backend, authentication, database policies, payment integrations and production security must be implemented and tested before real business use.
