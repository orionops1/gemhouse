# Gemhouse system review — 4 December 2026

## Purpose and scope

This review examined the current repository implementation, database schema, owner authentication and the main operational flows for inventory, purchases, sales, customer billing, payments, cashbook, jewellery components, processing, certificates, reporting and backups. It is a source-code review, not a live-data audit or a substitute for transaction testing against the owner's business records.

## Architecture observed

- Next.js App Router and TypeScript, hosted on Vercel.
- PostgreSQL through Neon and Drizzle ORM.
- Better Auth email/password sessions.
- Owner-scoped business records; one private owner account is the intended current operating model.
- Transactional writes use a Neon WebSocket database pool where stock, payments, document sequences and audit events must be committed together.
- Private uploads use Vercel Blob.
- Sri Lanka business dates are derived in the Asia/Colombo timezone.

The current architecture is appropriate for the private owner-operated application. There is no reason to introduce microservices, tenant management or staff roles at this stage.

## Existing operational capabilities

The repository already contains:
- Specimen and parcel inventory, jewellery, metals, tools and workshop materials.
- Business/customer/consignment ownership labels and stock movement history.
- Purchases, weighted-average acquisition cost updates and supplier payment receipts.
- Product sales, parcel-weight allocation and customer payment receipts.
- Manual no-stock quick bills, quotations, service invoices and subsequent collections.
- Cashbook income/expense entries, contacts and customer/supplier ledgers.
- Gemology observations, valuation history, attachments and gemstone dossiers.
- Processing jobs and cutting-output links.
- Customer order tracking links and consent-controlled WhatsApp update workflows.
- Gem certificate documents with public QR verification.
- Dashboard, reports, settings, activity records and JSON backup export.

These features form a useful operating foundation. They should not yet be described as a fully reconciled accounting system or as having complete return, jewellery assembly or recovery workflows.

## Integrity hardening included in this release

### 1. Voiding a document is not a cash refund

The previous sale and purchase void endpoints created Cashbook entries equal to the total amount paid, regardless of whether the customer had actually been refunded or the supplier had actually returned the money. This could fabricate cash movement.

The revised void behavior reverses the document/stock state but does not create an assumed refund. The payment history remains visible for review. Record a customer refund as a Cashbook expense only when the money is actually paid; record a supplier refund as Cashbook income only when the money is actually received. Keep the original document reference in that entry.

The current void action remains a full stock reversal and requires the goods to be physically returned. It now refuses to reverse an item when later stock movements exist after the original sale/purchase movement, rather than silently adding stock back into a later custody/cost history. It is not a substitute for partial returns, exchanges, supplier credit notes, customer credit notes or refund settlement workflows.

### 2. Jewellery component gemstone custody

A linked individual gemstone is now automatically reserved when mounted into a jewellery inventory record. The same linked gemstone cannot be mounted in a second piece, and an item that is not an available individual gemstone cannot be selected as a linked component.

When the component is unmounted, Gemhouse releases it back to available stock only when the mount-generated reservation is still present and no other mount remains. Manual reservations are not automatically released. The Sales API also rejects a standalone sale of a gemstone while that gemstone is linked to a jewellery piece. Archiving either the linked gemstone or a jewellery item that still has mounted components is blocked until the composition is resolved.

The current jewellery component model is still not a complete bill of materials or assembly/disassembly engine. Selling a finished jewellery piece does not yet automatically consume all linked component stock, roll component cost into the jewellery asset or preserve a full assembly-cost ledger. Treat full component accounting as a priority follow-up.

### 3. Issued certificate retention

Issued certificate rows can no longer be permanently deleted through the certificate API or the certificate workspace. Public QR verification can be disabled, and that action is now audit logged. This is safer than deleting a report that may already have been printed or shared.

A full certificate lifecycle is still needed: draft, reviewed, issued, corrected, reissued, withdrawn, with immutable issued snapshots and reasoned revision history. Disabling QR verification is not itself a formal certificate-revision workflow.

### 4. Mounted gemstone sale protection

The product-sales API now rejects a linked loose gemstone if it is still mounted in a jewellery record. The Sales UI explains that it must first be unmounted from the jewellery dossier before it can be sold separately.

## Remaining work — prioritised

### Priority 0: Protect stock and transaction history

1. Implement dedicated customer returns and supplier returns, supporting partial quantities and parcel carat weights, physical inspection, restock/quarantine/scrap decisions, credit notes and separately recorded refunds.
2. Expand the new later-movement guard into explicit return/correction workflows. Current sale/purchase voids now refuse reversal when stock history has advanced after the original movement; partial returns, adjustments and supplier/customer credits still need dedicated records.
3. Correct purchase-void cost basis. Purchases currently update a weighted-average cost, but voiding a purchase reverses quantity without a complete prior-cost snapshot. Add the necessary acquisition-cost layers or snapshots before relying on purchase reversal for historical margin accuracy.
4. Build proper jewellery assembly and disassembly with exact component identity, custody state, component-cost allocation, finished-item cost roll-up, rework, sale, return and audit history.
5. Add automated business-rule tests for concurrent sales, parcel partial sales, purchase cost, order deposits, receipts, voids, mounting/unmounting and returns.

### Priority 1: Finance and recovery

1. Add a chart of accounts and double-entry journal engine. Sales, purchases, manual invoices, receipts, refunds, expenses and stock adjustments should post balanced entries.
2. Add cash and bank accounts, opening balances, transfers, statements and reconciliation. A net Cashbook movement must not be presented as a bank balance.
3. Add trial balance, profit and loss, balance sheet, receivables/payables ageing and auditable inventory valuation reports.
4. Complete backup and recovery. The current JSON backup includes database records and attachment metadata, but not the private Blob file contents. Add a complete private-file manifest/export and a carefully guarded restore workflow; then prove restoration from a separate backup.

### Priority 2: Inventory and point of sale

1. Replace fixed 1,000-record fetches with pagination and server-side search/filtering on inventory, contacts, stock movements, purchases, sales and orders.
2. Link movements to structured location IDs instead of relying on free-text location values.
3. Add barcode/QR item labels, stocktaking sessions, count variances and reconciled adjustments.
4. Build a dedicated POS cart with fast SKU search, multiple line items, split tender, cash tender/change, park/resume, return/exchange and printer-friendly receipts.

### Priority 3: Gemology, processing and certificates

1. Link processing-job costs to actual supplier/labour payments and document currency/exchange rates; retain custody and result-stone traceability.
2. Add certificate review and revision workflow with immutable issued report snapshots and explicit withdrawal reasons.
3. Keep valuation basis, currency, date, method and confidence separate; clearly distinguish acquisition cost, asking price and market/resale/insurance valuations.

## Validation limits

The Vercel production build and type-check validate compilation and route generation, not every owner-authenticated transaction. No automated test suite was present in the repository at the time of this review. The fixes in this release have not been exercised against the owner's live transaction data. Before routine use, test them using small, clearly identifiable test records and verify both the inventory movement history and Cashbook after each operation.

## Operating rule

Do not treat a document void as proof of a refund, a mounted-stone note as a complete jewellery assembly ledger, or a Cashbook total as a reconciled bank balance. Preserve the underlying history and record real-world custody and cash movements as separate events.
