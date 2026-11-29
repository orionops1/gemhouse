import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { contacts } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  contactType:z.enum(["customer","supplier","consignor","cutter","heat_treatment","laboratory","valuer","other"]),
  name:z.string().trim().min(2).max(160),company:z.string().trim().max(160).optional(),
  phone:z.string().trim().max(50).optional(),email:z.preprocess(v=>v===""?undefined:v,z.string().trim().email().max(200).optional()),
  address:z.string().trim().max(1000).optional(),notes:z.string().trim().max(3000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const params=new URL(request.url).searchParams;
    const q=params.get("q")?.trim();
    const type=params.get("type");
    const filters=[eq(contacts.userId,owner.id)];
    if(type && type!=="all") filters.push(eq(contacts.contactType,type));
    if(q) filters.push(or(ilike(contacts.name,`%${q}%`),ilike(contacts.company,`%${q}%`),ilike(contacts.phone,`%${q}%`))!);
    const rows=await getDb().select().from(contacts).where(and(...filters)).orderBy(desc(contacts.updatedAt)).limit(500);
    return Response.json({contacts:rows});
  } catch(error) {
    console.error("Contacts read failed:",error);
    return Response.json({error:"contacts_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    const [contact]=await getDb().insert(contacts).values({
      userId:owner.id,contactType:v.contactType,name:v.name,company:v.company??null,
      phone:v.phone??null,email:v.email??null,address:v.address??null,notes:v.notes??null
    }).returning();
    if(!contact) return Response.json({error:"contact_create_failed"},{status:500});
    await recordAudit(owner.id,"contact",contact.id,"created",{name:contact.name,contactType:contact.contactType});
    return Response.json({contact},{status:201});
  } catch(error) {
    console.error("Contact create failed:",error);
    return Response.json({error:"contact_create_failed"},{status:500});
  }
}
