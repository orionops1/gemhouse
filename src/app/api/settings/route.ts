import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents,businessSettings } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const optionalText=(max:number)=>z.preprocess(value=>value===""||value===null?null:value,z.string().trim().max(max).nullable());
const schema=z.object({
 businessName:z.string().trim().min(2).max(160),
 registeredName:optionalText(200),
 businessRegistrationNumber:optionalText(100),
 taxRegistrationNumber:optionalText(100),
 address:optionalText(1000),
 phone:optionalText(60),
 email:z.preprocess(value=>value===""||value===null?null:value,z.string().trim().email().max(200).nullable()),
 website:z.preprocess(value=>{
  if(value===""||value===null||value===undefined)return null;
  const trimmed=String(value).trim();
  if(!trimmed)return null;
  if(/^https?:\/\//i.test(trimmed))return trimmed;
  if(/^[a-z][a-z0-9+.-]*:/i.test(trimmed))return trimmed;
  return "https://"+trimmed;
 },z.string().trim().url().max(240).refine(url=>/^https?:\/\//i.test(url),"Website must use http:// or https://").nullable()),
 invoiceFooter:optionalText(500)
}).strict();

const defaults={
 businessName:"Disanayake Gem Studio",registeredName:null,businessRegistrationNumber:null,
 taxRegistrationNumber:null,address:null,phone:null,email:null,website:null,
 invoiceFooter:"Thank you for your business."
};

export async function GET(request:Request){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 try{
  const [settings]=await getDb().select().from(businessSettings).where(eq(businessSettings.userId,owner.id)).limit(1);
  return Response.json({settings:settings||defaults},{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("Business settings read failed:",error);
  return Response.json({error:"settings_unavailable"},{status:503});
 }
}

export async function PUT(request:Request){
 const owner=await getOwner(request);
 if(!owner)return Response.json({error:"unauthorized"},{status:401});
 try{
  const parsed=schema.safeParse(await request.json());
  if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
  const value=parsed.data;
  const settings=await getTransactionalDb().transaction(async tx=>{
   const [saved]=await tx.insert(businessSettings).values({
    userId:owner.id,businessName:value.businessName,registeredName:value.registeredName,
    businessRegistrationNumber:value.businessRegistrationNumber,taxRegistrationNumber:value.taxRegistrationNumber,
    address:value.address,phone:value.phone,email:value.email,website:value.website,
    invoiceFooter:value.invoiceFooter,updatedAt:new Date()
   }).onConflictDoUpdate({
    target:businessSettings.userId,
    set:{
     businessName:value.businessName,registeredName:value.registeredName,
     businessRegistrationNumber:value.businessRegistrationNumber,taxRegistrationNumber:value.taxRegistrationNumber,
     address:value.address,phone:value.phone,email:value.email,website:value.website,
     invoiceFooter:value.invoiceFooter,updatedAt:new Date()
    }
   }).returning();
   if(!saved)throw new Error("settings_save_failed");
   await tx.insert(auditEvents).values({
    userId:owner.id,entityType:"business_settings",entityId:saved.id,action:"updated",
    details:{businessName:saved.businessName}
   });
   return saved;
  });
  return Response.json({settings});
 }catch(error){
  console.error("Business settings save failed:",error);
  return Response.json({error:"settings_save_failed"},{status:500});
 }
}
