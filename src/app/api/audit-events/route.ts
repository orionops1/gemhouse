import { and, desc, eq, ilike } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditEvents } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const params=new URL(request.url).searchParams;
    const entityType=params.get("entityType");
    const action=params.get("action");
    const query=params.get("q")?.trim();
    const limit=Math.max(1,Math.min(1000,Number(params.get("limit")||300)));
    const filters=[eq(auditEvents.userId,owner.id)];
    if(entityType&&entityType!=="all")filters.push(eq(auditEvents.entityType,entityType));
    if(action&&action!=="all")filters.push(eq(auditEvents.action,action));
    if(query)filters.push(ilike(auditEvents.entityId,`%${query}%`));
    const events=await getDb().select().from(auditEvents).where(and(...filters))
      .orderBy(desc(auditEvents.createdAt)).limit(limit);
    return Response.json({events});
  }catch(error){console.error("Audit read failed:",error);return Response.json({error:"activity_unavailable"},{status:503});}
}
