import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, cashEntries, contacts } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  entryType:z.enum(["income","expense"]),
  category:z.enum(["operating_income","gem_purchase","gem_sale","cutting","preforming","faceting","heat_treatment","rent","utilities","transport","travel","laboratory","certification","marketing","equipment","supplies","bank_charges","tax","other"]),
  entryDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description:z.string().trim().min(2).max(240),
  amount:z.coerce.number().finite().positive().max(100000000000),
  currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  exchangeRateToLkr:z.coerce.number().finite().positive().max(100000000).default(1),
  contactId:z.string().uuid().optional(),
  paymentMethod:z.string().trim().max(80).optional(),
  reference:z.string().trim().max(160).optional(),
  notes:z.string().trim().max(3000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const params=new URL(request.url).searchParams;
    const entryType=params.get("type");
    const where=entryType==="income"||entryType==="expense"
      ?and(eq(cashEntries.userId,owner.id),eq(cashEntries.entryType,entryType))
      :eq(cashEntries.userId,owner.id);
    const [rows,filteredCount,summaryRows]=await Promise.all([
      getDb().select().from(cashEntries).where(where)
        .orderBy(desc(cashEntries.entryDate),desc(cashEntries.createdAt)).limit(1000),
      getDb().select({total:count()}).from(cashEntries).where(where),
      getDb().select({entryType:cashEntries.entryType,amount:cashEntries.amount,exchangeRateToLkr:cashEntries.exchangeRateToLkr})
        .from(cashEntries).where(eq(cashEntries.userId,owner.id))
    ]);
    const income=summaryRows.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+Number(row.amount)*Number(row.exchangeRateToLkr),0);
    const expense=summaryRows.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+Number(row.amount)*Number(row.exchangeRateToLkr),0);
    return Response.json({
      entries:rows,totalEntries:Number(filteredCount[0]?.total||0),
      summary:{incomeLkr:income,expenseLkr:expense,netLkr:income-expense}
    });
  }catch(error){console.error("Cash entries read failed:",error);return Response.json({error:"cash_entries_unavailable"},{status:503});}
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    const entry=await getTransactionalDb().transaction(async tx=>{
      if(v.contactId){
        const [contact]=await tx.select({id:contacts.id}).from(contacts)
          .where(and(eq(contacts.id,v.contactId),eq(contacts.userId,owner.id))).limit(1);
        if(!contact)throw new Error("cash_contact_not_found");
      }
      const [created]=await tx.insert(cashEntries).values({
        userId:owner.id,entryType:v.entryType,category:v.category,entryDate:v.entryDate,
        description:v.description,amount:String(v.amount),currency:v.currency,
        exchangeRateToLkr:String(v.exchangeRateToLkr),contactId:v.contactId??null,
        paymentMethod:v.paymentMethod??null,reference:v.reference??null,notes:v.notes??null
      }).returning();
      if(!created)throw new Error("cash_entry_create_failed");
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"cash_entry",entityId:created.id,action:"created",
        details:{entryType:v.entryType,category:v.category,amount:v.amount,currency:v.currency}
      });
      return created;
    });
    return Response.json({entry},{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="cash_contact_not_found")return Response.json({error:message},{status:404});
    console.error("Cash entry create failed:",error);
    return Response.json({error:"cash_entry_create_failed"},{status:500});
  }
}
