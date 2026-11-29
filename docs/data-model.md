# Gemhouse initial data model

## Authentication

Better Auth uses the `user`, `session`, `account`, and `verification` tables. All business records reference the authenticated user's ID.

## Inventory items

The initial inventory table supports:

- Individual gemstones
- Gemstone parcels
- Finished jewellery
- Precious metals
- Tools
- Workshop materials

Each item can record its SKU, name, category, gemstone species, variety, colour, treatment, cut or shape, carat weight, quantity, unit, ownership, owner/consignor, storage location, acquisition cost, asking price, status, and notes.

## Ownership classification

- `business`: stock owned by the business
- `customer`: a customer's property held by the business
- `consignment`: stock held for another owner under a consignment arrangement

Customer-owned and consignment stock must remain distinguishable from the business's own stock and must not be treated as business-owned assets in valuation summaries.

## Stock movements

The `stock_movements` table is the foundation for the audit trail. A movement references an item and records the movement type, signed quantity change, source and destination locations, reference number, notes, and timestamp.

Planned movement types include purchase receipt, sale, customer return, supplier return, transfer, reserve, release, and stock adjustment.

## Contacts

The `contacts` table is intended for customers, suppliers, consignors, and other business relationships. Contact records are private to the workspace owner account.

## Currency and weight

Initial financial fields are stored as LKR decimal values. Gemstone weight is stored as a decimal carat value. Quantity is kept separate from carat weight so parcels, jewellery, metals, tools, and workshop supplies can use their own units.
