import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { auditEvents } from "@/lib/db/schema";

export async function getOwner(request:Request) {
  try {
    const session=await getAuth().api.getSession({headers:request.headers});
    return session?.user ?? null;
  } catch {
    return null;
  }
}

export async function recordAudit(
  userId:string,
  entityType:string,
  entityId:string,
  action:string,
  details:Record<string,unknown> = {}
) {
  await getDb().insert(auditEvents).values({userId,entityType,entityId,action,details});
}
