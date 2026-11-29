CREATE TABLE IF NOT EXISTS "purchase_payments" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "purchase_id" uuid NOT NULL REFERENCES "purchases"("id") ON DELETE CASCADE,
 "receipt_number" text NOT NULL,
 "amount" numeric(16,2) NOT NULL,
 "currency" text DEFAULT 'LKR' NOT NULL,
 "paid_at" date NOT NULL,
 "payment_method" text DEFAULT 'cash' NOT NULL,
 "reference" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "purchase_payments_user_receipt_unique" ON "purchase_payments" ("user_id","receipt_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_payments_user_purchase_idx" ON "purchase_payments" ("user_id","purchase_id","paid_at");
