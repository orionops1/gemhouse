import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { gemTests, inventoryItems } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  itemId:z.string().uuid(),
  instrument:z.enum(["refractometer","polariscope","dichroscope","spectroscope","microscope","chelsea_filter","uv_lamp","hydrostatic_balance","loupe","other"]),
  method:z.string().trim().max(300).optional(),
  reading:z.string().trim().max(1000).optional(),
  observation:z.string().trim().min(2).max(5000),
  interpretation:z.string().trim().max(3000).optional(),
  confidence:z.enum(["low","medium","high","inconclusive"]).optional(),
  reportReference:z.string().trim().max(160).optional(),
  testedAt:z.string().datetime().optional(),
  notes:z.string().trim().max(3000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const itemId=new URL(request.url).searchParams.get("itemId");
    const rows=await getDb().select().from(gemTests)
      .where(itemId?and(eq(gemTests.userId,owner.id),eq(gemTests.itemId,itemId)):eq(gemTests.userId,owner.id))
      .orderBy(desc(gemTests.testedAt)).limit(500);
    return Response.json({tests:rows});
  } catch(error) {
    console.error("Gem tests read failed:",error);
    return Response.json({error:"gem_tests_unavailable"},{status:503});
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
    const [test]=await getDb().insert(gemTests).values({
      userId:owner.id,itemId:item.id,instrument:value.instrument,method:value.method??null,
      reading:value.reading??null,observation:value.observation,interpretation:value.interpretation??null,
      confidence:value.confidence??null,reportReference:value.reportReference??null,
      testedAt:value.testedAt?new Date(value.testedAt):new Date(),testedBy:"Owner",notes:value.notes??null
    }).returning();
    if(!test) return Response.json({error:"gem_test_create_failed"},{status:500});
    await recordAudit(owner.id,"gem_test",test.id,"created",{itemSku:item.sku,instrument:test.instrument});
    return Response.json({test},{status:201});
  } catch(error) {
    console.error("Gem test create failed:",error);
    return Response.json({error:"gem_test_create_failed"},{status:500});
  }
}
