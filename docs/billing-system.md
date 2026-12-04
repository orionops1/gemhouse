# Gemhouse billing

## Scope

The Billing workspace is the combined customer invoice register. Product invoices for gemstones, gem parcels, bracelets, finished jewellery and other tracked stock are created in Sales, which remains the source of truth for inventory deductions and sale revenue. Those product invoices then appear in Billing for customer details, printing, balance tracking, payment history and receipts. Quick bills and quotations are created directly in Billing using manually entered descriptions, quantities, units and prices. They can cover non-stock goods, gem-related charges, labour, services, appraisals, repairs or other agreed amounts. Quick bills do not need an inventory record and never create stock movements or reduce inventory. The two workflows share the customer billing register without duplicating stock deductions or Cashbook income entries.

A quotation is a customer-facing offer. Converting it creates a new invoice and retains the accepted quotation for reference. A quick bill can record an amount received at issue time; the system creates a numbered receipt and a Cashbook income entry in the same database transaction. Any remaining balance can be collected later. An invoice can have one or more payments and receipts. Product-sale receipts are stored against the sale record; manual-bill receipts are stored against the billing document. Supplier purchase payments are stored against the purchase and produce printable payment vouchers. Balances are calculated from the invoice total less recorded payments; a past-due invoice with a balance is shown as overdue. Sales tax is user-entered and defaults to zero; only the tax rate applicable to the business should be entered.

## Customer-order linkage

A quotation or invoice can be linked to an existing customer order. The document total is copied to the service-order quoted value. The first invoice for an order carries forward the deposit already recorded on that order as an opening payment, with a clearly labelled receipt record. This opening balance is not re-added to the Cashbook because the earlier customer-order deposit may already have been recorded there manually.

Only one active service invoice can be linked to an order. Further instalments are recorded as payments against that invoice. New payments update the service order's paid-to-date amount and create one Cashbook income entry.

## Tax, currency and records

The user enters any applicable tax rate and discount. Gemhouse does not infer tax registration, exemptions, or statutory tax rates. Use the rate applicable to the business after confirming it with an accountant or the relevant authority.

Each document records its currency and exchange rate to LKR. Payment receipts use the invoice currency and are separately numbered. Documents and payments are owner-only and audit logged. The owner-only Business settings page stores the trading name, registered name, business and tax registration identifiers, address, contact details and invoice footer used on printed documents. Voided documents remain in the register; paid invoices cannot be voided.

## Customer sharing

Print / Save PDF produces a customer document or receipt. The WhatsApp action prepares a message with the document number, total, due date and invoice balance where applicable. It opens WhatsApp for the owner to review and send; it does not send automatically.

The existing read-only customer order tracking page remains a progress tracker. It does not expose quotations, invoices, deposits, or balances.


## Voids, returns and refunds

Voiding a sale or purchase reverses the corresponding inventory movement only when the goods are physically returned. A void does not imply that money was refunded. Existing receipts and payment totals remain as historical records. Record an actual customer refund as a Cashbook expense, or a supplier refund as a Cashbook income, only when the money changes hands; include the original invoice or purchase reference. This avoids creating a fictional cash movement when a document is cancelled but a refund is still pending or settled by credit.

A full return, partial return, damaged-goods decision, supplier credit and customer refund are distinct business events. The current void action is a full stock reversal; a dedicated return/credit-note workflow remains part of the next operational-integrity phase.
