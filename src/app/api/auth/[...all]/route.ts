import { count } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/schema";

async function handler(request:Request) {
  const auth=getAuth();
  const path=new URL(request.url).pathname;
  if(request.method==="POST" && path.endsWith("/sign-up/email")) {
    const [result]=await getDb().select({total:count()}).from(user);
    if((result?.total??0)>0) return Response.json({message:"The owner account already exists. Ask an administrator to invite you."},{status:403});
  }
  return auth.handler(request);
}
export const GET=handler;
export const POST=handler;
