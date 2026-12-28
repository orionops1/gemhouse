import { and,eq,ne } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents,billingDocuments,billingLines,billingPayments,customerOrders } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber,nextDocumentNumber } from "@/lib/api/sequences";
import { ensureBillingSchema } from "@/lib/db/ensure-billing-schema";

export const dynamic="force-dynamic";
const schema=z.object({
 documentNumber:z.string().trim().max(60).optional(),
 issueDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
 dueDate:z.preprocess(value=>value===""||value===null?undefined:value,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional())
}).strict().superRefine((value,ctx)=>{
 if(value.dueDate&&value.dueDate<value.issueDate){
  ctx.addIssue({code:"custom",path:["dueDate"],message:"Due date cannot be before issue date."});
 }
});

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
 try{
  const parsed=schema.safeParse(await request.json());
  if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
  const value=parsed.data;
  await ensureBillingSchema();
  const result=await getTransactionalDb().transaction(async tx=>{
   const [quote]=await tx.select().from(billingDocuments)
    .where(and(eq(billingDocuments.id,id),eq(billingDocuments.userId,owner.id))).for("update").limit(1);
   if(!quote)throw new Error("billing_document_not_found");
   if(quote.documentType!=="quotation")throw new Error("billing_quote_required");
   if(["void","rejected","accepted"].includes(quote.status)||quote.convertedToInvoiceNumber)throw new Error("billing_quote_not_convertible");
   let order=null as typeof customerOrders.$inferSelect|null;
   if(quote.customerOrderId){
    const [found]=await tx.select().from(customerOrders)
     .where(and(eq(customerOrders.id,quote.customerOrderId),eq(customerOrders.userId,owner.id))).for("update").limit(1);
    if(!found)throw new Error("billing_order_not_found");
    const [existing]=await tx.select({id:billingDocuments.id}).from(billingDocuments)
     .where(and(eq(billingDocuments.userId,owner.id),eq(billingDocuments.customerOrderId,found.id),eq(billingDocuments.documentType,"invoice"),ne(billingDocuments.status,"void"))).limit(1);
    if(existing)throw new Error("billing_order_already_invoiced");
    order=found;
   }
   const quoteTotal=Math.round((Number(quote.total)+Number.EPSILON)*100)/100;
   const openingPayment=order?Math.round((Number(order.depositPaid)+Number.EPSILON)*100)/100:0;
   if(openingPayment>quoteTotal+0.005)throw new Error("billing_opening_deposit_exceeds_total");
   const status=quoteTotal===0||openingPayment>=quoteTotal-0.005?"paid":openingPayment>0?"partially_paid":"issued";
   const documentNumber=isAutoNumber(value.documentNumber)?await nextDocumentNumber(tx,owner.id,"SVC"):value.documentNumber!.trim();
   const [invoice]=await tx.insert(billingDocuments).values({
    userId:owner.id,customerId:quote.customerId,customerOrderId:quote.customerOrderId,
    documentNumber,documentType:"invoice",status,
    issueDate:value.issueDate,dueDate:value.dueDate??quote.dueDate,
    currency:quote.currency,exchangeRateToLkr:quote.exchangeRateToLkr,
    subtotal:quote.subtotal,grossSubtotal:quote.grossSubtotal??quote.subtotal,
    totalLineDiscount:quote.totalLineDiscount,discountType:quote.discountType,discountValue:quote.discountValue,
    discount:quote.discount,taxRate:quote.taxRate,taxAmount:quote.taxAmount,
    total:quote.total,amountPaid:String(openingPayment),terms:quote.terms,notes:quote.notes,updatedAt:new Date()
   }).returning();
   if(!invoice)throw new Error("billing_invoice_create_failed");
   const lines=await tx.select().from(billingLines)
    .where(and(eq(billingLines.userId,owner.id),eq(billingLines.documentId,quote.id)));
   if(lines.length)await tx.insert(billingLines).values(lines.map(line=>({
    userId:owner.id,documentId:invoice.id,itemId:line.itemId,lineType:line.lineType,description:line.description,
    quantity:line.quantity,unit:line.unit,originalUnitPrice:line.originalUnitPrice??line.unitPrice,
    discountType:line.discountType,discountValue:line.discountValue,discountAmount:line.discountAmount,
    unitPrice:line.unitPrice,lineTotal:line.lineTotal,notes:line.notes
   })));
   if(openingPayment>0&&order){
    await tx.insert(billingPayments).values({
     userId:owner.id,documentId:invoice.id,receiptNumber:"OPEN-"+documentNumber,
     amount:String(openingPayment),currency:quote.currency,paidAt:order.receivedAt,
     paymentMethod:"previously_received",reference:order.orderNumber,
     notes:"Deposit carried forward from the existing customer order record.",isOpeningBalance:true
    });
   }
   await tx.update(billingDocuments).set({
    status:"accepted",convertedToInvoiceNumber:documentNumber,updatedAt:new Date()
   }).where(and(eq(billingDocuments.id,quote.id),eq(billingDocuments.userId,owner.id)));
   if(order)await tx.update(customerOrders).set({
    quotedAmount:quote.total,currency:quote.currency,exchangeRateToLkr:quote.exchangeRateToLkr,updatedAt:new Date()
   }).where(and(eq(customerOrders.id,order.id),eq(customerOrders.userId,owner.id)));
   await tx.insert(auditEvents).values({
    userId:owner.id,entityType:"billing_document",entityId:invoice.id,action:"quotation_converted",
    details:{quotationNumber:quote.documentNumber,invoiceNumber:documentNumber,total:quote.total,currency:quote.currency}
   });
   return {invoice,quotationNumber:quote.documentNumber,openingPayment};
  });
  return Response.json(result,{status:201});
 }catch(error){
  const message=error instanceof Error?error.message:"unknown_error";
  if(message.includes("billing_documents_user_number_unique"))return Response.json({error:"duplicate_document_number"},{status:409});
  const status=message==="billing_document_not_found"||message==="billing_order_not_found"?404:
   ["billing_quote_required","billing_quote_not_convertible","billing_order_already_invoiced","billing_opening_deposit_exceeds_total"].includes(message)?409:500;
  if(status===500)console.error("Quotation conversion failed:",error);
  return Response.json({error:status===500?"billing_conversion_failed":message},{status});
 }
}
