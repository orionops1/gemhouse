import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured. Connect Neon Postgres to the Gemhouse Vercel project.");
  return drizzle({client:neon(url),schema});
}
let database: ReturnType<typeof createDatabase> | null = null;
export function isDatabaseConfigured() { return Boolean(process.env.DATABASE_URL); }
export function getDb() { if (!database) database=createDatabase(); return database; }
