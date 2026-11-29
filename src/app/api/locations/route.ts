import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { locations } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  code:z.string().trim().min(2).max(30),
  name:z.string().trim().min(2).max(120),
  locationType:z.enum(["safe","vault","cabinet","drawer","tray","box","display","workshop","offsite","other"]).default("safe"),
  parentLocationId:z.string().uuid().nullable().optional(),
  isSecure:z.boolean().default(false),
  notes:z.string().trim().max(2000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const rows=await getDb().select().from(locations)
      .where(eq(locations.userId,owner.id)).orderBy(desc(locations.updatedAt)).limit(500);
    return Response.json({locations:rows});
  } catch(error) {
    console.error("Locations read failed:",error);
    return Response.json({error:"locations_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    if(v.parentLocationId) {
      const [parent]=await getDb().select({id:locations.id}).from(locations)
        .where(and(eq(locations.id,v.parentLocationId),eq(locations.userId,owner.id))).limit(1);
      if(!parent) return Response.json({error:"parent_location_not_found"},{status:404});
    }
    const [location]=await getDb().insert(locations).values({
      userId:owner.id,code:v.code,name:v.name,locationType:v.locationType,
      parentLocationId:v.parentLocationId??null,isSecure:v.isSecure,notes:v.notes??null
    }).returning();
    if(!location) return Response.json({error:"location_create_failed"},{status:500});
    await recordAudit(owner.id,"location",location.id,"created",{code:location.code,name:location.name});
    return Response.json({location},{status:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("locations_user_code_unique")) return Response.json({error:"duplicate_location_code"},{status:409});
    console.error("Location create failed:",error);
    return Response.json({error:"location_create_failed"},{status:500});
  }
}
