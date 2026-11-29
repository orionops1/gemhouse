import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { auditEvents, contacts, customerOrderUpdates, customerOrders, whatsappMessages } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { decryptTrackingToken, trackingUrl } from "@/lib/order-tracking";

export const dynamic="force-dynamic";
function normalizePhone(value:string){
 let digits=value.replace(/[^\d]/g,"");
 if(value.trim().startsWith("+"))return digits;
 if(digits.startsWith("00"))return digits.slice(2);
 if(digits.startsWith("0"))return "94"+digits.slice(1);
 if(digits.length===9)return "94"+digits;
 return digits;
}
const nice=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
 const owner=await getOwner(request);if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 const rows=await getDb().select({
  id:customerOrders.id,orderNumber:customerOrders.orderNumber,title:customerOrders.title,status:customerOrders.status,
  consent:customerOrders.whatsappConsent,trackingEnabled:customerOrders.trackingEnabled,
  encrypted:customerOrders.trackingTokenEncrypted,expires:customerOrders.trackingExpiresAt,
  customerName:contacts.name,phone:contacts.phone
 }).from(customerOrders).innerJoin(contacts,eq(customerOrders.contactId,contacts.id))
  .where(and(eq(customerOrders.id,id),eq(customerOrders.userId,owner.id))).limit(1);
 const order=rows[0];if(!order)return Response.json({error:"order_not_found"},{status:404});
 if(!order.consent)return Response.json({error:"customer_whatsapp_consent_required"},{status:409});
 if(!order.phone)return Response.json({error:"customer_phone_required"},{status:409});
 const recipient=normalizePhone(order.phone);
 if(recipient.length<8||recipient.length>15)return Response.json({error:"invalid_customer_phone"},{status:400});
 if(!order.trackingEnabled||!order.encrypted||!order.expires||order.expires<=new Date())
  return Response.json({error:"tracking_link_unavailable"},{status:409});
 const latest=await getDb().select({message:customerOrderUpdates.message,title:customerOrderUpdates.title,status:customerOrderUpdates.status,customerVisible:customerOrderUpdates.customerVisible})
  .from(customerOrderUpdates).where(and(eq(customerOrderUpdates.userId,owner.id),eq(customerOrderUpdates.orderId,id)))
  .orderBy(desc(customerOrderUpdates.createdAt)).limit(1);
 if(!latest[0]||!latest[0].customerVisible||latest[0].status!==order.status)
  return Response.json({error:"customer_visible_update_required"},{status:409});
 const accessToken=process.env.WHATSAPP_ACCESS_TOKEN,phoneNumberId=process.env.WHATSAPP_PHONE_NUMBER_ID;
 if(!accessToken||!phoneNumberId)return Response.json({error:"whatsapp_not_configured"},{status:503});
 const templateName=process.env.WHATSAPP_ORDER_UPDATE_TEMPLATE||"gemhouse_order_update";
 const language=process.env.WHATSAPP_TEMPLATE_LANGUAGE||"en";
 const version=process.env.WHATSAPP_API_VERSION||"v27.0";
 let providerMessageId:string|null=null,failure:string|null=null;
 try{
  const url=trackingUrl(request,decryptTrackingToken(order.encrypted));
  const response=await fetch("https://graph.facebook.com/"+version+"/"+phoneNumberId+"/messages",{
   method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
   body:JSON.stringify({messaging_product:"whatsapp",to:recipient,type:"template",template:{
    name:templateName,language:{code:language},components:[{type:"body",parameters:[
     {type:"text",text:order.customerName},{type:"text",text:order.orderNumber},{type:"text",text:order.title},
     {type:"text",text:nice(order.status)},{type:"text",text:latest[0].message},{type:"text",text:url}
    ]}]
   }}),signal:AbortSignal.timeout(15000)
  });
  const result=await response.json().catch(()=>({})) as {messages?:{id?:string}[];error?:{message?:string}};
  if(!response.ok||!result.messages?.[0]?.id)failure=String(result.error?.message||"WhatsApp rejected the template message. Check template approval and Meta connection.").slice(0,1000);
  else providerMessageId=String(result.messages[0].id);
 }catch(e){failure=e instanceof Error?e.message.slice(0,1000):"WhatsApp request failed.";}
 const [log]=await getDb().insert(whatsappMessages).values({
  userId:owner.id,orderId:id,recipientPhone:recipient,templateName,messageText:latest[0].message,
  providerMessageId,status:failure?"failed":"accepted",errorMessage:failure,sentAt:failure?null:new Date()
 }).returning({id:whatsappMessages.id,status:whatsappMessages.status,providerMessageId:whatsappMessages.providerMessageId});
 await getDb().insert(auditEvents).values({userId:owner.id,entityType:"customer_order",entityId:id,
  action:failure?"whatsapp_update_failed":"whatsapp_update_accepted",details:{orderNumber:order.orderNumber,templateName,status:order.status}});
 if(failure){console.error("WhatsApp send rejected:",failure);return Response.json({error:"whatsapp_send_failed",message:failure,log},{status:502});}
 return Response.json({accepted:true,deliveryState:"accepted_by_whatsapp",log});
}
