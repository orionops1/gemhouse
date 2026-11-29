import { and, asc, eq, gt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { customerOrderUpdates, customerOrders } from "@/lib/db/schema";
import { hashTrackingToken } from "@/lib/order-tracking";

export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{token:string}>}) {
 const {token}=await params;
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return Response.json({error:"tracking_not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
 try{
  const [order]=await getDb().select({
   id:customerOrders.id,userId:customerOrders.userId,orderNumber:customerOrders.orderNumber,
   orderType:customerOrders.orderType,title:customerOrders.title,status:customerOrders.status,
   receivedAt:customerOrders.receivedAt,dueDate:customerOrders.dueDate
  }).from(customerOrders).where(and(
   eq(customerOrders.trackingTokenHash,hashTrackingToken(token)),
   eq(customerOrders.trackingEnabled,true),
   gt(customerOrders.trackingExpiresAt,new Date())
  )).limit(1);
  if(!order)return Response.json({error:"tracking_not_found"},{status:404,headers:{"Cache-Control":"no-store"}});
  const updates=await getDb().select({
   id:customerOrderUpdates.id,status:customerOrderUpdates.status,title:customerOrderUpdates.title,
   message:customerOrderUpdates.message,createdAt:customerOrderUpdates.createdAt
  }).from(customerOrderUpdates).where(and(
   eq(customerOrderUpdates.userId,order.userId),eq(customerOrderUpdates.orderId,order.id),eq(customerOrderUpdates.customerVisible,true)
  )).orderBy(asc(customerOrderUpdates.createdAt));
  const publicStatus=updates.length?updates[updates.length-1].status:"received";
  return Response.json({
   order:{orderNumber:order.orderNumber,orderType:order.orderType,title:order.title,status:publicStatus,receivedAt:order.receivedAt,dueDate:order.dueDate},
   updates
  },{headers:{"Cache-Control":"no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
 }catch(e){console.error("Public order tracking read failed:",e);return Response.json({error:"tracking_temporarily_unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});}
}
