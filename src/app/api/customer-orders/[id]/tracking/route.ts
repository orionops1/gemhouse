import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, customerOrders } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { decryptTrackingToken, issueTrackingToken, trackingUrl } from "@/lib/order-tracking";

export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
 const owner=await getOwner(request);if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const rows=await getDb().select({enabled:customerOrders.trackingEnabled,encrypted:customerOrders.trackingTokenEncrypted,expires:customerOrders.trackingExpiresAt})
   .from(customerOrders).where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).limit(1);
  const row=rows[0];if(!row)return Response.json({error:"order_not_found"},{status:404});
  if(!row.enabled||!row.encrypted||!row.expires||row.expires<=new Date())return Response.json({error:"tracking_link_unavailable"},{status:404});
  return Response.json({url:trackingUrl(request,decryptTrackingToken(row.encrypted)),expiresAt:row.expires.toISOString()},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("Tracking link read failed:",e);return Response.json({error:"tracking_link_unavailable"},{status:503});}
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
 const owner=await getOwner(request);if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const token=issueTrackingToken(),expiresAt=new Date(Date.now()+365*24*60*60*1000);
  const order=await getTransactionalDb().transaction(async tx=>{
   const [found]=await tx.select({id:customerOrders.id,orderNumber:customerOrders.orderNumber}).from(customerOrders)
    .where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).for("update").limit(1);
   if(!found)throw new Error("order_not_found");
   await tx.update(customerOrders).set({trackingEnabled:true,trackingTokenHash:token.hash,trackingTokenEncrypted:token.encrypted,trackingExpiresAt:expiresAt,updatedAt:new Date()})
    .where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id)));
   await tx.insert(auditEvents).values({userId:owner.id,entityType:"customer_order",entityId:id,action:"tracking_link_rotated",details:{orderNumber:found.orderNumber}});
   return found;
  });
  return Response.json({url:trackingUrl(request,token.token),expiresAt:expiresAt.toISOString(),orderNumber:order.orderNumber});
 }catch(e){const m=e instanceof Error?e.message:"unknown_error";if(m==="order_not_found")return Response.json({error:m},{status:404});console.error("Tracking rotation failed:",e);return Response.json({error:"tracking_link_update_failed"},{status:500});}
}
export async function DELETE(_request:Request,{params}:{params:Promise<{id:string}>}) {
 const owner=await getOwner(_request);if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const [row]=await getTransactionalDb().update(customerOrders).set({trackingEnabled:false,trackingTokenHash:null,trackingTokenEncrypted:null,trackingExpiresAt:null,updatedAt:new Date()})
   .where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).returning({id:customerOrders.id,orderNumber:customerOrders.orderNumber});
  if(!row)return Response.json({error:"order_not_found"},{status:404});
  await getTransactionalDb().insert(auditEvents).values({userId:owner.id,entityType:"customer_order",entityId:id,action:"tracking_link_revoked",details:{orderNumber:row.orderNumber}});
  return Response.json({revoked:true});
 }catch(e){console.error("Tracking revocation failed:",e);return Response.json({error:"tracking_link_revoke_failed"},{status:500});}
}
