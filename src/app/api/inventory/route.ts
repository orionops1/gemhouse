import { desc,eq } from "drizzle-orm";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { getDb,isDatabaseConfigured } from "@/lib/db";
import { inventoryItems } from "@/lib/db/schema";

export const dynamic="force-dynamic";
const itemSchema=z.object({
  sku:z.string().trim().min(2).max(40), name:z.string().trim().min(2).max(160),
  itemType:z.enum(["gemstone","gem_parcel","jewellery","precious_metal","tool","workshop_material"]),
  gemstoneSpecies:z.string().trim().max(80).optional(), variety:z.string().trim().max(80).optional(),
  colour:z.string().trim().max(60).optional(), treatment:z.string().trim().max(120).optional(),
  cutShape:z.string().trim().max(80).optional(), weightCt:z.number().positive().max(100000).optional(),
  quantity:z.number().int().min(1).max(1000000).default(1), unit:z.string().trim().min(1).max(20).default("pcs"),
  ownershipType:z.enum(["business","customer","consignment"]).default("business"),
  ownerName:z.string().trim().max(160).optional(), location:z.string().trim().max(120).optional(),
  purchaseCostLkr:z.number().min(0).max(100000000000).optional(),
  askingPriceLkr:z.number().min(0).max(100000000000).optional(), notes:z.string().trim().max(2000).optional()
});
async function currentUser(request:Request) {
  const session=await getAuth().api.getSession({headers:request.headers});
  return session?.user??null;
}
export async function GET(request:Request) {
  if(!isDatabaseConfigured()) return Response.json({error:"database_not_configured",items:[]},{status:503});
  try {
    const member=await currentUser(request);
    if(!member) return Response.json({error:"unauthorized"},{status:401});
    const items=await getDb().select().from(inventoryItems)
      .where(eq(inventoryItems.userId,member.id)).orderBy(desc(inventoryItems.createdAt)).limit(500);
    return Response.json({items});
  } catch(error) {
    console.error("Inventory read failed:",error);
    return Response.json({error:"inventory_unavailable"},{status:503});
  }
}
export async function POST(request:Request) {
  if(!isDatabaseConfigured()) return Response.json({error:"database_not_configured"},{status:503});
  try {
    const member=await currentUser(request);
    if(!member) return Response.json({error:"unauthorized"},{status:401});
    const parsed=itemSchema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const value=parsed.data;
    const [item]=await getDb().insert(inventoryItems).values({
      userId:member.id,sku:value.sku,name:value.name,itemType:value.itemType,
      gemstoneSpecies:value.gemstoneSpecies||null,variety:value.variety||null,colour:value.colour||null,
      treatment:value.treatment||null,cutShape:value.cutShape||null,
      weightCt:value.weightCt===undefined?null:String(value.weightCt),quantity:value.quantity,unit:value.unit,
      ownershipType:value.ownershipType,ownerName:value.ownerName||null,location:value.location||null,
      purchaseCostLkr:value.purchaseCostLkr===undefined?null:String(value.purchaseCostLkr),
      askingPriceLkr:value.askingPriceLkr===undefined?null:String(value.askingPriceLkr),notes:value.notes||null
    }).returning();
    return Response.json({item},{status:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("inventory_items_user_sku_unique")) return Response.json({error:"duplicate_sku"},{status:409});
    console.error("Inventory create failed:",error);
    return Response.json({error:"inventory_create_failed"},{status:500});
  }
}
