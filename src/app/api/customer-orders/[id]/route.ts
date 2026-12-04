import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, customerOrderUpdates, customerOrders } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const statuses=["received","assessment","sourcing","awaiting_approval","awaiting_payment","in_progress","with_cutter","heat_treatment","quality_check","ready_for_collection","dispatched","completed","on_hold","cancelled"] as const;
const opt=(n:number)=>z.preprocess(v=>v===""||v===null?undefined:v,z.string().trim().max(n).optional());
const schema=z.object({status:z.enum(statuses),message:opt(1200),internalNote:opt(2000),customerVisible:z.boolean().default(true)}).strict();
const nice=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const defaults:Record<string,string>={
 received:"We have received your order.",assessment:"Your item is being assessed.",
 sourcing:"We are currently sourcing the requested gemstone for your order.",
 awaiting_approval:"We are waiting for your approval before proceeding.",awaiting_payment:"Your order is awaiting the next payment.",
 in_progress:"Work on your order is in progress.",with_cutter:"Your stone is currently with the gem cutter.",
 heat_treatment:"Your stone is undergoing heat-treatment processing.",quality_check:"The work is complete and is undergoing a final quality check.",
 ready_for_collection:"Your order is ready for collection.",dispatched:"Your order has been dispatched.",
 completed:"Your order has been completed. Thank you.",on_hold:"Your order has been temporarily placed on hold. Please contact us for details.",
 cancelled:"Your order has been cancelled. Please contact us if you need assistance."
};
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
 const owner=await getOwner(request);if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const parsed=schema.safeParse(await request.json());if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
  const v=parsed.data;
  const result=await getTransactionalDb().transaction(async tx=>{
   const [order]=await tx.select().from(customerOrders).where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).for("update").limit(1);
   if(!order)throw new Error("order_not_found");
   const now=new Date();
   const [updated]=await tx.update(customerOrders).set({
    status:v.status,completedAt:v.status==="completed"?(order.completedAt??now):null,updatedAt:now,
    internalNotes:v.internalNote?((order.internalNotes||"")+(order.internalNotes?"\n":"")+"["+now.toISOString()+"] "+v.internalNote):order.internalNotes
   }).where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).returning();
   const [update]=await tx.insert(customerOrderUpdates).values({
    userId:owner.id,orderId:id,status:v.status,title:nice(v.status),message:v.message||defaults[v.status]||"There is an update to your order.",
    customerVisible:v.customerVisible
   }).returning();
   await tx.insert(auditEvents).values({userId:owner.id,entityType:"customer_order",entityId:id,action:"status_changed",
    details:{orderNumber:order.orderNumber,from:order.status,to:v.status,customerVisible:v.customerVisible}});
   return {order:updated,update};
  });
  return Response.json(result);
 }catch(e){const m=e instanceof Error?e.message:"unknown_error";if(m==="order_not_found")return Response.json({error:m},{status:404});console.error("Order update failed:",e);return Response.json({error:"customer_order_update_failed"},{status:500});}
}
