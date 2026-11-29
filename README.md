# Gemhouse

A private, web-based gemstone and jewellery inventory management system for the Sri Lankan gem and jewellery trade.

## Product scope

Gemhouse manages individual gemstones, gemstone parcels, finished jewellery, precious metals, tools, and workshop materials. It distinguishes business-owned stock from customer-owned and consignment items.

## Current foundation

- Responsive Next.js dashboard
- Owner sign-up and email/password sign-in
- Protected inventory list and create API
- SKU uniqueness per workspace
- Gemstone attributes, quantity, ownership, storage location, and LKR acquisition/asking price fields
- Initial PostgreSQL schema for authentication, inventory, contacts, and stock movements
- Vercel deployment connected to GitHub

## Stack

- Next.js App Router + TypeScript
- PostgreSQL via Neon on Vercel Marketplace
- Drizzle ORM
- Better Auth
- Vercel hosting and GitHub Actions through the native Git connection

## Setup

1. Connect a Neon PostgreSQL database to the Gemhouse Vercel project.
2. Confirm the `DATABASE_URL` environment variable is available in production, preview, and development.
3. Generate and set `BETTER_AUTH_SECRET` in Vercel.
4. Apply the SQL migration in `drizzle/0000_initial.sql`.
5. Open the deployment and create the first owner account.

See [docs/architecture.md](docs/architecture.md) and [docs/data-model.md](docs/data-model.md).

## Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and provide the environment variables from the connected Vercel project.
