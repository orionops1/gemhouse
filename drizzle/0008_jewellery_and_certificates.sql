ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "jewellery_type" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "metal_type" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "metal_purity" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "gross_weight_g" numeric(10, 3);--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "metal_weight_g" numeric(10, 3);--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "ring_size" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "setting_style" text;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "hallmark" text;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "jewellery_stones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"jewellery_item_id" uuid NOT NULL,
	"stone_item_id" uuid,
	"stone_name" text NOT NULL,
	"species" text,
	"variety" text,
	"colour" text,
	"weight_ct" numeric(12, 3),
	"quantity" integer DEFAULT 1 NOT NULL,
	"role" text DEFAULT 'center' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "gem_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"certificate_number" text NOT NULL,
	"issue_date" date NOT NULL,
	"item_id" uuid,
	"client_name" text,
	"reference" text,
	"photo_blob_path" text,
	"photo_mime_type" text,
	"identification" text NOT NULL,
	"species" text,
	"variety" text,
	"colour" text,
	"weight_ct" numeric(12, 3),
	"dimensions_mm" text,
	"shape_cut" text,
	"cutting_style" text,
	"transparency" text,
	"refractive_index" text,
	"specific_gravity" text,
	"optic_character" text,
	"pleochroism" text,
	"fluorescence" text,
	"absorption_spectrum" text,
	"magnification_notes" text,
	"origin" text,
	"treatment_comments" text,
	"tested_by" text,
	"signatory" text,
	"notes" text,
	"verify_token_hash" text,
	"verify_token_encrypted" text,
	"verify_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "jewellery_stones" ADD CONSTRAINT "jewellery_stones_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "jewellery_stones" ADD CONSTRAINT "jewellery_stones_jewellery_item_id_inventory_items_id_fk" FOREIGN KEY ("jewellery_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "jewellery_stones" ADD CONSTRAINT "jewellery_stones_stone_item_id_inventory_items_id_fk" FOREIGN KEY ("stone_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "gem_certificates" ADD CONSTRAINT "gem_certificates_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "gem_certificates" ADD CONSTRAINT "gem_certificates_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "jewellery_stones_user_jewellery_idx" ON "jewellery_stones" USING btree ("user_id","jewellery_item_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jewellery_stones_stone_idx" ON "jewellery_stones" USING btree ("stone_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gem_certificates_user_number_unique" ON "gem_certificates" USING btree ("user_id","certificate_number");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gem_certificates_verify_hash_unique" ON "gem_certificates" USING btree ("verify_token_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gem_certificates_user_date_idx" ON "gem_certificates" USING btree ("user_id","issue_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gem_certificates_user_item_idx" ON "gem_certificates" USING btree ("user_id","item_id");
