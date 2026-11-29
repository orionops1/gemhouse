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

## Billing and customer payments

The Billing workspace is the combined register for product invoices and service quotations/invoices. Product sales are created in Sales so inventory and Cashbook entries are recorded once, then appear in Billing for customer details, printing, collections and receipts. Service invoices cover cutting, heat treatment, repairs, resizing, valuation and jewellery work. Linked service-order deposits are carried into the first invoice. New payments are added to the Cashbook automatically.

See [docs/billing-system.md](docs/billing-system.md) for the billing workflow and document rules.

## Setup

1. Connect a Neon PostgreSQL database to the Gemhouse Vercel project.
2. Confirm the `DATABASE_URL` environment variable is available in production, preview, and development.
3. Generate and set `BETTER_AUTH_SECRET` in Vercel.
4. Deploy to Vercel; the production build applies the versioned database migrations.
5. Open the deployment and create the first owner account with the private setup key.

See [docs/architecture.md](docs/architecture.md) and [docs/data-model.md](docs/data-model.md).

## Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and provide the environment variables from the connected Vercel project.


## Customer orders and WhatsApp

The owner-only order workspace records gem cutting, heat treatment, jewellery orders, repairs and other services. Customers can receive individual read-only order tracking links. WhatsApp updates can be prepared for manual sending or sent through the Meta Cloud API with an approved utility template; both require recorded customer consent. Feature branches under `feature/**` are configured not to create Vercel preview deployments, so grouped changes can be merged into `main` in one production release.

See [docs/customer-orders-whatsapp.md](docs/customer-orders-whatsapp.md) for Vercel environment variables, template setup, expiry/revocation behaviour and privacy boundaries.
