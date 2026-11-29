import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { gemTests, inventoryItems, itemAttachments, itemValuations, processingJobOutputs, processingJobs, stockMovements } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

const idSchema=z.string().uuid();
const textField=(max:number)=>z.string().trim().max(max).nullable().optional();
const numberField=(max=100000000000)=>z.preprocess(
  value=>value===""||value===null?undefined:value,
  z.coerce.number().finite().min(0).max(max).optional()
);
const patchSchema=z.object({
  sku:z.string().trim().min(2).max(40).optional(),
  name:z.string().trim().min(2).max(160).optional(),
  itemType:z.enum(["gemstone","gem_parcel","jewellery","precious_metal","tool","workshop_material"]).optional(),
  gemstoneSpecies:textField(80),variety:textField(80),colour:textField(60),treatment:textField(120),
  cutShape:textField(80),weightCt:numberField(100000),quantity:z.coerce.number().int().min(1).max(1000000).optional(),
  unit:z.string().trim().min(1).max(20).optional(),
  ownershipType:z.enum(["business","customer","consignment"]).optional(),ownerName:textField(160),
  location:textField(120),purchaseCostLkr:numberField(),askingPriceLkr:numberField(),notes:textField(5000),
  form:textField(60),origin:textField(120),originEvidence:textField(1000),transparency:textField(60),
  clarityGrade:textField(60),cutStyle:textField(80),cutQuality:textField(80),
  lengthMm:numberField(10000),widthMm:numberField(10000),depthMm:numberField(10000),
  refractiveIndex:textField(80),specificGravity:numberField(100),fluorescence:textField(120),
  pleochroism:textField(120),microscopeNotes:textField(5000),spectroscopeNotes:textField(5000),
  certificateLab:textField(120),certificateNumber:textField(120),
  certificateDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  certificateStatus:textField(60),barcode:textField(120),
  costCurrency:z.string().trim().length(3).optional(),askingCurrency:z.string().trim().length(3).optional(),
  acquiredAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
}).strict();

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!idSchema.safeParse(id).success) return Response.json({error:"invalid_id"},{status:400});
  try {
    const db=getDb();
    const [item]=await db.select().from(inventoryItems).where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).limit(1);
    if(!item) return Response.json({error:"not_found"},{status:404});
    const [tests,valuations,jobs,attachments,movements]=await Promise.all([
      db.select().from(gemTests).where(and(eq(gemTests.itemId,id),eq(gemTests.userId,owner.id))).orderBy(desc(gemTests.testedAt)),
      db.select().from(itemValuations).where(and(eq(itemValuations.itemId,id),eq(itemValuations.userId,owner.id))).orderBy(desc(itemValuations.valuationDate)),
      db.select().from(processingJobs).where(and(eq(processingJobs.sourceItemId,id),eq(processingJobs.userId,owner.id))).orderBy(desc(processingJobs.createdAt)),
      db.select().from(itemAttachments).where(and(eq(itemAttachments.itemId,id),eq(itemAttachments.userId,owner.id))).orderBy(desc(itemAttachments.createdAt)),
      db.select().from(stockMovements).where(and(eq(stockMovements.itemId,id),eq(stockMovements.userId,owner.id))).orderBy(desc(stockMovements.createdAt))
    ]);
    const jobOutputs=jobs.length?await db.select({
      jobId:processingJobOutputs.jobId,itemId:inventoryItems.id,sku:inventoryItems.sku,
      name:inventoryItems.name,outputWeightCt:processingJobOutputs.outputWeightCt,
      quantity:processingJobOutputs.quantity,notes:processingJobOutputs.notes
    }).from(processingJobOutputs).innerJoin(inventoryItems,eq(processingJobOutputs.itemId,inventoryItems.id))
      .where(and(eq(processingJobOutputs.userId,owner.id),inArray(processingJobOutputs.jobId,jobs.map(job=>job.id)))):[];
    const jobsWithOutputs=jobs.map(job=>({...job,outputs:jobOutputs.filter(output=>output.jobId===job.id)}));
    return Response.json({item,tests,valuations,processingJobs:jobsWithOutputs,attachments,movements});
  } catch(error) {
    console.error("Gem dossier read failed:",error);
    return Response.json({error:"gem_dossier_unavailable"},{status:503});
  }
}

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!idSchema.safeParse(id).success) return Response.json({error:"invalid_id"},{status:400});
  try {
    const parsed=patchSchema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const p=parsed.data;
    if(Object.keys(p).length===0) return Response.json({error:"empty_update"},{status:400});
    const update={
      ...p,
      weightCt:p.weightCt===undefined?undefined:String(p.weightCt),
      purchaseCostLkr:p.purchaseCostLkr===undefined?undefined:String(p.purchaseCostLkr),
      askingPriceLkr:p.askingPriceLkr===undefined?undefined:String(p.askingPriceLkr),
      lengthMm:p.lengthMm===undefined?undefined:String(p.lengthMm),
      widthMm:p.widthMm===undefined?undefined:String(p.widthMm),
      depthMm:p.depthMm===undefined?undefined:String(p.depthMm),
      specificGravity:p.specificGravity===undefined?undefined:String(p.specificGravity),
      updatedAt:new Date()
    };
    const [item]=await getDb().update(inventoryItems).set(update)
      .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).returning();
    if(!item) return Response.json({error:"not_found"},{status:404});
    await recordAudit(owner.id,"inventory_item",id,"updated",{fields:Object.keys(p)});
    return Response.json({item});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("inventory_items_user_sku_unique")) return Response.json({error:"duplicate_sku"},{status:409});
    console.error("Gem dossier update failed:",error);
    return Response.json({error:"inventory_update_failed"},{status:500});
  }
}

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!idSchema.safeParse(id).success) return Response.json({error:"invalid_id"},{status:400});
  try {
    const [item]=await getDb().update(inventoryItems).set({status:"archived",updatedAt:new Date()})
      .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).returning();
    if(!item) return Response.json({error:"not_found"},{status:404});
    await recordAudit(owner.id,"inventory_item",id,"archived",{sku:item.sku,name:item.name});
    return Response.json({ok:true,item});
  } catch(error) {
    console.error("Gem archive failed:",error);
    return Response.json({error:"inventory_archive_failed"},{status:500});
  }
}
