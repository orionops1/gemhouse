ALTER TABLE "business_settings" ALTER COLUMN "business_name" SET DEFAULT 'Disanayake Gem Studio';
--> statement-breakpoint
ALTER TABLE "billing_documents"
  ADD COLUMN IF NOT EXISTS "gross_subtotal" numeric(16, 2),
  ADD COLUMN IF NOT EXISTS "total_line_discount" numeric(16, 2) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS "discount_type" text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS "discount_value" numeric(16, 2) NOT NULL DEFAULT '0';
--> statement-breakpoint
ALTER TABLE "billing_lines"
  ADD COLUMN IF NOT EXISTS "item_id" uuid REFERENCES "inventory_items"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "original_unit_price" numeric(16, 2),
  ADD COLUMN IF NOT EXISTS "discount_type" text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS "discount_value" numeric(16, 2) NOT NULL DEFAULT '0',
  ADD COLUMN IF NOT EXISTS "discount_amount" numeric(16, 2) NOT NULL DEFAULT '0';
--> statement-breakpoint
UPDATE "billing_documents"
  SET "gross_subtotal" = "subtotal",
      "discount_value" = "discount"
  WHERE "gross_subtotal" IS NULL;
--> statement-breakpoint
UPDATE "billing_lines"
  SET "original_unit_price" = "unit_price"
  WHERE "original_unit_price" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_lines_item_idx" ON "billing_lines" ("item_id");
