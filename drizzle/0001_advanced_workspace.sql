-- Gemhouse advanced workspace schema and customer order tracking.
ALTER TABLE "inventory_items"
  ADD COLUMN IF NOT EXISTS "form" text,
  ADD COLUMN IF NOT EXISTS "origin" text,
  ADD COLUMN IF NOT EXISTS "origin_evidence" text,
  ADD COLUMN IF NOT EXISTS "transparency" text,
  ADD COLUMN IF NOT EXISTS "clarity_grade" text,
  ADD COLUMN IF NOT EXISTS "cut_style" text,
  ADD COLUMN IF NOT EXISTS "cut_quality" text,
  ADD COLUMN IF NOT EXISTS "length_mm" numeric(8,3),
  ADD COLUMN IF NOT EXISTS "width_mm" numeric(8,3),
  ADD COLUMN IF NOT EXISTS "depth_mm" numeric(8,3),
  ADD COLUMN IF NOT EXISTS "refractive_index" text,
  ADD COLUMN IF NOT EXISTS "specific_gravity" numeric(7,4),
  ADD COLUMN IF NOT EXISTS "fluorescence" text,
  ADD COLUMN IF NOT EXISTS "pleochroism" text,
  ADD COLUMN IF NOT EXISTS "microscope_notes" text,
  ADD COLUMN IF NOT EXISTS "spectroscope_notes" text,
  ADD COLUMN IF NOT EXISTS "certificate_lab" text,
  ADD COLUMN IF NOT EXISTS "certificate_number" text,
  ADD COLUMN IF NOT EXISTS "certificate_date" date,
  ADD COLUMN IF NOT EXISTS "certificate_status" text,
  ADD COLUMN IF NOT EXISTS "barcode" text,
  ADD COLUMN IF NOT EXISTS "cost_currency" text DEFAULT 'LKR' NOT NULL,
  ADD COLUMN IF NOT EXISTS "asking_currency" text DEFAULT 'LKR' NOT NULL,
  ADD COLUMN IF NOT EXISTS "acquired_at" date;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "inventory_items_user_species_idx" ON "inventory_items" ("user_id","gemstone_species");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "inventory_items_user_certificate_idx" ON "inventory_items" ("user_id","certificate_number");
--> statement-breakpoint

ALTER TABLE "stock_movements" ADD COLUMN IF NOT EXISTS "weight_change_ct" numeric(12,3) DEFAULT '0' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contacts_user_type_idx" ON "contacts" ("user_id","contact_type");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "locations" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "code" text NOT NULL,"name" text NOT NULL,"location_type" text DEFAULT 'storage' NOT NULL,
 "parent_location_id" uuid,"is_secure" boolean DEFAULT false NOT NULL,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "locations_user_code_unique" ON "locations" ("user_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "locations_user_name_idx" ON "locations" ("user_id","name");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "item_valuations" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE CASCADE,
 "valuation_date" date NOT NULL,"basis" text DEFAULT 'market' NOT NULL,"currency" text DEFAULT 'LKR' NOT NULL,
 "amount" numeric(16,2) NOT NULL,"method" text,"confidence" text,"valuer" text,"reference" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "item_valuations_user_item_date_idx" ON "item_valuations" ("user_id","item_id","valuation_date");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "gem_tests" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE CASCADE,
 "tested_at" timestamp DEFAULT now() NOT NULL,"instrument" text NOT NULL,"method" text,"reading" text,
 "observation" text NOT NULL,"interpretation" text,"confidence" text,"report_reference" text,
 "tested_by" text DEFAULT 'Owner' NOT NULL,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gem_tests_user_item_date_idx" ON "gem_tests" ("user_id","item_id","tested_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gem_tests_user_instrument_idx" ON "gem_tests" ("user_id","instrument");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "item_attachments" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE CASCADE,
 "file_name" text NOT NULL,"file_url" text NOT NULL,"mime_type" text,"file_size" integer,
 "attachment_type" text DEFAULT 'photo' NOT NULL,"caption" text,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "item_attachments_user_item_idx" ON "item_attachments" ("user_id","item_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "processing_jobs" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "job_number" text NOT NULL,"job_type" text NOT NULL,
 "source_item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE RESTRICT,
 "result_item_id" uuid REFERENCES "inventory_items"("id") ON DELETE SET NULL,
 "service_contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
 "status" text DEFAULT 'planned' NOT NULL,"source_location" text,"service_location" text,
 "started_at" date,"completed_at" date,"input_weight_ct" numeric(12,3),"output_weight_ct" numeric(12,3),
 "yield_percent" numeric(7,3),"temperature_c" numeric(7,2),"duration_hours" numeric(8,2),
 "cost_lkr" numeric(14,2),"currency" text DEFAULT 'LKR' NOT NULL,"treatment_details" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "processing_jobs_user_number_unique" ON "processing_jobs" ("user_id","job_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "processing_jobs_user_status_idx" ON "processing_jobs" ("user_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "processing_job_outputs" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "job_id" uuid NOT NULL REFERENCES "processing_jobs"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE RESTRICT,
 "output_weight_ct" numeric(12,3),"quantity" integer DEFAULT 1 NOT NULL,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "processing_job_outputs_user_job_item_unique" ON "processing_job_outputs" ("user_id","job_id","item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "processing_job_outputs_item_idx" ON "processing_job_outputs" ("user_id","item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "processing_job_outputs_job_idx" ON "processing_job_outputs" ("user_id","job_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "purchases" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "supplier_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
 "purchase_number" text NOT NULL,"purchased_at" date NOT NULL,"currency" text DEFAULT 'LKR' NOT NULL,
 "exchange_rate_to_lkr" numeric(14,6) DEFAULT '1' NOT NULL,"subtotal" numeric(16,2) NOT NULL,
 "fees" numeric(16,2) DEFAULT '0' NOT NULL,"total" numeric(16,2) NOT NULL,
 "amount_paid" numeric(16,2) DEFAULT '0' NOT NULL,"status" text DEFAULT 'received' NOT NULL,
 "payment_status" text DEFAULT 'paid' NOT NULL,"reference" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "purchases_user_number_unique" ON "purchases" ("user_id","purchase_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchases_user_date_idx" ON "purchases" ("user_id","purchased_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "purchase_lines" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "purchase_id" uuid NOT NULL REFERENCES "purchases"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE RESTRICT,
 "quantity" integer DEFAULT 1 NOT NULL,"weight_ct" numeric(12,3),
 "unit_cost" numeric(16,2) NOT NULL,"line_total" numeric(16,2) NOT NULL,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_lines_user_purchase_idx" ON "purchase_lines" ("user_id","purchase_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_lines_item_idx" ON "purchase_lines" ("item_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "sales" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "customer_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
 "invoice_number" text NOT NULL,"sold_at" date NOT NULL,"currency" text DEFAULT 'LKR' NOT NULL,
 "exchange_rate_to_lkr" numeric(14,6) DEFAULT '1' NOT NULL,"subtotal" numeric(16,2) NOT NULL,
 "discount" numeric(16,2) DEFAULT '0' NOT NULL,"total" numeric(16,2) NOT NULL,
 "amount_paid" numeric(16,2) DEFAULT '0' NOT NULL,"status" text DEFAULT 'completed' NOT NULL,
 "payment_status" text DEFAULT 'unpaid' NOT NULL,"reference" text,"notes" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sales_user_invoice_unique" ON "sales" ("user_id","invoice_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_user_date_idx" ON "sales" ("user_id","sold_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "sale_lines" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "sale_id" uuid NOT NULL REFERENCES "sales"("id") ON DELETE CASCADE,
 "item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE RESTRICT,
 "quantity" integer DEFAULT 1 NOT NULL,"weight_ct" numeric(12,3),
 "unit_price" numeric(16,2) NOT NULL,"cost_at_sale" numeric(16,2) DEFAULT '0' NOT NULL,
 "line_total" numeric(16,2) NOT NULL,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sale_lines_user_sale_idx" ON "sale_lines" ("user_id","sale_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sale_lines_item_idx" ON "sale_lines" ("item_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cash_entries" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "entry_type" text NOT NULL,"category" text NOT NULL,"entry_date" date NOT NULL,"description" text NOT NULL,
 "amount" numeric(16,2) NOT NULL,"currency" text DEFAULT 'LKR' NOT NULL,
 "exchange_rate_to_lkr" numeric(14,6) DEFAULT '1' NOT NULL,
 "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
 "purchase_id" uuid REFERENCES "purchases"("id") ON DELETE SET NULL,
 "sale_id" uuid REFERENCES "sales"("id") ON DELETE SET NULL,
 "payment_method" text,"reference" text,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cash_entries_user_date_idx" ON "cash_entries" ("user_id","entry_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cash_entries_user_type_idx" ON "cash_entries" ("user_id","entry_type");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "audit_events" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "entity_type" text NOT NULL,"entity_id" text NOT NULL,"action" text NOT NULL,"details" jsonb,
 "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_events_user_date_idx" ON "audit_events" ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_events_entity_idx" ON "audit_events" ("entity_type","entity_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "customer_orders" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "contact_id" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE RESTRICT,
 "item_id" uuid REFERENCES "inventory_items"("id") ON DELETE SET NULL,
 "order_number" text NOT NULL,"order_type" text NOT NULL,"title" text NOT NULL,
 "status" text DEFAULT 'received' NOT NULL,"received_at" date NOT NULL,"due_date" date,
 "currency" text DEFAULT 'LKR' NOT NULL,"quoted_amount" numeric(16,2),
 "deposit_paid" numeric(16,2) DEFAULT '0' NOT NULL,
 "whatsapp_consent" boolean DEFAULT false NOT NULL,"whatsapp_consent_at" timestamp,
 "tracking_enabled" boolean DEFAULT false NOT NULL,"tracking_token_hash" text,
 "tracking_token_encrypted" text,"tracking_expires_at" timestamp,"internal_notes" text,
 "completed_at" timestamp,"created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_orders_user_number_unique" ON "customer_orders" ("user_id","order_number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_orders_tracking_token_hash_unique" ON "customer_orders" ("tracking_token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_orders_user_status_idx" ON "customer_orders" ("user_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_orders_user_contact_idx" ON "customer_orders" ("user_id","contact_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_orders_user_updated_idx" ON "customer_orders" ("user_id","updated_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "customer_order_updates" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "order_id" uuid NOT NULL REFERENCES "customer_orders"("id") ON DELETE CASCADE,
 "status" text NOT NULL,"title" text NOT NULL,"message" text NOT NULL,
 "customer_visible" boolean DEFAULT true NOT NULL,"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_order_updates_user_order_idx" ON "customer_order_updates" ("user_id","order_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_order_updates_public_idx" ON "customer_order_updates" ("order_id","customer_visible","created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "whatsapp_messages" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "order_id" uuid NOT NULL REFERENCES "customer_orders"("id") ON DELETE CASCADE,
 "recipient_phone" text NOT NULL,"template_name" text NOT NULL,"message_text" text NOT NULL,
 "provider_message_id" text,"status" text NOT NULL,"error_message" text,
 "created_at" timestamp DEFAULT now() NOT NULL,"sent_at" timestamp
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "whatsapp_messages_user_order_idx" ON "whatsapp_messages" ("user_id","order_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "whatsapp_messages_provider_idx" ON "whatsapp_messages" ("provider_message_id");
--> statement-breakpoint
