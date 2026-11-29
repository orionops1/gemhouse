ALTER TABLE "customer_orders"
 ADD COLUMN IF NOT EXISTS "exchange_rate_to_lkr" numeric(14,6) DEFAULT '1' NOT NULL;
