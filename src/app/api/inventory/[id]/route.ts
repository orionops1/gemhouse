import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, gemCertificates, gemTests, inventoryItems, itemAttachments, itemValuations, jewelleryStones, processingJobOutputs, processingJobs, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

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
  gemstoneSpecies:textField(80),variety:textField(80),colour:textField(60),treatment:textField(120),
  cutShape:textField(80),
  unit:z.string().trim().min(1).max(20).optional(),
  ownershipType:z.enum(["business","customer","consignment"]).optional(),ownerName:textField(160),
  location:textField(120),askingPriceLkr:numberField(),notes:textField(5000),
  form:textField(60),origin:textField(120),originEvidence:textField(1000),transparency:textField(60),
  clarityGrade:textField(60),cutStyle:textField(80),cutQuality:textField(80),
  lengthMm:numberField(10000),widthMm:numberField(10000),depthMm:numberField(10000),
  refractiveIndex:textField(80),specificGravity:numberField(100),fluorescence:textField(120),
  pleochroism:textField(120),microscopeNotes:textField(5000),spectroscopeNotes:textField(5000),
  certificateLab:textField(120),certificateNumber:textField(120),
  certificateDate:z.preprocess(v=>v===""?null:v,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
  certificateStatus:textField(60),barcode:textField(120),
  costCurrency:z.string().trim().length(3).optional(),askingCurrency:z.string().trim().length(3).optional(),
  jewelleryType:textField(60),metalType:textField(60),metalPurity:textField(40),
  grossWeightG:numberField(100000),metalWeightG:numberField(100000),
  ringSize:textField(40),settingStyle:textField(80),hallmark:textField(80),
  acquiredAt:z.preprocess(v=>v===""?null:v,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional())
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
    const [tests,valuations,jobs,attachments,movements,mountedStones,certificates]=await Promise.all([
      db.select().from(gemTests).where(and(eq(gemTests.itemId,id),eq(gemTests.userId,owner.id))).orderBy(desc(gemTests.testedAt)),
      db.select().from(itemValuations).where(and(eq(itemValuations.itemId,id),eq(itemValuations.userId,owner.id))).orderBy(desc(itemValuations.valuationDate)),
      db.select().from(processingJobs).where(and(eq(processingJobs.sourceItemId,id),eq(processingJobs.userId,owner.id))).orderBy(desc(processingJobs.createdAt)),
      db.select().from(itemAttachments).where(and(eq(itemAttachments.itemId,id),eq(itemAttachments.userId,owner.id))).orderBy(desc(itemAttachments.createdAt)),
      db.select().from(stockMovements).where(and(eq(stockMovements.itemId,id),eq(stockMovements.userId,owner.id))).orderBy(desc(stockMovements.createdAt)),
      db.select().from(jewelleryStones).where(and(eq(jewelleryStones.jewelleryItemId,id),eq(jewelleryStones.userId,owner.id))).orderBy(jewelleryStones.createdAt),
      db.select({id:gemCertificates.id,certificateNumber:gemCertificates.certificateNumber,issueDate:gemCertificates.issueDate,identification:gemCertificates.identification,weightCt:gemCertificates.weightCt,dimensionsMm:gemCertificates.dimensionsMm,refractiveIndex:gemCertificates.refractiveIndex}).from(gemCertificates).where(and(eq(gemCertificates.itemId,id),eq(gemCertificates.userId,owner.id))).orderBy(desc(gemCertificates.issueDate))
    ]);
    const jobOutputs=jobs.length?await db.select({
      jobId:processingJobOutputs.jobId,itemId:inventoryItems.id,sku:inventoryItems.sku,
      name:inventoryItems.name,outputWeightCt:processingJobOutputs.outputWeightCt,
      quantity:processingJobOutputs.quantity,notes:processingJobOutputs.notes
    }).from(processingJobOutputs).innerJoin(inventoryItems,eq(processingJobOutputs.itemId,inventoryItems.id))
      .where(and(eq(processingJobOutputs.userId,owner.id),inArray(processingJobOutputs.jobId,jobs.map(job=>job.id)))):[];
    const jobsWithOutputs=jobs.map(job=>({...job,outputs:jobOutputs.filter(output=>output.jobId===job.id)}));
    return Response.json({item,tests,valuations,processingJobs:jobsWithOutputs,attachments,movements,mountedStones,certificates});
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
      askingPriceLkr:p.askingPriceLkr===undefined?undefined:String(p.askingPriceLkr),
      lengthMm:p.lengthMm===undefined?undefined:String(p.lengthMm),
      widthMm:p.widthMm===undefined?undefined:String(p.widthMm),
      depthMm:p.depthMm===undefined?undefined:String(p.depthMm),
      specificGravity:p.specificGravity===undefined?undefined:String(p.specificGravity),
      grossWeightG:p.grossWeightG===undefined?undefined:String(p.grossWeightG),
      metalWeightG:p.metalWeightG===undefined?undefined:String(p.metalWeightG),
      updatedAt:new Date()
    };
    const item=await getTransactionalDb().transaction(async tx=>{
      const [current]=await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).for("update").limit(1);
      if(!current)throw new Error("not_found");
      const nextOwnership=p.ownershipType??current.ownershipType;
      const nextOwnerName=p.ownerName!==undefined?p.ownerName:current.ownerName;
      if(nextOwnership!=="business"&&!nextOwnerName?.trim())throw new Error("owner_name_required");
      const [updated]=await tx.update(inventoryItems).set(update)
        .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).returning();
      if(!updated)throw new Error("not_found");
      if(p.location!==undefined&&p.location!==current.location){
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId:id,movementType:"transfer",quantityChange:0,weightChangeCt:"0",
          fromLocation:current.location,toLocation:updated.location,reference:current.sku,
          notes:"Storage location updated from the gem dossier"
        });
      }
      if((p.ownershipType!==undefined&&p.ownershipType!==current.ownershipType)||
         (p.ownerName!==undefined&&p.ownerName!==current.ownerName)){
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId:id,movementType:"ownership_change",quantityChange:0,weightChangeCt:"0",
          fromLocation:current.location,toLocation:updated.location,reference:current.sku,
          notes:"Ownership changed from "+current.ownershipType+(current.ownerName?" ("+current.ownerName+")":"")+
            " to "+updated.ownershipType+(updated.ownerName?" ("+updated.ownerName+")":"")
        });
      }
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"inventory_item",entityId:id,action:"updated",
        details:{fields:Object.keys(p),sku:updated.sku}
      });
      return updated;
    });
    return Response.json({item});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="not_found")return Response.json({error:"not_found"},{status:404});
    if(message==="owner_name_required")return Response.json({error:"owner_name_required"},{status:400});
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
    const result=await getTransactionalDb().transaction(async tx=>{
      const [current]=await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).for("update").limit(1);
      if(!current)throw new Error("not_found");
      if(current.status==="in_processing")throw new Error("item_in_processing");
      if(current.status==="archived")return {item:current,alreadyArchived:true};
      const [mountedComponent]=await tx.select({id:jewelleryStones.id}).from(jewelleryStones)
        .where(and(eq(jewelleryStones.userId,owner.id),eq(jewelleryStones.stoneItemId,current.id))).limit(1);
      if(mountedComponent)throw new Error("item_is_mounted_component");
      const [mountedParts]=await tx.select({id:jewelleryStones.id}).from(jewelleryStones)
        .where(and(eq(jewelleryStones.userId,owner.id),eq(jewelleryStones.jewelleryItemId,current.id))).limit(1);
      if(mountedParts)throw new Error("item_has_mounted_stones");
      if(!["sold","out_of_stock","processed"].includes(current.status)){
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId:id,movementType:"archive",
          quantityChange:-current.quantity,weightChangeCt:String(-Number(current.weightCt??0)),
          fromLocation:current.location,toLocation:null,reference:current.sku,
          notes:"Stock record archived and removed from active business holdings."
        });
      }
      const [item]=await tx.update(inventoryItems).set({status:"archived",updatedAt:new Date()})
        .where(and(eq(inventoryItems.id,id),eq(inventoryItems.userId,owner.id))).returning();
      if(!item)throw new Error("not_found");
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"inventory_item",entityId:id,action:"archived",
        details:{sku:item.sku,name:item.name,previousStatus:current.status,quantityRemoved:current.quantity,weightRemovedCt:current.weightCt}
      });
      return {item,alreadyArchived:false};
    });
    return Response.json({ok:true,...result});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="not_found")return Response.json({error:"not_found"},{status:404});
    if(message==="item_in_processing"||message==="item_is_mounted_component"||message==="item_has_mounted_stones")return Response.json({error:message},{status:409});
    console.error("Gem archive failed:",error);
    return Response.json({error:"inventory_archive_failed"},{status:500});
  }
}
