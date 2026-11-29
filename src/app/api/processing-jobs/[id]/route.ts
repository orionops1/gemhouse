import { and, eq } from "drizzle-orm";
import {businessDate} from "@/lib/dates";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, inventoryItems, processingJobOutputs, processingJobs, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.object({
  status:z.enum(["in_progress","awaiting_return","completed","cancelled"]),
  outputWeightCt:z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().positive().max(100000).optional()),
  notes:z.string().trim().max(3000).optional()
}).strict();

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  if(!z.string().uuid().safeParse(id).success)return Response.json({error:"invalid_id"},{status:400});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    const result=await getTransactionalDb().transaction(async tx=>{
      const [job]=await tx.select().from(processingJobs)
        .where(and(eq(processingJobs.id,id),eq(processingJobs.userId,owner.id))).for("update").limit(1);
      if(!job)throw new Error("processing_job_not_found");
      if(["completed","cancelled"].includes(job.status))throw new Error("processing_job_already_closed");
      const [source]=await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.id,job.sourceItemId),eq(inventoryItems.userId,owner.id))).for("update").limit(1);
      if(!source)throw new Error("source_item_not_found");
      const outputs=await tx.select({id:inventoryItems.id,sku:inventoryItems.sku,itemType:inventoryItems.itemType,quantity:inventoryItems.quantity,purchaseCostLkr:inventoryItems.purchaseCostLkr,outputWeightCt:processingJobOutputs.outputWeightCt,outputQuantity:processingJobOutputs.quantity})
        .from(processingJobOutputs).innerJoin(inventoryItems,eq(processingJobOutputs.itemId,inventoryItems.id))
        .where(and(eq(processingJobOutputs.jobId,job.id),eq(processingJobOutputs.userId,owner.id)));
      const sourceLocation=job.sourceLocation??source.location;
      const serviceLocation=job.serviceLocation??"Offsite processing";
      const isActive=["in_progress","awaiting_return"].includes(v.status);
      const measuredInput=Number(job.inputWeightCt??source.weightCt??0);
      const measuredOutput=outputs.reduce((sum,output)=>sum+Number(output.outputWeightCt??0),0);
      if(v.status==="completed"&&job.jobType==="cutting"&&outputs.length>0&&measuredInput>0&&measuredOutput>measuredInput+0.0005)
        throw new Error("cutting_output_exceeds_input");
      if(job.jobType!=="testing"){
        if(isActive){
          if(source.status!=="in_processing"){
            await tx.insert(stockMovements).values({
              userId:owner.id,itemId:source.id,movementType:"processing_out",quantityChange:0,weightChangeCt:"0",
              fromLocation:source.location,toLocation:serviceLocation,reference:job.jobNumber,notes:"Sent for "+job.jobType
            });
          }
          await tx.update(inventoryItems).set({status:"in_processing",location:serviceLocation,updatedAt:new Date()})
            .where(and(eq(inventoryItems.id,source.id),eq(inventoryItems.userId,owner.id)));
          if(outputs.length){
            for(const output of outputs)await tx.update(inventoryItems).set({status:"in_processing",location:serviceLocation,updatedAt:new Date()})
              .where(and(eq(inventoryItems.id,output.id),eq(inventoryItems.userId,owner.id)));
          }
        }else{
          const completed=v.status==="completed";
          const sourceProcessed=completed&&job.jobType==="cutting"&&outputs.length>0;
          const returnLocation=sourceLocation??null;
          if(sourceProcessed){
            if(outputs.some(output=>!output.outputWeightCt||Number(output.outputWeightCt)<=0))throw new Error("cutting_output_weights_required");
            const sourceCost=Number(source.purchaseCostLkr??0)*(source.itemType==="gem_parcel"?1:source.quantity);
            const totalOutputWeight=outputs.reduce((sum,output)=>sum+Number(output.outputWeightCt??0),0);
            for(const output of outputs){
              const allocatedCost=sourceCost*(Number(output.outputWeightCt)/totalOutputWeight);
              const existingCost=Number(output.purchaseCostLkr??0)*(output.itemType==="gem_parcel"?1:output.quantity);
              const combinedCost=existingCost+allocatedCost;
              const storedCost=output.itemType==="gem_parcel"?combinedCost:combinedCost/Math.max(1,output.quantity);
              await tx.update(inventoryItems).set({purchaseCostLkr:String(storedCost),costCurrency:"LKR"})
                .where(and(eq(inventoryItems.id,output.id),eq(inventoryItems.userId,owner.id)));
            }
          }
          if(source.status==="in_processing"||job.status!=="planned"){
            await tx.insert(stockMovements).values({
              userId:owner.id,itemId:source.id,movementType:completed?(sourceProcessed?"processing_completed":"processing_return"):"processing_cancelled",
              quantityChange:0,weightChangeCt:completed&&v.outputWeightCt!==undefined&&job.inputWeightCt!==null
                ?String(v.outputWeightCt-Number(job.inputWeightCt)):"0",
              fromLocation:source.location??serviceLocation,toLocation:returnLocation,
              reference:job.jobNumber,notes:completed?"Processing job completed":"Processing job cancelled; source returned"
            });
          }
          await tx.update(inventoryItems).set({
            status:sourceProcessed?"processed":"in_stock",location:returnLocation,
            purchaseCostLkr:sourceProcessed?"0":undefined,
            weightCt:completed&&!sourceProcessed&&v.outputWeightCt!==undefined?String(v.outputWeightCt):undefined,
            updatedAt:new Date()
          }).where(and(eq(inventoryItems.id,source.id),eq(inventoryItems.userId,owner.id)));
          for(const output of outputs){
            await tx.update(inventoryItems).set({
              status:"in_stock",location:returnLocation,
              weightCt:completed&&output.outputWeightCt!==null?String(output.outputWeightCt):undefined,
              updatedAt:new Date()
            }).where(and(eq(inventoryItems.id,output.id),eq(inventoryItems.userId,owner.id)));
            await tx.insert(stockMovements).values({
              userId:owner.id,itemId:output.id,movementType:completed?"processing_output":"processing_output_cancelled",
              quantityChange:0,weightChangeCt:"0",fromLocation:serviceLocation,toLocation:returnLocation,
              reference:job.jobNumber,notes:completed?"Output stone returned from processing":"Reserved output released after cancellation"
            });
          }
        }
      }
      const [updated]=await tx.update(processingJobs).set({
        status:v.status,
        outputWeightCt:v.outputWeightCt===undefined?job.outputWeightCt:String(v.outputWeightCt),
        completedAt:v.status==="completed"?businessDate():job.completedAt,
        notes:v.notes??job.notes,updatedAt:new Date()
      }).where(and(eq(processingJobs.id,job.id),eq(processingJobs.userId,owner.id))).returning();
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"processing_job",entityId:job.id,action:"status_changed",
        details:{jobNumber:job.jobNumber,from:job.status,to:v.status,sourceSku:source.sku,outputCount:outputs.length}
      });
      return {job:updated,outputCount:outputs.length};
    });
    return Response.json(result);
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="processing_job_not_found"||message==="source_item_not_found")return Response.json({error:message},{status:404});
    if(message==="processing_job_already_closed"||message==="cutting_output_weights_required"||message==="cutting_output_exceeds_input")return Response.json({error:message},{status:409});
    console.error("Processing job status update failed:",error);
    return Response.json({error:"processing_job_update_failed"},{status:500});
  }
}
