# JayaKumar Bill

A mobile-first, multi-business billing and management platform.

## Current release: V0.1 — Dashboard preview

This first repository release establishes the Next.js website foundation and a responsive dashboard interface.

### Included
- Responsive desktop and mobile navigation
- Business overview dashboard
- Sales, purchases, receivables and profit summary cards (illustrative preview data)
- Sales trend visualization (illustrative)
- Quick-action entry points
- Recent transaction preview (illustrative)
- Initial language toggle control

### Not yet connected
Authentication, database, tenant isolation, billing, inventory, GST calculations, payment verification, PDF generation and live reports are not implemented in this preview. Sample figures are not real business records.

## Development

```bash
npm install
npm run dev
```

## Deployment

Import this repository into Vercel. Framework preset: Next.js. Root directory: `./`. No environment variables are required for this preview.

## Product direction

The platform is intended to become a secure multi-tenant SaaS product. Backend, authentication, database policies, payment integrations and production security must be implemented and tested before real business use.
