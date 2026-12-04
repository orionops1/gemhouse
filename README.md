# Gemhouse

A private, web-based gemstone and jewellery inventory management system for the Sri Lankan gem and jewellery trade.

## Product scope

Gemhouse manages individual gemstones, gemstone parcels, finished jewellery, precious metals, tools, and workshop materials. It distinguishes business-owned stock from customer-owned and consignment items.

## Current foundation

- Owner-only dashboard, inventory dossiers, gemology observations, valuation history and private specimen files
- Specimen-level gemstone and parcel stock records, with custody, ownership, location and stock-movement history
- Purchases, sales, service orders, cutting/heat-treatment processing and result-stone traceability
- Central customer billing register for product invoices, service quotations/invoices, balances and payment receipts
- Supplier payment vouchers and customer payment receipts, linked to the Cashbook
- Owner-only business identity settings for customer-facing invoices and receipts
- Reports, private backups, customer-visible order tracking and consent-controlled WhatsApp updates
- Jewellery component reservation and release, and retained issued-certificate records with disableable public verification
- Vercel deployment connected to GitHub

## Stack

- Next.js App Router + TypeScript
- PostgreSQL via Neon on Vercel Marketplace
- Drizzle ORM
- Better Auth
- Vercel hosting and GitHub Actions through the native Git connection

## Billing and customer payments

The Billing workspace is the combined register for product invoices and service quotations/invoices. Product sales are created in Sales so inventory and Cashbook entries are recorded once, then appear in Billing for customer details, printing, collections and receipts. Service invoices cover cutting, heat treatment, repairs, resizing, valuation and jewellery work. Linked service-order advances are carried into the first invoice without double-counting Cashbook income. Supplier purchase payments and later instalments have their own numbered payment vouchers. Configure your trading/legal name, contact details, registration identifiers and invoice footer under Business settings.

See [docs/billing-system.md](docs/billing-system.md) for the billing workflow and document rules.

## Setup

1. Connect a Neon PostgreSQL database to the Gemhouse Vercel project.
2. Confirm the `DATABASE_URL` environment variable is available in production, preview, and development.
3. Generate and set `BETTER_AUTH_SECRET` in Vercel.
4. Deploy to Vercel; the production build applies the versioned database migrations.
5. Open the deployment and create the first owner account with the private setup key.

See [docs/architecture.md](docs/architecture.md), [docs/data-model.md](docs/data-model.md), and the [Gemhouse system review and prioritised roadmap](docs/system-review-2026-12-04.md).

## Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and provide the environment variables from the connected Vercel project.


## Customer orders and WhatsApp

The owner-only order workspace records gem cutting, heat treatment, jewellery orders, repairs and other services. Customers can receive individual read-only order tracking links. WhatsApp updates can be prepared for manual sending or sent through the Meta Cloud API with an approved utility template; both require recorded customer consent. Feature branches under `feature/**` are configured not to create Vercel preview deployments, so grouped changes can be merged into `main` in one production release.

See [docs/customer-orders-whatsapp.md](docs/customer-orders-whatsapp.md) for Vercel environment variables, template setup, expiry/revocation behaviour and privacy boundaries.
