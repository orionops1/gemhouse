import { and, desc, eq, ilike, ne, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { inventoryItems, stockMovements } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

const blankToUndefined = (value: unknown) => value === "" || value === null ? undefined : value;
const optionalNumber = (max = 100000000000) => z.preprocess(
  blankToUndefined,
  z.coerce.number().finite().min(0).max(max).optional()
);
const optionalText = (max: number) => z.preprocess(
  blankToUndefined,
  z.string().trim().max(max).optional()
);
const optionalDate = z.preprocess(
  blankToUndefined,
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
);

const itemSchema = z.object({
  sku:z.string().trim().min(2).max(40),
  name:z.string().trim().min(2).max(160),
  itemType:z.enum(["gemstone","gem_parcel","jewellery","precious_metal","tool","workshop_material"]),
  gemstoneSpecies:optionalText(80), variety:optionalText(80), colour:optionalText(60),
  treatment:optionalText(120), cutShape:optionalText(80), weightCt:optionalNumber(100000),
  quantity:z.coerce.number().int().min(1).max(1000000).default(1),
  unit:z.string().trim().min(1).max(20).default("pcs"),
  ownershipType:z.enum(["business","customer","consignment"]).default("business"),
  ownerName:optionalText(160), location:optionalText(120),
  purchaseCostLkr:optionalNumber(), askingPriceLkr:optionalNumber(),
  notes:optionalText(5000), form:optionalText(60), origin:optionalText(120),
  originEvidence:optionalText(1000), transparency:optionalText(60), clarityGrade:optionalText(60),
  cutStyle:optionalText(80), cutQuality:optionalText(80),
  lengthMm:optionalNumber(10000), widthMm:optionalNumber(10000), depthMm:optionalNumber(10000),
  refractiveIndex:optionalText(80), specificGravity:optionalNumber(100),
  fluorescence:optionalText(120), pleochroism:optionalText(120),
  microscopeNotes:optionalText(5000), spectroscopeNotes:optionalText(5000),
  certificateLab:optionalText(120), certificateNumber:optionalText(120),
  certificateDate:optionalDate, certificateStatus:optionalText(60), barcode:optionalText(120),
  costCurrency:z.string().trim().min(3).max(3).default("LKR"),
  askingCurrency:z.string().trim().min(3).max(3).default("LKR"),
  acquiredAt:optionalDate
});

function nullable<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, item === undefined ? null : item]));
}

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const params=new URL(request.url).searchParams;
    const query=params.get("q")?.trim();
    const type=params.get("type");
    const status=params.get("status");
    const includeArchived=params.get("includeArchived")==="true";
    const filters=[eq(inventoryItems.userId,owner.id)];
    if(type && type!=="all") filters.push(eq(inventoryItems.itemType,type));
    if(status && status!=="all") filters.push(eq(inventoryItems.status,status));
    else if(!includeArchived) filters.push(ne(inventoryItems.status,"archived"));
    if(query) filters.push(or(
      ilike(inventoryItems.sku, `%${query}%`),
      ilike(inventoryItems.name, `%${query}%`),
      ilike(inventoryItems.gemstoneSpecies, `%${query}%`),
      ilike(inventoryItems.variety, `%${query}%`),
      ilike(inventoryItems.certificateNumber, `%${query}%`),
      ilike(inventoryItems.barcode, `%${query}%`)
    )!);
    const limit=Math.max(1,Math.min(1000,Number(params.get("limit")||500)));
    const items=await getDb().select().from(inventoryItems)
      .where(and(...filters)).orderBy(desc(inventoryItems.updatedAt)).limit(limit);
    return Response.json({items,total:items.length,limit});
  } catch(error) {
    console.error("Inventory read failed:",error);
    return Response.json({error:"inventory_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=itemSchema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const value=parsed.data;
    const optional=nullable({
      gemstoneSpecies:value.gemstoneSpecies, variety:value.variety, colour:value.colour,
      treatment:value.treatment, cutShape:value.cutShape, weightCt:value.weightCt===undefined?undefined:String(value.weightCt),
      ownerName:value.ownerName, location:value.location,
      purchaseCostLkr:value.purchaseCostLkr===undefined?undefined:String(value.purchaseCostLkr),
      askingPriceLkr:value.askingPriceLkr===undefined?undefined:String(value.askingPriceLkr),
      notes:value.notes, form:value.form, origin:value.origin, originEvidence:value.originEvidence,
      transparency:value.transparency, clarityGrade:value.clarityGrade, cutStyle:value.cutStyle,
      cutQuality:value.cutQuality, lengthMm:value.lengthMm===undefined?undefined:String(value.lengthMm),
      widthMm:value.widthMm===undefined?undefined:String(value.widthMm),
      depthMm:value.depthMm===undefined?undefined:String(value.depthMm), refractiveIndex:value.refractiveIndex,
      specificGravity:value.specificGravity===undefined?undefined:String(value.specificGravity),
      fluorescence:value.fluorescence, pleochroism:value.pleochroism, microscopeNotes:value.microscopeNotes,
      spectroscopeNotes:value.spectroscopeNotes, certificateLab:value.certificateLab,
      certificateNumber:value.certificateNumber, certificateDate:value.certificateDate,
      certificateStatus:value.certificateStatus, barcode:value.barcode,
      acquiredAt:value.acquiredAt
    });
    const [item]=await getDb().insert(inventoryItems).values({
      userId:owner.id,sku:value.sku,name:value.name,itemType:value.itemType,
      quantity:value.quantity,unit:value.unit,ownershipType:value.ownershipType,
      costCurrency:value.costCurrency,askingCurrency:value.askingCurrency,
      ...optional
    }).returning();
    if(!item) return Response.json({error:"inventory_create_failed"},{status:500});
    await getDb().insert(stockMovements).values({
      userId:owner.id,itemId:item.id,movementType:"opening_balance",quantityChange:item.quantity,weightChangeCt:item.weightCt??"0",
      toLocation:item.location,reference:item.sku,notes:"Initial stock record"
    });
    await recordAudit(owner.id,"inventory_item",item.id,"created",{sku:item.sku,name:item.name,itemType:item.itemType});
    return Response.json({item},{status:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("inventory_items_user_sku_unique")) return Response.json({error:"duplicate_sku"},{status:409});
    console.error("Inventory create failed:",error);
    return Response.json({error:"inventory_create_failed"},{status:500});
  }
}
