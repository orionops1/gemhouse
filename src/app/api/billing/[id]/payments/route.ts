import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents,billingDocuments,billingPayments,cashEntries,customerOrders } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber,nextDocumentNumber } from "@/lib/api/sequences";
import { ensureBillingSchema } from "@/lib/db/ensure-billing-schema";

export const dynamic="force-dynamic";
const schema=z.object({
 receiptNumber:z.string().trim().max(60).optional(),
 amount:z.coerce.number().finite().positive().max(100000000000),
 paidAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
 paymentMethod:z.enum(["cash","bank_transfer","card","cheque","other"]).default("cash"),
 reference:z.string().trim().max(160).optional(),
 notes:z.string().trim().max(1000).optional()
}).strict();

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
   const [document]=await tx.select().from(billingDocuments)
    .where(and(eq(billingDocuments.id,id),eq(billingDocuments.userId,owner.id))).for("update").limit(1);
   if(!document)throw new Error("billing_document_not_found");
   if(document.documentType!=="invoice")throw new Error("billing_invoice_required");
   if(["void","paid","rejected"].includes(document.status))throw new Error("billing_document_not_payable");
   const round2=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
   const paid=round2(Number(document.amountPaid)+value.amount);
   const total=round2(Number(document.total));
   if(paid>total+0.005)throw new Error("payment_exceeds_balance");
   const paymentStatus=paid>=total-0.005?"paid":"partially_paid";
   const receiptNumber=isAutoNumber(value.receiptNumber)?await nextDocumentNumber(tx,owner.id,"RCT"):value.receiptNumber!.trim();
   const [payment]=await tx.insert(billingPayments).values({
    userId:owner.id,documentId:document.id,receiptNumber,
    amount:String(value.amount),currency:document.currency,paidAt:value.paidAt,
    paymentMethod:value.paymentMethod,reference:value.reference??null,notes:value.notes??null
   }).returning();
   const [updated]=await tx.update(billingDocuments).set({
    amountPaid:String(paid),status:paymentStatus,updatedAt:new Date()
   }).where(and(eq(billingDocuments.id,id),eq(billingDocuments.userId,owner.id))).returning();
   let orderDepositPaid:number|null=null;
   if(document.customerOrderId){
    const [order]=await tx.select().from(customerOrders)
     .where(and(eq(customerOrders.id,document.customerOrderId),eq(customerOrders.userId,owner.id))).for("update").limit(1);
    if(order){
     orderDepositPaid=paid;
     await tx.update(customerOrders).set({depositPaid:String(paid),quotedAmount:document.total,currency:document.currency,exchangeRateToLkr:document.exchangeRateToLkr,updatedAt:new Date()})
      .where(and(eq(customerOrders.id,order.id),eq(customerOrders.userId,owner.id)));
    }
   }
   await tx.insert(cashEntries).values({
    userId:owner.id,entryType:"income",category:"operating_income",entryDate:value.paidAt,
    description:"Payment for service invoice "+document.documentNumber,amount:String(value.amount),
    currency:document.currency,exchangeRateToLkr:document.exchangeRateToLkr,
    contactId:document.customerId,paymentMethod:value.paymentMethod,
    reference:value.reference??receiptNumber,notes:value.notes??null
   });
   await tx.insert(auditEvents).values({
    userId:owner.id,entityType:"billing_document",entityId:document.id,action:"payment_received",
    details:{receiptNumber,amount:value.amount,currency:document.currency,paymentStatus,reference:value.reference??null}
   });
   return {document:updated,payment,remaining:Math.max(0,total-paid),orderDepositPaid};
  });
  return Response.json(result,{status:201});
 }catch(error){
  const message=error instanceof Error?error.message:"unknown_error";
  if(message.includes("billing_payments_user_receipt_unique"))return Response.json({error:"duplicate_receipt_number"},{status:409});
  const status=message==="billing_document_not_found"?404:
   ["payment_exceeds_balance","billing_invoice_required","billing_document_not_payable"].includes(message)?409:500;
  if(status===500)console.error("Billing payment failed:",error);
  return Response.json({error:status===500?"billing_payment_failed":message},{status});
 }
}
