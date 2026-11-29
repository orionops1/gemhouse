import { sql } from "drizzle-orm";
import { getDb,isDatabaseConfigured } from "@/lib/db";
import { isAuthConfigured } from "@/lib/auth";

export const dynamic="force-dynamic";
export async function GET() {
  const databaseConfigured=isDatabaseConfigured();
  let databaseReachable=false;
  if(databaseConfigured) {
    try { await getDb().execute(sql`select 1`); databaseReachable=true; }
    catch { databaseReachable=false; }
  }
  const ready=databaseReachable && isAuthConfigured();
  return Response.json({status:ready?"ready":"setup_required",databaseConfigured,databaseReachable,authConfigured:isAuthConfigured()},{status:ready?200:503});
}
