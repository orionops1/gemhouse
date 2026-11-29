import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { contacts, inventoryItems, processingJobOutputs, processingJobs } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const optionalDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const optionalNumber=(max=100000000000)=>z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().min(0).max(max).optional());
const schema=z.object({
  jobNumber:z.string().trim().min(2).max(40),
  jobType:z.enum(["cutting","heat_treatment","repolishing","repair","testing","other"]),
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
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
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
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success) return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    const db=getDb();
    const [source]=await db.select({id:inventoryItems.id,sku:inventoryItems.sku})
      .from(inventoryItems).where(and(eq(inventoryItems.id,v.sourceItemId),eq(inventoryItems.userId,owner.id))).limit(1);
    if(!source) return Response.json({error:"source_item_not_found"},{status:404});
    const outputIds=[...new Set([...v.outputs.map(output=>output.itemId),...(v.resultItemId?[v.resultItemId]:[])])];
    const outputItems=outputIds.length?await db.select({id:inventoryItems.id}).from(inventoryItems)
      .where(and(eq(inventoryItems.userId,owner.id),inArray(inventoryItems.id,outputIds))):[];
    if(outputItems.length!==outputIds.length) return Response.json({error:"result_item_not_found"},{status:404});
    if(outputIds.includes(v.sourceItemId)) return Response.json({error:"source_cannot_be_result"},{status:400});
    if(v.serviceContactId) {
      const [contact]=await db.select({id:contacts.id}).from(contacts)
        .where(and(eq(contacts.id,v.serviceContactId),eq(contacts.userId,owner.id))).limit(1);
      if(!contact) return Response.json({error:"service_contact_not_found"},{status:404});
    }
    const outputTotal=v.outputs.length>0&&v.outputs.every(output=>output.outputWeightCt!==undefined)
      ? v.outputs.reduce((sum,output)=>sum+(output.outputWeightCt??0),0) : v.outputWeightCt;
    const yieldPercent=v.inputWeightCt && outputTotal!==undefined && outputTotal!==null
      ? Math.round((outputTotal/v.inputWeightCt)*100000)/1000 : undefined;
    const [job]=await db.insert(processingJobs).values({
      userId:owner.id,jobNumber:v.jobNumber,jobType:v.jobType,sourceItemId:v.sourceItemId,
      resultItemId:v.outputs[0]?.itemId??v.resultItemId??null,serviceContactId:v.serviceContactId??null,status:v.status,
      startedAt:v.startedAt??null,completedAt:v.completedAt??null,
      inputWeightCt:v.inputWeightCt===undefined?null:String(v.inputWeightCt),
      outputWeightCt:outputTotal===undefined?null:String(outputTotal),
      yieldPercent:yieldPercent===undefined?null:String(yieldPercent),
      temperatureC:v.temperatureC===undefined?null:String(v.temperatureC),
      durationHours:v.durationHours===undefined?null:String(v.durationHours),
      costLkr:v.costLkr===undefined?null:String(v.costLkr),currency:v.currency,
      treatmentDetails:v.treatmentDetails??null,notes:v.notes??null
    }).returning();
    if(!job) return Response.json({error:"processing_job_create_failed"},{status:500});
    if(v.outputs.length) {
      await db.insert(processingJobOutputs).values(v.outputs.map(output=>({
        userId:owner.id,jobId:job.id,itemId:output.itemId,
        outputWeightCt:output.outputWeightCt===undefined?null:String(output.outputWeightCt),
        quantity:output.quantity,notes:output.notes??null
      })));
    }
    await recordAudit(owner.id,"processing_job",job.id,"created",{jobNumber:job.jobNumber,jobType:job.jobType,sourceSku:source.sku});
    return Response.json({job},{status:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("processing_jobs_user_number_unique")) return Response.json({error:"duplicate_job_number"},{status:409});
    console.error("Processing job create failed:",error);
    return Response.json({error:"processing_job_create_failed"},{status:500});
  }
}
