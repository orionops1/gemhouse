import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const migration = `
CREATE TABLE IF NOT EXISTS "user" ("id" text PRIMARY KEY NOT NULL,"name" text NOT NULL,"email" text NOT NULL UNIQUE,"emailVerified" boolean DEFAULT false NOT NULL,"image" text,"createdAt" timestamp DEFAULT now() NOT NULL,"updatedAt" timestamp DEFAULT now() NOT NULL);
CREATE TABLE IF NOT EXISTS "session" ("id" text PRIMARY KEY NOT NULL,"expiresAt" timestamp NOT NULL,"token" text NOT NULL UNIQUE,"createdAt" timestamp DEFAULT now() NOT NULL,"updatedAt" timestamp DEFAULT now() NOT NULL,"ipAddress" text,"userAgent" text,"userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS "session_user_id_idx" ON "session" ("userId");
CREATE TABLE IF NOT EXISTS "account" ("id" text PRIMARY KEY NOT NULL,"accountId" text NOT NULL,"providerId" text NOT NULL,"userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,"accessToken" text,"refreshToken" text,"idToken" text,"accessTokenExpiresAt" timestamp,"refreshTokenExpiresAt" timestamp,"scope" text,"password" text,"createdAt" timestamp DEFAULT now() NOT NULL,"updatedAt" timestamp DEFAULT now() NOT NULL);
CREATE INDEX IF NOT EXISTS "account_user_id_idx" ON "account" ("userId");
CREATE TABLE IF NOT EXISTS "verification" ("id" text PRIMARY KEY NOT NULL,"identifier" text NOT NULL,"value" text NOT NULL,"expiresAt" timestamp NOT NULL,"createdAt" timestamp DEFAULT now() NOT NULL,"updatedAt" timestamp DEFAULT now() NOT NULL);
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier");
CREATE TABLE IF NOT EXISTS "inventory_items" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,"sku" text NOT NULL,"name" text NOT NULL,"item_type" text NOT NULL,"gemstone_species" text,"variety" text,"colour" text,"treatment" text,"cut_shape" text,"weight_ct" numeric(12,3),"quantity" integer DEFAULT 1 NOT NULL,"unit" text DEFAULT 'pcs' NOT NULL,"ownership_type" text DEFAULT 'business' NOT NULL,"owner_name" text,"location" text,"purchase_cost_lkr" numeric(14,2),"asking_price_lkr" numeric(14,2),"status" text DEFAULT 'in_stock' NOT NULL,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS "inventory_items_user_sku_unique" ON "inventory_items" ("user_id","sku");
CREATE INDEX IF NOT EXISTS "inventory_items_user_created_idx" ON "inventory_items" ("user_id","created_at");
CREATE INDEX IF NOT EXISTS "inventory_items_user_type_idx" ON "inventory_items" ("user_id","item_type");
CREATE INDEX IF NOT EXISTS "inventory_items_user_status_idx" ON "inventory_items" ("user_id","status");
CREATE TABLE IF NOT EXISTS "stock_movements" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,"item_id" uuid NOT NULL REFERENCES "inventory_items"("id") ON DELETE CASCADE,"movement_type" text NOT NULL,"quantity_change" integer NOT NULL,"from_location" text,"to_location" text,"reference" text,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL);
CREATE INDEX IF NOT EXISTS "stock_movements_user_created_idx" ON "stock_movements" ("user_id","created_at");
CREATE INDEX IF NOT EXISTS "stock_movements_item_idx" ON "stock_movements" ("item_id","created_at");
CREATE TABLE IF NOT EXISTS "contacts" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,"contact_type" text NOT NULL,"name" text NOT NULL,"company" text,"phone" text,"email" text,"address" text,"notes" text,"created_at" timestamp DEFAULT now() NOT NULL,"updated_at" timestamp DEFAULT now() NOT NULL);
CREATE INDEX IF NOT EXISTS "contacts_user_name_idx" ON "contacts" ("user_id","name");
`;

const statements = migration.split(";").map((statement) => statement.trim()).filter(Boolean);

export async function POST(request: Request) {
  const expected = process.env.GEMHOUSE_MIGRATION_TOKEN;
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!expected || !supplied || supplied.length !== expected.length ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const db = getDb();
    for (const statement of statements) {
      await db.execute(sql.raw(statement));
    }
    const [check] = await db.execute(sql`SELECT count(*)::int AS total FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('user','session','account','verification','inventory_items','stock_movements','contacts')`);
    return Response.json({ ok: true, statementsApplied: statements.length, expectedTables: 7, foundTables: Number((check as { total?: number | string }).total ?? 0) });
  } catch {
    return Response.json({ error: "migration_failed" }, { status: 500 });
  }
}
