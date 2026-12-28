import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents,billingDocuments } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { ensureBillingSchema } from "@/lib/db/ensure-billing-schema";

export const dynamic="force-dynamic";
const schema=z.object({status:z.enum(["rejected","void"])}).strict();

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const parsed=schema.safeParse(await request.json());
  if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
  await ensureBillingSchema();
  const result=await getTransactionalDb().transaction(async tx=>{
   const [document]=await tx.select().from(billingDocuments)
    .where(and(eq(billingDocuments.id,id),eq(billingDocuments.userId,owner.id))).for("update").limit(1);
   if(!document)throw new Error("billing_document_not_found");
   if(document.status==="paid"||document.status==="void"||document.status==="rejected")throw new Error("billing_document_already_closed");
   if(parsed.data.status==="rejected"&&document.documentType!=="quotation")throw new Error("only_quotations_can_be_rejected");
   if(parsed.data.status==="void"&&Number(document.amountPaid)>0)throw new Error("paid_document_cannot_be_voided");
   const [updated]=await tx.update(billingDocuments).set({status:parsed.data.status,updatedAt:new Date()})
    .where(and(eq(billingDocuments.id,id),eq(billingDocuments.userId,owner.id))).returning();
   await tx.insert(auditEvents).values({
    userId:owner.id,entityType:"billing_document",entityId:id,action:parsed.data.status,
    details:{documentNumber:document.documentNumber,documentType:document.documentType}
   });
   return updated;
  });
  return Response.json({document:result});
 }catch(error){
  const message=error instanceof Error?error.message:"unknown_error";
  const status=message==="billing_document_not_found"?404:message==="only_quotations_can_be_rejected"||message==="paid_document_cannot_be_voided"||message==="billing_document_already_closed"?409:500;
  if(status===500)console.error("Billing status update failed:",error);
  return Response.json({error:status===500?"billing_status_update_failed":message},{status});
 }
}
