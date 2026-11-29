import { count } from "drizzle-orm";
import { isAuthConfigured } from "@/lib/auth";
import { getDb,isDatabaseConfigured } from "@/lib/db";
import { user } from "@/lib/db/schema";

export const dynamic="force-dynamic";
export async function GET() {
  const databaseConfigured=isDatabaseConfigured();
  const authConfigured=isAuthConfigured();
  const setupKeyConfigured=Boolean(process.env.GEMHOUSE_SETUP_KEY);
  if(!databaseConfigured || !authConfigured) return Response.json({ready:false,databaseConfigured,authConfigured,setupKeyConfigured,ownerCreated:false});
  try {
    const [result]=await getDb().select({total:count()}).from(user);
    const ownerCreated=(result?.total??0)>0;
    return Response.json({ready:true,databaseConfigured:true,authConfigured:true,setupKeyConfigured,ownerCreated});
  } catch {
    return Response.json({ready:false,databaseConfigured:true,authConfigured:true,setupKeyConfigured,databaseReachable:false,ownerCreated:false},{status:503});
  }
}
