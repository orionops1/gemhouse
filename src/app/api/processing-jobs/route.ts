import { and, desc, eq, inArray } from "drizzle-orm";
import {businessDate} from "@/lib/dates";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, contacts, inventoryItems, processingJobOutputs, processingJobs, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const optionalDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const optionalNumber=(max=100000000000)=>z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().min(0).max(max).optional());
const schema=z.object({
  jobNumber:z.string().trim().min(2).max(40),
  jobType:z.enum(["cutting","preforming","faceting","heat_treatment","repolishing","repair","testing","other"]),
  sourceItemId:z.string().uuid(),
  resultItemId:z.string().uuid().optional(),
  serviceContactId:z.string().uuid().optional(),
  status:z.enum(["planned","in_progress","awaiting_return","completed","cancelled"]).default("planned"),
  startedAt:optionalDate,completedAt:optionalDate,
  inputWeightCt:optionalNumber(100000),outputWeightCt:optionalNumber(100000),
  temperatureC:optionalNumber(3000),durationHours:optionalNumber(100000),
  costLkr:optionalNumber(),currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  outputs:z.array(z.object({itemId:z.string().uuid(),outputWeightCt:optionalNumber(100000),quantity:z.coerce.number().int().min(1).max(1000000).default(1),notes:z.string().trim().max(1000).optional()})).max(100).default([]),
  treatmentDetails:z.string().trim().max(3000).optional(),notes:z.string().trim().max(3000).optional()
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try {
    const rows=await getDb().select().from(processingJobs)
      .where(eq(processingJobs.userId,owner.id)).orderBy(desc(processingJobs.createdAt)).limit(500);
    return Response.json({jobs:rows});
  } catch(error) {
    console.error("Processing jobs read failed:",error);
    return Response.json({error:"processing_jobs_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    if(v.status==="cancelled" && v.outputs.length>0)return Response.json({error:"cancelled_job_cannot_have_outputs"},{status:400});
    if(v.outputs.length>0 && v.jobType!=="cutting")return Response.json({error:"result_stones_only_for_cutting"},{status:400});
    const outputIds=[...new Set([...v.outputs.map(output=>output.itemId),...(v.resultItemId?[v.resultItemId]:[])])];
    if(outputIds.includes(v.sourceItemId))return Response.json({error:"source_cannot_be_result"},{status:400});
    if(v.outputs.length!==new Set(v.outputs.map(output=>output.itemId)).size)
      return Response.json({error:"duplicate_output_item"},{status:400});

    const result=await getTransactionalDb().transaction(async tx=>{
      const [source]=await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.id,v.sourceItemId),eq(inventoryItems.userId,owner.id))).for("update").limit(1);
      if(!source)throw new Error("source_item_not_found");
      if(!["in_stock","reserved"].includes(source.status))throw new Error("source_item_not_available");
      let serviceName="Offsite processing";
      if(v.serviceContactId){
        const [contact]=await tx.select({id:contacts.id,name:contacts.name}).from(contacts)
          .where(and(eq(contacts.id,v.serviceContactId),eq(contacts.userId,owner.id))).limit(1);
        if(!contact)throw new Error("service_contact_not_found");
        serviceName=contact.name;
      }
      const serviceLocation=v.jobType==="testing"?(source.location??"On-site testing"):"With "+serviceName;
      const outputIdsLocal=[...new Set([...v.outputs.map(output=>output.itemId),...(v.resultItemId?[v.resultItemId]:[])])];
      const outputItems=outputIdsLocal.length?await tx.select({id:inventoryItems.id,status:inventoryItems.status,itemType:inventoryItems.itemType,quantity:inventoryItems.quantity,purchaseCostLkr:inventoryItems.purchaseCostLkr})
        .from(inventoryItems).where(and(eq(inventoryItems.userId,owner.id),inArray(inventoryItems.id,outputIdsLocal))).for("update"):[];
      if(outputItems.length!==outputIdsLocal.length)throw new Error("result_item_not_found");
      if(outputItems.some(item=>!["in_stock","reserved"].includes(item.status)))throw new Error("result_item_not_available");
      if(v.status==="completed" && v.jobType==="cutting" && v.outputs.length===0)
        throw new Error("cutting_outputs_required");
      if(v.status==="completed" && v.jobType==="cutting" && v.outputs.some(output=>!output.outputWeightCt||output.outputWeightCt<=0))
        throw new Error("cutting_output_weights_required");

      const outputTotal=v.outputs.length>0&&v.outputs.every(output=>output.outputWeightCt!==undefined)
        ?v.outputs.reduce((sum,output)=>sum+(output.outputWeightCt??0),0):v.outputWeightCt;
      const inputWeight=v.inputWeightCt??(source.weightCt?Number(source.weightCt):undefined);
      if(v.status==="completed"&&v.jobType==="cutting"&&inputWeight!==undefined&&outputTotal!==undefined&&outputTotal>inputWeight+0.0005)
        throw new Error("cutting_output_exceeds_input");
      const yieldPercent=inputWeight&&outputTotal!==undefined&&outputTotal!==null
        ?Math.round((outputTotal/inputWeight)*100000)/1000:undefined;
      const [job]=await tx.insert(processingJobs).values({
        userId:owner.id,jobNumber:v.jobNumber,jobType:v.jobType,sourceItemId:v.sourceItemId,
        resultItemId:v.outputs[0]?.itemId??v.resultItemId??null,serviceContactId:v.serviceContactId??null,status:v.status,
        sourceLocation:source.location??null,serviceLocation,
        startedAt:v.startedAt??null,completedAt:v.completedAt??(v.status==="completed"?businessDate():null),
        inputWeightCt:inputWeight===undefined?null:String(inputWeight),
        outputWeightCt:outputTotal===undefined?null:String(outputTotal),
        yieldPercent:yieldPercent===undefined?null:String(yieldPercent),
        temperatureC:v.temperatureC===undefined?null:String(v.temperatureC),
        durationHours:v.durationHours===undefined?null:String(v.durationHours),
        costLkr:v.costLkr===undefined?null:String(v.costLkr),currency:v.currency,
        treatmentDetails:v.treatmentDetails??null,notes:v.notes??null
      }).returning();
      if(!job)throw new Error("processing_job_create_failed");

      if(v.outputs.length){
        await tx.insert(processingJobOutputs).values(v.outputs.map(output=>({
          userId:owner.id,jobId:job.id,itemId:output.itemId,
          outputWeightCt:output.outputWeightCt===undefined?null:String(output.outputWeightCt),
          quantity:output.quantity,notes:output.notes??null
        })));
      }
      if(v.jobType!=="testing" && (["in_progress","awaiting_return"].includes(v.status)||(v.status==="planned"&&v.outputs.length>0))){
        await tx.update(inventoryItems).set({status:"in_processing",location:serviceLocation,updatedAt:new Date()})
          .where(and(eq(inventoryItems.id,source.id),eq(inventoryItems.userId,owner.id)));
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId:source.id,movementType:"processing_out",quantityChange:0,weightChangeCt:"0",
          fromLocation:source.location,toLocation:serviceLocation,reference:v.jobNumber,notes:"Sent for "+v.jobType
        });
      }else if(v.jobType!=="testing" && v.status==="completed"){
        const sourceProcessed=v.jobType==="cutting"&&v.outputs.length>0;
        if(sourceProcessed){
          const sourceCost=Number(source.purchaseCostLkr??0)*(source.itemType==="gem_parcel"?1:source.quantity);
          const totalOutputWeight=v.outputs.reduce((sum,output)=>sum+(output.outputWeightCt??0),0);
          for(const output of v.outputs){
            const outputItem=outputItems.find(item=>item.id===output.itemId);
            if(!outputItem)throw new Error("result_item_not_found");
            const allocatedCost=sourceCost*(Number(output.outputWeightCt)/totalOutputWeight);
            const existingCost=Number(outputItem.purchaseCostLkr??0)*(outputItem.itemType==="gem_parcel"?1:outputItem.quantity);
            const combinedCost=existingCost+allocatedCost;
            const storedCost=outputItem.itemType==="gem_parcel"?combinedCost:combinedCost/Math.max(1,outputItem.quantity);
            await tx.update(inventoryItems).set({purchaseCostLkr:String(storedCost),costCurrency:"LKR"})
              .where(and(eq(inventoryItems.id,outputItem.id),eq(inventoryItems.userId,owner.id)));
          }
        }
        await tx.update(inventoryItems).set({
          status:sourceProcessed?"processed":"in_stock",
          location:source.location,
          purchaseCostLkr:sourceProcessed?"0":undefined,
          weightCt:!sourceProcessed&&outputTotal!==undefined?String(outputTotal):undefined,
          updatedAt:new Date()
        }).where(and(eq(inventoryItems.id,source.id),eq(inventoryItems.userId,owner.id)));
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId:source.id,movementType:sourceProcessed?"processing_completed":"processing_return",
          quantityChange:0,weightChangeCt:inputWeight!==undefined&&outputTotal!==undefined?String(outputTotal-inputWeight):"0",
          fromLocation:serviceLocation,toLocation:source.location,reference:v.jobNumber,
          notes:sourceProcessed?"Source specimen processed into linked output stones":"Processing completed"
        });
      }
      if(v.outputs.length){
        for(const output of v.outputs){
          const completed=v.status==="completed";
          await tx.update(inventoryItems).set({
            status:completed?"in_stock":"in_processing",
            location:completed?source.location:serviceLocation,
            weightCt:completed&&output.outputWeightCt!==undefined?String(output.outputWeightCt):undefined,
            updatedAt:new Date()
          }).where(and(eq(inventoryItems.id,output.itemId),eq(inventoryItems.userId,owner.id)));
          if(completed){
            await tx.insert(stockMovements).values({
              userId:owner.id,itemId:output.itemId,movementType:"processing_output",
              quantityChange:0,weightChangeCt:"0",fromLocation:serviceLocation,toLocation:source.location,
              reference:v.jobNumber,notes:"Result stone recorded from processing job"
            });
          }
        }
      }
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"processing_job",entityId:job.id,action:"created",
        details:{jobNumber:job.jobNumber,jobType:job.jobType,sourceSku:source.sku,status:job.status,outputCount:v.outputs.length}
      });
      return {job};
    });
    return Response.json(result,{status:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(["source_item_not_found","result_item_not_found","service_contact_not_found"].includes(message))return Response.json({error:message},{status:404});
    if(["source_item_not_available","result_item_not_available"].includes(message))return Response.json({error:message},{status:409});
    if(["cutting_outputs_required","duplicate_output_item","result_stones_only_for_cutting","result_quantity_mismatch","cutting_output_exceeds_input"].includes(message))return Response.json({error:message},{status:400});
    if(message.includes("processing_jobs_user_number_unique"))return Response.json({error:"duplicate_job_number"},{status:409});
    console.error("Processing job create failed:",error);
    return Response.json({error:"processing_job_create_failed"},{status:500});
  }
}
