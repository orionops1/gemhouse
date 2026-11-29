# Gemhouse architecture

## Purpose

Gemhouse is a private, multi-device inventory workspace for gemstone and jewellery operations. It is designed for use online through Vercel, with persistent records in PostgreSQL rather than browser-local storage.

## Application stack

- Next.js App Router and TypeScript
- Vercel hosting and GitHub-based deployments
- PostgreSQL through the team's Neon Vercel Marketplace integration
- Drizzle ORM and the Neon serverless HTTP driver
- Better Auth for email/password authentication and session management
- Zod for input validation

## Request flow

1. Vercel serves the Next.js application.
2. Better Auth reads and validates the signed-in user's session.
3. Inventory API routes scope database queries to the authenticated user.
4. Drizzle reads and writes inventory records in PostgreSQL.
5. Stock movement records will form the traceable ledger for purchases, sales, transfers, returns, and adjustments.

## Access control

- All private workspace data is accessible only to the single owner account through an authenticated session.
- Every inventory item, contact, order, document and movement is scoped to the owner ID.
- Initial account creation is restricted to the first owner account; additional sign-ups, staff accounts and invitations are disabled.
- Customer order tracking is the only unauthenticated view, using a separate high-entropy link for exactly one order and exposing only customer-visible progress.
- Secrets and database credentials are supplied through Vercel environment variables and are not stored in Git.
- The architecture remains separable for a future commercial edition, but multi-user and tenant management are intentionally out of scope now.

## Deployment

The GitHub repository `orionops1/gemhouse` is linked to the Vercel project `gemhouse`. The production branch is `main`. Feature branches matching `feature/**` are excluded from Vercel deployments; merging the complete feature set into `main` triggers a single production deployment.

## First release

The first release establishes the dashboard, owner authentication flow, inventory listing and creation, ownership labels, setup/health endpoints, and the first schema for stock movements and contacts.

The private operating modules include stock movements, contacts, purchases, sales, service billing (quotations, invoices, partial payments, receipts), customer orders, WhatsApp updates, valuations, reports and a read-only customer tracking page. Prioritise owner-only operational depth; do not introduce staff accounts, subscriptions or customer logins in the personal edition.
