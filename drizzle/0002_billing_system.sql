CREATE TABLE IF NOT EXISTS "billing_documents" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "customer_id" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE RESTRICT,
 "customer_order_id" uuid REFERENCES "customer_orders"("id") ON DELETE SET NULL,
 "document_number" text NOT NULL,"document_type" text NOT NULL,
 "status" text DEFAULT 'issued' NOT NULL,
 "issue_date" date NOT NULL,"due_date" date,
 "currency" text DEFAULT 'LKR' NOT NULL,
 "exchange_rate_to_lkr" numeric(14,6) DEFAULT '1' NOT NULL,
 "subtotal" numeric(16,2) NOT NULL,"discount" numeric(16,2) DEFAULT '0' NOT NULL,
 "tax_rate" numeric(7,3) DEFAULT '0' NOT NULL,"tax_amount" numeric(16,2) DEFAULT '0' NOT NULL,
 "total" numeric(16,2) NOT NULL,"amount_paid" numeric(16,2) DEFAULT '0' NOT NULL,
 "converted_to_invoice_number" text,"terms" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "billing_documents_user_number_unique" ON "billing_documents" ("user_id","document_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_documents_user_type_status_idx" ON "billing_documents" ("user_id","document_type","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_documents_user_due_idx" ON "billing_documents" ("user_id","due_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_documents_user_order_idx" ON "billing_documents" ("user_id","customer_order_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "billing_lines" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "document_id" uuid NOT NULL REFERENCES "billing_documents"("id") ON DELETE CASCADE,
 "line_type" text DEFAULT 'service' NOT NULL,"description" text NOT NULL,
 "quantity" numeric(12,3) DEFAULT '1' NOT NULL,"unit" text DEFAULT 'service' NOT NULL,
 "unit_price" numeric(16,2) NOT NULL,"line_total" numeric(16,2) NOT NULL,
 "notes" text,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_lines_user_document_idx" ON "billing_lines" ("user_id","document_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "billing_payments" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "document_id" uuid NOT NULL REFERENCES "billing_documents"("id") ON DELETE CASCADE,
 "receipt_number" text NOT NULL,"amount" numeric(16,2) NOT NULL,
 "currency" text DEFAULT 'LKR' NOT NULL,"paid_at" date NOT NULL,
 "payment_method" text DEFAULT 'cash' NOT NULL,
 "reference" text,"notes" text,
 "is_opening_balance" boolean DEFAULT false NOT NULL,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "billing_payments_user_receipt_unique" ON "billing_payments" ("user_id","receipt_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_payments_user_document_idx" ON "billing_payments" ("user_id","document_id","paid_at");
