ALTER TABLE "sales"
 ADD COLUMN IF NOT EXISTS "tax_rate" numeric(7,3) DEFAULT '0' NOT NULL;
--> statement-breakpoint
ALTER TABLE "sales"
 ADD COLUMN IF NOT EXISTS "tax_amount" numeric(16,2) DEFAULT '0' NOT NULL;
--> statement-breakpoint
ALTER TABLE "sales"
 ADD COLUMN IF NOT EXISTS "due_date" date;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "sale_payments" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "sale_id" uuid NOT NULL REFERENCES "sales"("id") ON DELETE CASCADE,
 "receipt_number" text NOT NULL,
 "amount" numeric(16,2) NOT NULL,
 "currency" text DEFAULT 'LKR' NOT NULL,
 "paid_at" date NOT NULL,
 "payment_method" text DEFAULT 'cash' NOT NULL,
 "reference" text,"notes" text,
 "is_opening_balance" boolean DEFAULT false NOT NULL,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sale_payments_user_receipt_unique" ON "sale_payments" ("user_id","receipt_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sale_payments_user_sale_idx" ON "sale_payments" ("user_id","sale_id","paid_at");
