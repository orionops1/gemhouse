import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, cashEntries, salePayments, sales } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";

export const dynamic="force-dynamic";
const optionalText=(max:number)=>z.preprocess(value=>value===""||value===null?undefined:value,z.string().trim().max(max).optional());
const schema=z.object({
  receiptNumber:optionalText(60),
  amount:z.coerce.number().finite().positive().max(100000000000),
  paidAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod:z.string().trim().max(80).optional(),
  reference:z.string().trim().max(160).optional(),
  notes:z.string().trim().max(1000).optional()
}).strict();

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    const payment=await getTransactionalDb().transaction(async tx=>{
      const [sale]=await tx.select().from(sales).where(and(eq(sales.id,id),eq(sales.userId,owner.id))).for("update").limit(1);
      if(!sale)throw new Error("sale_not_found");
      if(sale.status==="void")throw new Error("sale_is_void");
      const paid=Number(sale.amountPaid)+v.amount;
      const total=Number(sale.total);
      if(paid>total+0.000001)throw new Error("payment_exceeds_balance");
      const paymentStatus=paid>=total?"paid":"partial";
      const [updated]=await tx.update(sales).set({amountPaid:String(paid),paymentStatus,updatedAt:new Date()})
        .where(and(eq(sales.id,id),eq(sales.userId,owner.id))).returning();
      const receiptNumber=isAutoNumber(v.receiptNumber)?await nextDocumentNumber(tx,owner.id,"RCT"):v.receiptNumber!.trim();
      const [payment]=await tx.insert(salePayments).values({
        userId:owner.id,saleId:sale.id,receiptNumber,amount:String(v.amount),
        currency:sale.currency,paidAt:v.paidAt,paymentMethod:v.paymentMethod??"cash",
        reference:v.reference??null,notes:v.notes??null,isOpeningBalance:false
      }).returning();
      const [entry]=await tx.insert(cashEntries).values({
        userId:owner.id,entryType:"income",category:"gem_sale",entryDate:v.paidAt,
        description:"Payment for invoice "+sale.invoiceNumber,amount:String(v.amount),
        currency:sale.currency,exchangeRateToLkr:sale.exchangeRateToLkr,
        contactId:sale.customerId,saleId:sale.id,
        paymentMethod:v.paymentMethod??null,reference:v.reference??receiptNumber,notes:v.notes??null
      }).returning();
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"sale",entityId:sale.id,action:"payment_received",
        details:{amount:v.amount,currency:sale.currency,paymentStatus,reference:v.reference??null}
      });
      return {sale:updated,payment,entry,remaining:Math.max(0,total-paid)};
    });
    return Response.json(payment,{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="sale_not_found")return Response.json({error:message},{status:404});
    if(message==="payment_exceeds_balance"||message==="sale_is_void"||message.includes("sale_payments_user_receipt_unique"))
      return Response.json({error:message.includes("sale_payments_user_receipt_unique")?"duplicate_receipt_number":message},{status:409});
    console.error("Sale payment failed:",error);
    return Response.json({error:"sale_payment_failed"},{status:500});
  }
}
