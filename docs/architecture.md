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

- Inventory reads and writes require a valid session.
- Every inventory item, contact, and movement is linked to the authenticated user.
- The initial public sign-up route is restricted to the first owner account. Once the owner exists, additional public sign-ups are rejected.
- Secrets and database credentials are supplied through Vercel environment variables and are not stored in Git.

## Deployment

The GitHub repository `orionops1/gemhouse` is linked to the Vercel project `gemhouse`. The production branch is `main`. Pushing commits to that branch triggers a production deployment.

## First release

The first release establishes the dashboard, owner authentication flow, inventory listing and creation, ownership labels, setup/health endpoints, and the first schema for stock movements and contacts.

The next modules should add item editing and archival, stock movement workflows, contact management, purchase and sales documents, valuation reports, and staff roles.
