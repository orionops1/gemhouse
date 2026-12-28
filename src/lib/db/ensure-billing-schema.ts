import { neon } from "@neondatabase/serverless";

let schemaReady = false;
let pendingEnsure: Promise<boolean> | null = null;

/**
 * Ensures migrations 0009_billing_pricing_and_items.sql and 0010_optional_customer.sql
 * are applied on existing PostgreSQL databases before querying the newer billing columns
 * or inserting bills without a customer.
 *
 * Uses a fast information_schema check first and caches success per server process.
 */
export async function ensureBillingSchema(): Promise<boolean> {
  if (schemaReady) return true;
  if (pendingEnsure) return pendingEnsure;

  pendingEnsure = (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) return false;

    const sql = neon(url);

    const existingCols = (await sql`
      SELECT table_name, column_name, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'billing_documents' AND column_name IN ('customer_id', 'gross_subtotal', 'total_line_discount', 'discount_type', 'discount_value'))
          OR
          (table_name = 'billing_lines' AND column_name IN ('item_id', 'original_unit_price', 'discount_type', 'discount_value', 'discount_amount'))
        )
    `) as Array<{ table_name: string; column_name: string; is_nullable: string }>;

    const hasDocCol = (name: string) =>
      existingCols.some((c) => c.table_name === "billing_documents" && c.column_name === name);
    const hasLineCol = (name: string) =>
      existingCols.some((c) => c.table_name === "billing_lines" && c.column_name === name);
    const customerCol = existingCols.find(
      (c) => c.table_name === "billing_documents" && c.column_name === "customer_id"
    );

    const needsDocCols =
      !hasDocCol("gross_subtotal") ||
      !hasDocCol("total_line_discount") ||
      !hasDocCol("discount_type") ||
      !hasDocCol("discount_value");

    const needsLineCols =
      !hasLineCol("item_id") ||
      !hasLineCol("original_unit_price") ||
      !hasLineCol("discount_type") ||
      !hasLineCol("discount_value") ||
      !hasLineCol("discount_amount");

    const needsOptionalCustomer = Boolean(customerCol && customerCol.is_nullable === "NO");

    if (needsDocCols) {
      await sql`
        ALTER TABLE "billing_documents"
          ADD COLUMN IF NOT EXISTS "gross_subtotal" numeric(16, 2),
          ADD COLUMN IF NOT EXISTS "total_line_discount" numeric(16, 2) NOT NULL DEFAULT '0',
          ADD COLUMN IF NOT EXISTS "discount_type" text NOT NULL DEFAULT 'fixed',
          ADD COLUMN IF NOT EXISTS "discount_value" numeric(16, 2) NOT NULL DEFAULT '0'
      `;
      await sql`
        UPDATE "billing_documents"
        SET "gross_subtotal" = "subtotal",
            "discount_value" = "discount"
        WHERE "gross_subtotal" IS NULL
      `;
    }

    if (needsLineCols) {
      await sql`
        ALTER TABLE "billing_lines"
          ADD COLUMN IF NOT EXISTS "item_id" uuid REFERENCES "inventory_items"("id") ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS "original_unit_price" numeric(16, 2),
          ADD COLUMN IF NOT EXISTS "discount_type" text NOT NULL DEFAULT 'none',
          ADD COLUMN IF NOT EXISTS "discount_value" numeric(16, 2) NOT NULL DEFAULT '0',
          ADD COLUMN IF NOT EXISTS "discount_amount" numeric(16, 2) NOT NULL DEFAULT '0'
      `;
      await sql`
        UPDATE "billing_lines"
        SET "original_unit_price" = "unit_price"
        WHERE "original_unit_price" IS NULL
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS "billing_lines_item_idx" ON "billing_lines" ("item_id")
      `;
    }

    if (needsOptionalCustomer) {
      await sql`ALTER TABLE "billing_documents" ALTER COLUMN "customer_id" DROP NOT NULL`;
      await sql`ALTER TABLE "billing_documents" DROP CONSTRAINT IF EXISTS "billing_documents_customer_id_contacts_id_fk"`;
      await sql`
        ALTER TABLE "billing_documents"
          ADD CONSTRAINT "billing_documents_customer_id_contacts_id_fk"
          FOREIGN KEY ("customer_id") REFERENCES "contacts"("id") ON DELETE SET NULL
      `;
    }

    if (needsDocCols || needsLineCols) {
      await sql`ALTER TABLE "business_settings" ALTER COLUMN "business_name" SET DEFAULT 'Disanayake Gem Studio'`;
    }

    schemaReady = true;
    return true;
  })().catch((error) => {
    console.error("Failed to ensure billing schema:", error);
    return false;
  }).finally(() => {
    pendingEnsure = null;
  });

  return pendingEnsure;
}
