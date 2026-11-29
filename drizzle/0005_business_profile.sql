CREATE TABLE IF NOT EXISTS "business_settings" (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
 "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "business_name" text DEFAULT 'Gemhouse' NOT NULL,
 "registered_name" text,
 "business_registration_number" text,
 "tax_registration_number" text,
 "address" text,
 "phone" text,
 "email" text,
 "website" text,
 "invoice_footer" text,
 "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "business_settings_user_unique" ON "business_settings" ("user_id");
