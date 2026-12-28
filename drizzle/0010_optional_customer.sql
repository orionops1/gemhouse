ALTER TABLE "billing_documents" ALTER COLUMN "customer_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "billing_documents" DROP CONSTRAINT IF EXISTS "billing_documents_customer_id_contacts_id_fk";
--> statement-breakpoint
ALTER TABLE "billing_documents"
  ADD CONSTRAINT "billing_documents_customer_id_contacts_id_fk"
  FOREIGN KEY ("customer_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
