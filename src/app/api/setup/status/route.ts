import { count } from "drizzle-orm";
import { isAuthConfigured } from "@/lib/auth";
import { getDb,isDatabaseConfigured } from "@/lib/db";
import { user } from "@/lib/db/schema";

export const dynamic="force-dynamic";
export async function GET() {
  const databaseConfigured=isDatabaseConfigured();
  const authConfigured=isAuthConfigured();
  if(!databaseConfigured || !authConfigured) return Response.json({ready:false,databaseConfigured,authConfigured,ownerCreated:false});
  try {
    const [result]=await getDb().select({total:count()}).from(user);
    return Response.json({ready:true,databaseConfigured:true,authConfigured:true,ownerCreated:(result?.total??0)>0});
  } catch {
    return Response.json({ready:false,databaseConfigured:true,authConfigured:true,databaseReachable:false,ownerCreated:false},{status:503});
  }
}
