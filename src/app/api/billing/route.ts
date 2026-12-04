import { and,desc,eq,inArray,ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents,billingDocuments,billingLines,billingPayments,cashEntries,contacts,customerOrders } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber,nextDocumentNumber } from "@/lib/api/sequences";

export const dynamic="force-dynamic";
const optionalDate=z.preprocess(value=>value===""||value===null?undefined:value,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional());
const optionalText=(max:number)=>z.preprocess(value=>value===""||value===null?undefined:value,z.string().trim().max(max).optional());
const lineSchema=z.object({
 lineType:z.enum(["service","gem","other"]).default("service"),
 description:z.string().trim().min(2).max(240),
 quantity:z.coerce.number().finite().positive().max(100000),
 unit:z.string().trim().min(1).max(30).default("service"),
 unitPrice:z.coerce.number().finite().min(0).max(100000000000),
 notes:optionalText(1000)
}).strict();
const schema=z.object({
 documentType:z.enum(["quotation","invoice"]),
 documentNumber:z.string().trim().max(60).optional(),
 customerId:z.string().uuid(),
 customerOrderId:z.preprocess(value=>value===""||value===null?undefined:value,z.string().uuid().optional()),
 issueDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
 dueDate:optionalDate,
 currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
 exchangeRateToLkr:z.coerce.number().finite().positive().max(100000000).default(1),
 discount:z.coerce.number().finite().min(0).max(100000000000).default(0),
 taxRate:z.coerce.number().finite().min(0).max(100).default(0),
 amountReceived:z.coerce.number().finite().min(0).max(100000000000).default(0),
 paymentMethod:z.enum(["cash","bank_transfer","card","cheque","other"]).default("cash"),
 paymentReference:optionalText(160),
 terms:optionalText(2000),notes:optionalText(3000),
 lines:z.array(lineSchema).min(1).max(100)
}).strict().superRefine((value,ctx)=>{
 if(value.dueDate&&value.dueDate<value.issueDate){
  ctx.addIssue({code:"custom",path:["dueDate"],message:"Due date cannot be before issue date."});
 }
 if(value.documentType==="quotation"&&value.amountReceived>0){
  ctx.addIssue({code:"custom",path:["amountReceived"],message:"A quotation cannot receive a payment."});
 }
});
const round2=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;

export async function GET(request:Request){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 try{
  const db=getDb();
  const rows=await db.select({
   id:billingDocuments.id,userId:billingDocuments.userId,customerId:billingDocuments.customerId,
   customerOrderId:billingDocuments.customerOrderId,documentNumber:billingDocuments.documentNumber,
   documentType:billingDocuments.documentType,status:billingDocuments.status,issueDate:billingDocuments.issueDate,
   dueDate:billingDocuments.dueDate,currency:billingDocuments.currency,
   exchangeRateToLkr:billingDocuments.exchangeRateToLkr,subtotal:billingDocuments.subtotal,
   discount:billingDocuments.discount,taxRate:billingDocuments.taxRate,taxAmount:billingDocuments.taxAmount,
   total:billingDocuments.total,amountPaid:billingDocuments.amountPaid,
   convertedToInvoiceNumber:billingDocuments.convertedToInvoiceNumber,terms:billingDocuments.terms,
   notes:billingDocuments.notes,createdAt:billingDocuments.createdAt,updatedAt:billingDocuments.updatedAt,
   customerName:contacts.name,customerCompany:contacts.company,customerPhone:contacts.phone,
   customerEmail:contacts.email,customerAddress:contacts.address,orderNumber:customerOrders.orderNumber,
   orderTitle:customerOrders.title,orderType:customerOrders.orderType
  }).from(billingDocuments)
   .leftJoin(contacts,eq(billingDocuments.customerId,contacts.id))
   .leftJoin(customerOrders,eq(billingDocuments.customerOrderId,customerOrders.id))
   .where(eq(billingDocuments.userId,owner.id))
   .orderBy(desc(billingDocuments.issueDate),desc(billingDocuments.createdAt));
  const ids=rows.map(row=>row.id);
  const [lines,payments]=ids.length?await Promise.all([
   db.select().from(billingLines).where(and(eq(billingLines.userId,owner.id),inArray(billingLines.documentId,ids))).orderBy(billingLines.createdAt),
   db.select().from(billingPayments).where(and(eq(billingPayments.userId,owner.id),inArray(billingPayments.documentId,ids))).orderBy(desc(billingPayments.paidAt),desc(billingPayments.createdAt))
  ]):[[],[]];
  return Response.json({
   documents:rows.map(row=>({...row,lines:lines.filter(line=>line.documentId===row.id),payments:payments.filter(payment=>payment.documentId===row.id)}))
  },{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("Billing read failed:",error);
  return Response.json({error:"billing_unavailable"},{status:503});
 }
}

export async function POST(request:Request){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 try{
  const parsed=schema.safeParse(await request.json());
  if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
  const value=parsed.data;
  const subtotal=round2(value.lines.reduce((sum,line)=>sum+line.quantity*line.unitPrice,0));
  if(value.discount>subtotal)return Response.json({error:"discount_exceeds_subtotal"},{status:400});
  const taxable=round2(subtotal-value.discount);
  const taxAmount=round2(taxable*value.taxRate/100);
  const total=round2(taxable+taxAmount);
  const result=await getTransactionalDb().transaction(async tx=>{
   const [customer]=await tx.select({id:contacts.id}).from(contacts)
    .where(and(eq(contacts.id,value.customerId),eq(contacts.userId,owner.id))).limit(1);
   if(!customer)throw new Error("billing_customer_not_found");
   let order=null as typeof customerOrders.$inferSelect|null;
   if(value.customerOrderId){
    const [found]=await tx.select().from(customerOrders)
     .where(and(eq(customerOrders.id,value.customerOrderId),eq(customerOrders.userId,owner.id))).for("update").limit(1);
    if(!found)throw new Error("billing_order_not_found");
    if(found.contactId!==value.customerId)throw new Error("billing_order_customer_mismatch");
    order=found;
    if(value.documentType==="invoice"){
     const [existing]=await tx.select({id:billingDocuments.id}).from(billingDocuments)
      .where(and(eq(billingDocuments.userId,owner.id),eq(billingDocuments.customerOrderId,found.id),eq(billingDocuments.documentType,"invoice"),ne(billingDocuments.status,"void"))).limit(1);
     if(existing)throw new Error("billing_order_already_invoiced");
    }
   }
   const openingPayment=value.documentType==="invoice"&&order?Number(order.depositPaid):0;
   if(openingPayment>total+0.000001)throw new Error("billing_opening_deposit_exceeds_total");
   const paymentReceived=value.documentType==="invoice"?value.amountReceived:0;
   if(openingPayment+paymentReceived>total+0.000001)throw new Error("payment_exceeds_balance");
   const paidAtIssue=round2(openingPayment+paymentReceived);
   const status=value.documentType==="quotation"?"sent":paidAtIssue>=total&&total>0?"paid":paidAtIssue>0?"partially_paid":"issued";
   const documentNumber=isAutoNumber(value.documentNumber)?await nextDocumentNumber(tx,owner.id,value.documentType==="quotation"?"QT":"SVC"):value.documentNumber!.trim();
   const [document]=await tx.insert(billingDocuments).values({
    userId:owner.id,customerId:value.customerId,customerOrderId:order?.id??null,
    documentNumber,documentType:value.documentType,status,
    issueDate:value.issueDate,dueDate:value.dueDate??null,currency:value.currency,
    exchangeRateToLkr:String(value.exchangeRateToLkr),subtotal:String(subtotal),
    discount:String(value.discount),taxRate:String(value.taxRate),taxAmount:String(taxAmount),
    total:String(total),amountPaid:String(paidAtIssue),terms:value.terms??null,notes:value.notes??null,
    updatedAt:new Date()
   }).returning();
   if(!document)throw new Error("billing_document_create_failed");
   await tx.insert(billingLines).values(value.lines.map(line=>({
    userId:owner.id,documentId:document.id,lineType:line.lineType,description:line.description,
    quantity:String(line.quantity),unit:line.unit,unitPrice:String(line.unitPrice),
    lineTotal:String(round2(line.quantity*line.unitPrice)),notes:line.notes??null
   })));
   if(openingPayment>0&&order){
    await tx.insert(billingPayments).values({
     userId:owner.id,documentId:document.id,receiptNumber:"OPEN-"+documentNumber,
     amount:String(openingPayment),currency:value.currency,paidAt:order.receivedAt,
     paymentMethod:"previously_received",reference:order.orderNumber,
     notes:"Deposit carried forward from the existing customer order record.",isOpeningBalance:true
    });
   }
   let payment=null as typeof billingPayments.$inferSelect|null;
   if(paymentReceived>0){
    const receiptNumber=await nextDocumentNumber(tx,owner.id,"RCT");
    const [createdPayment]=await tx.insert(billingPayments).values({
     userId:owner.id,documentId:document.id,receiptNumber,amount:String(paymentReceived),
     currency:value.currency,paidAt:value.issueDate,paymentMethod:value.paymentMethod,
     reference:value.paymentReference??null,notes:"Payment received when the quick bill was issued."
    }).returning();
    payment=createdPayment??null;
    await tx.insert(cashEntries).values({
     userId:owner.id,entryType:"income",category:"operating_income",entryDate:value.issueDate,
     description:"Payment received on invoice "+documentNumber,amount:String(paymentReceived),
     currency:value.currency,exchangeRateToLkr:String(value.exchangeRateToLkr),
     contactId:value.customerId,paymentMethod:value.paymentMethod,
     reference:value.paymentReference??receiptNumber,notes:"Receipt "+receiptNumber
    });
   }
   if(order){
    await tx.update(customerOrders).set({
     quotedAmount:String(total),
     depositPaid:value.documentType==="invoice"?String(paidAtIssue):order.depositPaid,
     currency:value.currency,updatedAt:new Date()
    }).where(and(eq(customerOrders.id,order.id),eq(customerOrders.userId,owner.id)));
   }
   await tx.insert(auditEvents).values({
    userId:owner.id,entityType:"billing_document",entityId:document.id,action:"created",
    details:{documentNumber,documentType:value.documentType,total,currency:value.currency,customerId:value.customerId,customerOrderId:order?.id??null,openingPayment,paymentReceived,receiptNumber:payment?.receiptNumber??null}
   });
   return {document,openingPayment,payment};
  });
  return Response.json(result,{status:201});
 }catch(error){
  const message=error instanceof Error?error.message:"unknown_error";
  if(message.includes("billing_documents_user_number_unique"))return Response.json({error:"duplicate_document_number"},{status:409});
  const status=message==="billing_customer_not_found"||message==="billing_order_not_found"?404:
   ["billing_order_customer_mismatch","billing_order_already_invoiced","billing_opening_deposit_exceeds_total","payment_exceeds_balance"].includes(message)?409:500;
  if(status===500)console.error("Billing document create failed:",error);
  return Response.json({error:status===500?"billing_document_create_failed":message},{status});
 }
}
