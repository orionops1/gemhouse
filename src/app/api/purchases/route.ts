import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, contacts, inventoryItems, purchaseLines, purchasePayments, purchases, stockMovements, cashEntries } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";

export const dynamic="force-dynamic";

const optionalNumber=(max=100000000000)=>z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().min(0).max(max).optional());
const optionalText=(max:number)=>z.preprocess(v=>v===""||v===null?undefined:v,z.string().trim().max(max).optional());
const newItemSchema=z.object({
  sku:z.string().trim().min(2).max(40),name:z.string().trim().min(2).max(160),
  itemType:z.enum(["gemstone","gem_parcel","jewellery","precious_metal","tool","workshop_material"]).default("gemstone"),
  gemstoneSpecies:optionalText(80),variety:optionalText(80),colour:optionalText(60),treatment:optionalText(120),
  cutShape:optionalText(80),form:optionalText(60),origin:optionalText(120),transparency:optionalText(60),
  clarityGrade:optionalText(60),cutStyle:optionalText(80),cutQuality:optionalText(80),
  weightCt:optionalNumber(100000),location:optionalText(120),
  ownershipType:z.literal("business").default("business"),
  ownerName:optionalText(160),notes:optionalText(3000)
}).strict();
const lineSchema=z.object({
  itemId:z.string().uuid().optional(),newItem:newItemSchema.optional(),
  quantity:z.coerce.number().int().min(1).max(1000000),
  weightCt:optionalNumber(100000),
  unitCost:z.coerce.number().finite().positive().max(100000000000),
  notes:optionalText(1000)
}).strict().superRefine((v,ctx)=>{
  if(Boolean(v.itemId)===Boolean(v.newItem))ctx.addIssue({code:"custom",message:"Choose one existing item or enter a new item.",path:["itemId"]});
  if(v.newItem?.itemType==="gemstone" && v.quantity!==1)ctx.addIssue({code:"custom",message:"An individual gemstone is one specimen record.",path:["quantity"]});
  if(v.newItem?.itemType==="gem_parcel" && (v.quantity!==1 || !v.weightCt || v.weightCt<=0))ctx.addIssue({code:"custom",message:"A gem parcel is one specimen record and needs a carat weight.",path:["weightCt"]});
});
const schema=z.object({
  purchaseNumber:z.string().trim().max(50).optional(),
  supplierId:z.string().uuid().optional(),
  purchasedAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  exchangeRateToLkr:z.coerce.number().finite().positive().max(100000000).default(1),
  fees:z.coerce.number().finite().min(0).max(100000000000).default(0),
  amountPaid:z.coerce.number().finite().min(0).max(100000000000).default(0),
  paymentMethod:optionalText(80),reference:optionalText(160),notes:optionalText(3000),
  lines:z.array(lineSchema).min(1).max(100)
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const rows=await getDb().select().from(purchases).where(eq(purchases.userId,owner.id)).orderBy(desc(purchases.purchasedAt));
    const ids=rows.map(row=>row.id);
    const [lines,payments]=ids.length?await Promise.all([
      getDb().select({
        id:purchaseLines.id,purchaseId:purchaseLines.purchaseId,itemId:inventoryItems.id,
        sku:inventoryItems.sku,name:inventoryItems.name,quantity:purchaseLines.quantity,
        weightCt:purchaseLines.weightCt,unitCost:purchaseLines.unitCost,lineTotal:purchaseLines.lineTotal,
        notes:purchaseLines.notes
      }).from(purchaseLines).innerJoin(inventoryItems,eq(purchaseLines.itemId,inventoryItems.id))
        .where(eq(purchaseLines.userId,owner.id)),
      getDb().select().from(purchasePayments)
        .where(and(eq(purchasePayments.userId,owner.id),inArray(purchasePayments.purchaseId,ids)))
        .orderBy(desc(purchasePayments.paidAt),desc(purchasePayments.createdAt))
    ]):[[],[]];
    return Response.json({purchases:rows.map(row=>({...row,
      lines:lines.filter(line=>line.purchaseId===row.id),
      payments:payments.filter(payment=>payment.purchaseId===row.id)
    }))});
  }catch(error){console.error("Purchases read failed:",error);return Response.json({error:"purchases_unavailable"},{status:503});}
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    if(v.amountPaid>v.fees+v.lines.reduce((sum,line)=>sum+line.unitCost*line.quantity,0))
      return Response.json({error:"payment_exceeds_total"},{status:400});
    if(new Set(v.lines.filter(line=>line.itemId).map(line=>line.itemId)).size!==v.lines.filter(line=>line.itemId).length)
      return Response.json({error:"duplicate_item_line"},{status:400});
    const subtotal=v.lines.reduce((sum,line)=>sum+line.unitCost*line.quantity,0);
    const total=subtotal+v.fees;
    const paymentStatus=v.amountPaid===0?"unpaid":v.amountPaid>=total?"paid":"partial";
    const result=await getTransactionalDb().transaction(async tx=>{
      if(v.supplierId){
        const [supplier]=await tx.select({id:contacts.id}).from(contacts).where(and(eq(contacts.id,v.supplierId),eq(contacts.userId,owner.id))).limit(1);
        if(!supplier)throw new Error("purchase_supplier_not_found");
      }
      const purchaseNumber=isAutoNumber(v.purchaseNumber)?await nextDocumentNumber(tx,owner.id,"PUR"):v.purchaseNumber!.trim();
      const [purchase]=await tx.insert(purchases).values({
        userId:owner.id,supplierId:v.supplierId??null,purchaseNumber,purchasedAt:v.purchasedAt,
        currency:v.currency,exchangeRateToLkr:String(v.exchangeRateToLkr),subtotal:String(subtotal),fees:String(v.fees),
        total:String(total),amountPaid:String(v.amountPaid),status:"received",paymentStatus,
        reference:v.reference??null,notes:v.notes??null
      }).returning();
      if(!purchase)throw new Error("purchase_create_failed");
      const createdItems=[];
      for(const line of v.lines){
        let itemId:string;let sku:string;let itemLocation:string|null=null;let priorQuantity=0;let priorUnitCost=0;let priorWeight=0;let isParcel=false;
        if(line.newItem){
          const ni=line.newItem;
          isParcel=ni.itemType==="gem_parcel";
          const [item]=await tx.insert(inventoryItems).values({
            userId:owner.id,sku:ni.sku,name:ni.name,itemType:ni.itemType,
            gemstoneSpecies:ni.gemstoneSpecies??null,variety:ni.variety??null,colour:ni.colour??null,
            treatment:ni.treatment??null,cutShape:ni.cutShape??null,form:ni.form??null,origin:ni.origin??null,
            transparency:ni.transparency??null,clarityGrade:ni.clarityGrade??null,cutStyle:ni.cutStyle??null,
            cutQuality:ni.cutQuality??null,weightCt:ni.weightCt===undefined?(line.weightCt===undefined?null:String(line.weightCt)):String(ni.weightCt),
            quantity:0,unit:"pcs",ownershipType:ni.ownershipType,ownerName:ni.ownerName??null,
            location:ni.location??null,status:"in_stock",notes:ni.notes??null,costCurrency:"LKR"
          }).returning({id:inventoryItems.id,sku:inventoryItems.sku,location:inventoryItems.location});
          if(!item)throw new Error("purchase_item_create_failed");
          itemId=item.id;sku=item.sku;itemLocation=item.location;
        }else{
          const [item]=await tx.select().from(inventoryItems).where(and(eq(inventoryItems.id,line.itemId!),eq(inventoryItems.userId,owner.id))).for("update").limit(1);
          if(!item)throw new Error("purchase_item_not_found");
          if(item.status==="archived")throw new Error("purchase_item_archived");
          if(item.ownershipType!=="business")throw new Error("purchase_non_business_item");
          if(!["in_stock","out_of_stock"].includes(item.status))throw new Error("purchase_item_not_available");
          if(item.itemType==="gemstone" && (line.quantity!==1 || item.quantity>0))throw new Error("individual_gemstone_requires_new_record");
          if(item.itemType==="gem_parcel" && (line.quantity!==1 || !line.weightCt || line.weightCt<=0))throw new Error("parcel_purchase_requires_one_weighted_parcel");
          itemId=item.id;sku=item.sku;itemLocation=item.location;priorQuantity=item.quantity;isParcel=item.itemType==="gem_parcel";
          priorUnitCost=Number(item.purchaseCostLkr??0);priorWeight=Number(item.weightCt??0);
        }
        const feeShare=subtotal>0?(v.fees*(line.unitCost*line.quantity/subtotal))/line.quantity:0;
        const newUnitCostLkr=(line.unitCost+feeShare)*v.exchangeRateToLkr;
        const newQuantity=isParcel?1:priorQuantity+line.quantity;
        const averageCostLkr=isParcel?priorUnitCost+newUnitCostLkr:(newQuantity>0?((priorUnitCost*priorQuantity)+(newUnitCostLkr*line.quantity))/newQuantity:newUnitCostLkr);
        const [updated]=await tx.update(inventoryItems).set({
          quantity:newQuantity,status:"in_stock",purchaseCostLkr:String(averageCostLkr),costCurrency:"LKR",
          weightCt:line.weightCt!==undefined?String(priorWeight+line.weightCt):undefined,updatedAt:new Date()
        }).where(and(eq(inventoryItems.id,itemId),eq(inventoryItems.userId,owner.id))).returning({id:inventoryItems.id});
        if(!updated)throw new Error("purchase_stock_update_failed");
        const lineTotal=line.unitCost*line.quantity;
        await tx.insert(purchaseLines).values({
          userId:owner.id,purchaseId:purchase.id,itemId,quantity:line.quantity,
          weightCt:line.weightCt===undefined?null:String(line.weightCt),
          unitCost:String(line.unitCost),lineTotal:String(lineTotal),notes:line.notes??null
        });
        await tx.insert(stockMovements).values({
          userId:owner.id,itemId,movementType:"purchase",quantityChange:isParcel?0:line.quantity,
          weightChangeCt:line.weightCt===undefined?"0":String(line.weightCt),
          toLocation:itemLocation,reference:purchaseNumber,notes:isParcel?"Gem parcel weight received":"Stock received from purchase"
        });
        createdItems.push({id:itemId,sku});
      }
      if(v.amountPaid>0){
        const receiptNumber=await nextDocumentNumber(tx,owner.id,"SUP-RCT");
        await tx.insert(purchasePayments).values({
          userId:owner.id,purchaseId:purchase.id,
          receiptNumber,
          amount:String(v.amountPaid),currency:v.currency,paidAt:v.purchasedAt,
          paymentMethod:v.paymentMethod??"cash",reference:v.reference??null,
          notes:"Initial payment recorded with purchase.",createdAt:new Date()
        });
        await tx.insert(cashEntries).values({
          userId:owner.id,entryType:"expense",category:"gem_purchase",entryDate:v.purchasedAt,
          description:"Purchase "+purchaseNumber,amount:String(v.amountPaid),currency:v.currency,
          exchangeRateToLkr:String(v.exchangeRateToLkr),contactId:v.supplierId??null,
          purchaseId:purchase.id,paymentMethod:v.paymentMethod??null,reference:v.reference??receiptNumber
        });
      }
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"purchase",entityId:purchase.id,action:"created",
        details:{purchaseNumber,lineCount:v.lines.length,total,currency:v.currency,createdItems}
      });
      return {purchase,items:createdItems};
    });
    return Response.json(result,{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("purchases_user_number_unique"))return Response.json({error:"duplicate_purchase_number"},{status:409});
    if(message==="purchase_supplier_not_found"||message==="purchase_item_not_found")return Response.json({error:message},{status:404});
    if(message==="purchase_item_archived"||message==="purchase_item_not_available"||message==="purchase_non_business_item"||message==="parcel_purchase_requires_one_weighted_parcel"||message==="individual_gemstone_requires_new_record")return Response.json({error:message},{status:400});
    console.error("Purchase create failed:",error);
    return Response.json({error:"purchase_create_failed"},{status:500});
  }
}
