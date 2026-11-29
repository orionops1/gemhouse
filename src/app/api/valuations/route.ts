import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { inventoryItems, itemValuations } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  itemId:z.string().uuid(),
  valuationDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  basis:z.enum(["market","resale","wholesale","insurance","replacement","cost"]).default("market"),
  currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  amount:z.coerce.number().finite().positive().max(1000000000000),
  method:z.string().trim().max(300).optional(),
  confidence:z.enum(["low","medium","high"]).optional(),
  valuer:z.string().trim().max(160).optional(),
  reference:z.string().trim().max(160).optional(),
  notes:z.string().trim().max(3000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const itemId=new URL(request.url).searchParams.get("itemId");
    const rows=await getDb().select().from(itemValuations)
      .where(itemId?and(eq(itemValuations.userId,owner.id),eq(itemValuations.itemId,itemId)):eq(itemValuations.userId,owner.id))
      .orderBy(desc(itemValuations.valuationDate)).limit(500);
    return Response.json({valuations:rows});
  } catch(error) {
    console.error("Valuations read failed:",error);
    return Response.json({error:"valuations_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const value=parsed.data;
    const [item]=await getDb().select({id:inventoryItems.id,sku:inventoryItems.sku})
      .from(inventoryItems).where(and(eq(inventoryItems.id,value.itemId),eq(inventoryItems.userId,owner.id))).limit(1);
    if(!item) return Response.json({error:"item_not_found"},{status:404});
    const [valuation]=await getDb().insert(itemValuations).values({
      userId:owner.id,itemId:item.id,valuationDate:value.valuationDate,basis:value.basis,
      currency:value.currency,amount:String(value.amount),method:value.method??null,
      confidence:value.confidence??null,valuer:value.valuer??"Owner",reference:value.reference??null,notes:value.notes??null
    }).returning();
    if(!valuation) return Response.json({error:"valuation_create_failed"},{status:500});
    await recordAudit(owner.id,"item_valuation",valuation.id,"created",{itemSku:item.sku,basis:valuation.basis,amount:valuation.amount,currency:valuation.currency});
    return Response.json({valuation},{status:201});
  } catch(error) {
    console.error("Valuation create failed:",error);
    return Response.json({error:"valuation_create_failed"},{status:500});
  }
}
