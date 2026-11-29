import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { contacts } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const optionalText=(max:number)=>z.preprocess(
  value=>value===""||value===null?null:value,
  z.string().trim().max(max).nullable()
);
const schema=z.object({
  contactType:z.enum(["customer","supplier","consignor","cutter","heat_treatment","laboratory","valuer","other"]),
  name:z.string().trim().min(2).max(160),
  company:optionalText(160),phone:optionalText(50),
  email:z.preprocess(value=>value===""||value===null?null:value,z.string().trim().email().max(200).nullable()),
  address:optionalText(1000),notes:optionalText(3000)
}).strict();

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const value=parsed.data;
    const [contact]=await getDb().update(contacts).set({
      contactType:value.contactType,name:value.name,company:value.company,phone:value.phone,
      email:value.email,address:value.address,notes:value.notes,updatedAt:new Date()
    }).where(and(eq(contacts.id,id),eq(contacts.userId,owner.id))).returning();
    if(!contact)return Response.json({error:"contact_not_found"},{status:404});
    await recordAudit(owner.id,"contact",contact.id,"updated",{name:contact.name,contactType:contact.contactType});
    return Response.json({contact});
  }catch(error){
    console.error("Contact update failed:",error);
    return Response.json({error:"contact_update_failed"},{status:500});
  }
}
