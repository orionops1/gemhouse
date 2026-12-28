import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, cashEntries, contacts, customerOrderUpdates, customerOrders, inventoryItems } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";
import { issueTrackingToken, trackingUrl } from "@/lib/order-tracking";
import {businessDate} from "@/lib/dates";

export const dynamic="force-dynamic";
const orderTypes=["gemstone","gemstone_sourcing","gem_cutting","preforming","faceting","heat_treatment","jewellery","bespoke_jewellery","repair","resizing","appraisal","other"] as const;
const optionalDate=z.preprocess(v=>v===""||v===null?undefined:v,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional());
const optionalAmount=z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().min(0).max(100000000000).optional());
const schema=z.object({
  orderNumber:z.string().trim().max(50).optional(),contactId:z.string().uuid(),
  itemId:z.preprocess(v=>v===""||v===null?undefined:v,z.string().uuid().optional()),
  orderType:z.enum(orderTypes),title:z.string().trim().min(3).max(160),
  receivedAt:optionalDate,dueDate:optionalDate,currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  exchangeRateToLkr:z.coerce.number().finite().positive().max(100000000).default(1),
  quotedAmount:optionalAmount,depositPaid:z.coerce.number().finite().min(0).max(100000000000).default(0),
  paymentMethod:z.enum(["cash","bank_transfer","card","cheque","other"]).default("cash"),
  whatsappConsent:z.boolean().default(false),
  internalNotes:z.preprocess(v=>v===""||v===null?undefined:v,z.string().trim().max(3000).optional())
}).strict().superRefine((value,ctx)=>{
  if(value.quotedAmount!==undefined&&value.depositPaid>value.quotedAmount){
    ctx.addIssue({code:"custom",path:["depositPaid"],message:"The initial advance cannot exceed the quoted amount."});
  }
  if(value.dueDate&&value.receivedAt&&value.dueDate<value.receivedAt){
    ctx.addIssue({code:"custom",path:["dueDate"],message:"The estimated ready date cannot be before the received date."});
  }
});

export async function GET(request:Request) {
  const owner=await getOwner(request); if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try {
    const db=getDb();
    const rows=await db.select({
      id:customerOrders.id,orderNumber:customerOrders.orderNumber,orderType:customerOrders.orderType,title:customerOrders.title,
      status:customerOrders.status,receivedAt:customerOrders.receivedAt,dueDate:customerOrders.dueDate,currency:customerOrders.currency,
      quotedAmount:customerOrders.quotedAmount,depositPaid:customerOrders.depositPaid,exchangeRateToLkr:customerOrders.exchangeRateToLkr,whatsappConsent:customerOrders.whatsappConsent,
      trackingEnabled:customerOrders.trackingEnabled,trackingExpiresAt:customerOrders.trackingExpiresAt,
      internalNotes:customerOrders.internalNotes,createdAt:customerOrders.createdAt,updatedAt:customerOrders.updatedAt,
      customerId:contacts.id,customerName:contacts.name,customerPhone:contacts.phone,itemId:inventoryItems.id,itemName:inventoryItems.name,itemSku:inventoryItems.sku
    }).from(customerOrders).leftJoin(contacts,eq(customerOrders.contactId,contacts.id))
      .leftJoin(inventoryItems,eq(customerOrders.itemId,inventoryItems.id))
      .where(eq(customerOrders.userId,owner.id)).orderBy(desc(customerOrders.updatedAt));
    const ids=rows.map(r=>r.id);
    const updates=ids.length?await db.select().from(customerOrderUpdates)
      .where(and(eq(customerOrderUpdates.userId,owner.id),inArray(customerOrderUpdates.orderId,ids)))
      .orderBy(desc(customerOrderUpdates.createdAt)):[];
    return Response.json({
      orders:rows.map(r=>({...r,updates:updates.filter(u=>u.orderId===r.id)})),
      whatsappConfigured:Boolean(process.env.WHATSAPP_ACCESS_TOKEN&&process.env.WHATSAPP_PHONE_NUMBER_ID),
      whatsappTemplate:process.env.WHATSAPP_ORDER_UPDATE_TEMPLATE||"gemhouse_order_update"
    },{headers:{"Cache-Control":"no-store"}});
  } catch(e){console.error("Customer orders read failed:",e);return Response.json({error:"customer_orders_unavailable"},{status:503});}
}

export async function POST(request:Request) {
  const owner=await getOwner(request); if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data; const now=new Date();
    if(v.quotedAmount!==undefined&&v.depositPaid>v.quotedAmount)return Response.json({error:"deposit_exceeds_quote"},{status:400});
    const customer=await getDb().select({id:contacts.id,phone:contacts.phone}).from(contacts)
      .where(and(eq(contacts.id,v.contactId),eq(contacts.userId,owner.id))).limit(1);
    if(!customer[0])return Response.json({error:"customer_not_found"},{status:404});
    if(v.whatsappConsent&&!customer[0].phone)return Response.json({error:"whatsapp_phone_required"},{status:400});
    if(v.itemId){
      const item=await getDb().select({id:inventoryItems.id}).from(inventoryItems)
        .where(and(eq(inventoryItems.id,v.itemId),eq(inventoryItems.userId,owner.id))).limit(1);
      if(!item[0])return Response.json({error:"item_not_found"},{status:404});
    }
    const token=issueTrackingToken();
    const expiresAt=new Date(now.getTime()+365*24*60*60*1000);
    const order=await getTransactionalDb().transaction(async tx=>{
      const orderNumber=isAutoNumber(v.orderNumber)?await nextDocumentNumber(tx,owner.id,"ORD"):v.orderNumber!.trim();
      const [created]=await tx.insert(customerOrders).values({
        userId:owner.id,contactId:v.contactId,itemId:v.itemId??null,orderNumber,orderType:v.orderType,title:v.title,
        status:"received",receivedAt:v.receivedAt||businessDate(now),dueDate:v.dueDate??null,currency:v.currency,
        exchangeRateToLkr:String(v.exchangeRateToLkr),
        quotedAmount:v.quotedAmount===undefined?null:String(v.quotedAmount),depositPaid:String(v.depositPaid),
        whatsappConsent:v.whatsappConsent,whatsappConsentAt:v.whatsappConsent?now:null,
        trackingEnabled:true,trackingTokenHash:token.hash,trackingTokenEncrypted:token.encrypted,trackingExpiresAt:expiresAt,
        internalNotes:v.internalNotes??null,updatedAt:now
      }).returning();
      if(!created)throw new Error("order_create_failed");
      await tx.insert(customerOrderUpdates).values({userId:owner.id,orderId:created.id,status:"received",title:"Order received",
        message:"We have received your order. You can use this page to follow its progress.",customerVisible:true});
      if(v.depositPaid>0){
        await tx.insert(cashEntries).values({
          userId:owner.id,entryType:"income",category:"operating_income",entryDate:created.receivedAt,
          description:"Advance received for service order "+created.orderNumber,amount:String(v.depositPaid),
          currency:v.currency,exchangeRateToLkr:String(v.exchangeRateToLkr),contactId:v.contactId,
          paymentMethod:v.paymentMethod,reference:created.orderNumber,
          notes:"Initial customer advance. Carried forward as an opening payment on the first service invoice."
        });
      }
      await tx.insert(auditEvents).values({userId:owner.id,entityType:"customer_order",entityId:created.id,action:"created",
        details:{orderNumber:created.orderNumber,orderType:v.orderType,customerId:v.contactId,depositPaid:v.depositPaid,currency:v.currency}});
      return created;
    });
    return Response.json({order,trackingUrl:trackingUrl(request,token.token),trackingExpiresAt:expiresAt.toISOString()},{status:201});
  } catch(e){
    const m=e instanceof Error?e.message:"unknown_error";
    if(m.includes("customer_orders_user_number_unique"))return Response.json({error:"duplicate_order_number"},{status:409});
    console.error("Customer order create failed:",e);return Response.json({error:"customer_order_create_failed"},{status:500});
  }
}
