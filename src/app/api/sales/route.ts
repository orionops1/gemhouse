import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, cashEntries, contacts, inventoryItems, jewelleryStones, saleLines, salePayments, sales, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";

export const dynamic="force-dynamic";

const optionalText=(max:number)=>z.preprocess(v=>v===""||v===null?undefined:v,z.string().trim().max(max).optional());
const optionalDate=z.preprocess(v=>v===""||v===null?undefined:v,z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional());
const lineSchema=z.object({
  itemId:z.string().uuid(),
  quantity:z.coerce.number().int().min(1).max(1000000).default(1),
  weightCt:z.preprocess(v=>v===""||v===null?undefined:v,z.coerce.number().finite().positive().max(100000).optional()),
  unitPrice:z.coerce.number().finite().positive().max(100000000000),
  notes:optionalText(1000)
}).strict();
const schema=z.object({
  invoiceNumber:z.string().trim().max(50).optional(),
  customerId:z.string().uuid(),
  soldAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate:optionalDate,
  currency:z.enum(["LKR","USD","EUR","GBP","AED"]).default("LKR"),
  exchangeRateToLkr:z.coerce.number().finite().positive().max(100000000).default(1),
  discount:z.coerce.number().finite().min(0).max(100000000000).default(0),
  taxRate:z.coerce.number().finite().min(0).max(100).default(0),
  amountPaid:z.coerce.number().finite().min(0).max(100000000000).default(0),
  paymentMethod:optionalText(80),reference:optionalText(160),notes:optionalText(3000),
  lines:z.array(lineSchema).min(1).max(100)
}).strict();

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const rows=await getDb().select().from(sales).where(eq(sales.userId,owner.id)).orderBy(desc(sales.soldAt));
    const [lines,payments]=rows.length?await Promise.all([
      getDb().select({
        id:saleLines.id,saleId:saleLines.saleId,itemId:inventoryItems.id,sku:inventoryItems.sku,
        name:inventoryItems.name,unit:inventoryItems.unit,quantity:saleLines.quantity,weightCt:saleLines.weightCt,itemWeightCt:inventoryItems.weightCt,
        unitPrice:saleLines.unitPrice,costAtSale:saleLines.costAtSale,lineTotal:saleLines.lineTotal,notes:saleLines.notes
      }).from(saleLines).innerJoin(inventoryItems,eq(saleLines.itemId,inventoryItems.id))
        .where(eq(saleLines.userId,owner.id)),
      getDb().select().from(salePayments)
        .where(and(eq(salePayments.userId,owner.id),inArray(salePayments.saleId,rows.map(row=>row.id))))
        .orderBy(desc(salePayments.paidAt),desc(salePayments.createdAt))
    ]):[[],[]];
    return Response.json({sales:rows.map(row=>({...row,
      lines:lines.filter(line=>line.saleId===row.id),
      payments:payments.filter(payment=>payment.saleId===row.id)
    }))});
  }catch(error){console.error("Sales read failed:",error);return Response.json({error:"sales_unavailable"},{status:503});}
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    if(new Set(v.lines.map(line=>line.itemId)).size!==v.lines.length)
      return Response.json({error:"duplicate_item_line"},{status:400});
    const subtotal=Math.round((v.lines.reduce((sum,line)=>sum+line.unitPrice*line.quantity,0)+Number.EPSILON)*100)/100;
    if(v.discount>subtotal)return Response.json({error:"discount_exceeds_subtotal"},{status:400});
    const taxable=Math.max(0,subtotal-v.discount);
    const taxAmount=Math.round((taxable*v.taxRate/100+Number.EPSILON)*100)/100;
    const total=Math.round((taxable+taxAmount+Number.EPSILON)*100)/100;
    if(v.amountPaid>total)return Response.json({error:"payment_exceeds_total"},{status:400});
    const paymentStatus=v.amountPaid===0?"unpaid":v.amountPaid>=total?"paid":"partial";

    const result=await getTransactionalDb().transaction(async tx=>{
      const [customer]=await tx.select({id:contacts.id}).from(contacts)
        .where(and(eq(contacts.id,v.customerId),eq(contacts.userId,owner.id))).limit(1);
      if(!customer)throw new Error("sale_customer_not_found");
      const invoiceNumber=isAutoNumber(v.invoiceNumber)?await nextDocumentNumber(tx,owner.id,"INV"):v.invoiceNumber!.trim();
      const [sale]=await tx.insert(sales).values({
        userId:owner.id,customerId:v.customerId,invoiceNumber,soldAt:v.soldAt,dueDate:v.dueDate??null,
        currency:v.currency,exchangeRateToLkr:String(v.exchangeRateToLkr),subtotal:String(subtotal),
        discount:String(v.discount),taxRate:String(v.taxRate),taxAmount:String(taxAmount),
        total:String(total),amountPaid:String(v.amountPaid),status:"completed",
        paymentStatus,reference:v.reference??null,notes:v.notes??null
      }).returning();
      if(!sale)throw new Error("sale_create_failed");
      const soldItems: {id:string;sku:string;weightCt:string|null;quantity:number}[]=[];
      for(const line of v.lines){
        const [item]=await tx.select().from(inventoryItems)
          .where(and(eq(inventoryItems.id,line.itemId),eq(inventoryItems.userId,owner.id)))
          .for("update").limit(1);
        if(!item)throw new Error("sale_item_not_found");
        const [mountedComponent]=item.itemType==="gemstone"?await tx.select({id:jewelleryStones.id})
          .from(jewelleryStones)
          .where(and(eq(jewelleryStones.userId,owner.id),eq(jewelleryStones.stoneItemId,item.id))).limit(1):[null];
        if(mountedComponent)throw new Error("stone_is_mounted_in_jewellery");
        if(item.status!=="in_stock" && item.status!=="reserved")throw new Error("sale_item_not_available");
        if(item.ownershipType!=="business")throw new Error("non_business_item_cannot_be_sold");
        if(item.itemType==="gemstone"&&line.quantity!==1)throw new Error("gemstone_quantity_must_be_one");
        if(item.itemType==="gem_parcel"){
          const availableWeight=Number(item.weightCt??0);
          if(!line.weightCt)throw new Error("parcel_weight_required");
          if(line.quantity!==1)throw new Error("parcel_quantity_must_be_one");
          if(line.weightCt>availableWeight+0.000001)throw new Error("insufficient_parcel_weight");
          const isFull=availableWeight-line.weightCt<=0.0005;
          const remainingWeight=isFull?0:Number((availableWeight-line.weightCt).toFixed(3));
          const costBasis=Number(item.purchaseCostLkr??0);
          const allocatedCost=isFull?costBasis:(availableWeight>0?costBasis*(line.weightCt/availableWeight):0);
          const nextCost=isFull?0:costBasis-allocatedCost;
          await tx.update(inventoryItems).set({
            weightCt:String(remainingWeight),purchaseCostLkr:String(Math.max(0,nextCost)),
            quantity:isFull?0:item.quantity,status:isFull?"sold":"in_stock",updatedAt:new Date()
          }).where(and(eq(inventoryItems.id,item.id),eq(inventoryItems.userId,owner.id)));
          await tx.insert(stockMovements).values({
            userId:owner.id,itemId:item.id,movementType:"sale",quantityChange:isFull?-item.quantity:0,
            weightChangeCt:String(isFull?-availableWeight:-line.weightCt),fromLocation:item.location,toLocation:null,reference:invoiceNumber,
            notes:isFull?"Gem parcel sold in full":`Partial parcel sale: ${line.weightCt.toFixed(3)} ct`
          });
          const allocatedCostInSaleCurrency=allocatedCost/v.exchangeRateToLkr;
          const lineTotal=line.unitPrice*line.quantity;
          await tx.insert(saleLines).values({
            userId:owner.id,saleId:sale.id,itemId:item.id,quantity:1,weightCt:String(line.weightCt),
            unitPrice:String(line.unitPrice),costAtSale:String(allocatedCostInSaleCurrency),
            lineTotal:String(lineTotal),notes:line.notes??null
          });
          soldItems.push({id:item.id,sku:item.sku,weightCt:String(line.weightCt),quantity:1});
        }else{
          if(line.quantity>item.quantity)throw new Error("insufficient_stock");
          if(line.weightCt!==undefined)throw new Error("weight_only_sale_requires_parcel");
          const nextQuantity=item.quantity-line.quantity;
          const full=nextQuantity===0;
          const costLkr=Number(item.purchaseCostLkr??0)*line.quantity;
          await tx.update(inventoryItems).set({
            quantity:nextQuantity,status:full?"sold":"in_stock",updatedAt:new Date()
          }).where(and(eq(inventoryItems.id,item.id),eq(inventoryItems.userId,owner.id)));
          await tx.insert(stockMovements).values({
            userId:owner.id,itemId:item.id,movementType:"sale",quantityChange:-line.quantity,
            fromLocation:item.location,toLocation:null,reference:invoiceNumber,notes:"Sale recorded"
          });
          const lineTotal=line.unitPrice*line.quantity;
          await tx.insert(saleLines).values({
            userId:owner.id,saleId:sale.id,itemId:item.id,quantity:line.quantity,
            weightCt:null,unitPrice:String(line.unitPrice),costAtSale:String(costLkr/v.exchangeRateToLkr),
            lineTotal:String(lineTotal),notes:line.notes??null
          });
          soldItems.push({id:item.id,sku:item.sku,weightCt:null,quantity:line.quantity});
        }
      }
      if(v.amountPaid>0){
        const receiptNumber=await nextDocumentNumber(tx,owner.id,"RCT");
        await tx.insert(salePayments).values({
          userId:owner.id,saleId:sale.id,
          receiptNumber,
          amount:String(v.amountPaid),currency:v.currency,paidAt:v.soldAt,
          paymentMethod:v.paymentMethod??"cash",reference:v.reference??null,notes:null,isOpeningBalance:false
        });
        await tx.insert(cashEntries).values({
          userId:owner.id,entryType:"income",category:"gem_sale",entryDate:v.soldAt,
          description:"Sale "+invoiceNumber,amount:String(v.amountPaid),currency:v.currency,
          exchangeRateToLkr:String(v.exchangeRateToLkr),contactId:v.customerId??null,
          saleId:sale.id,paymentMethod:v.paymentMethod??null,reference:v.reference??receiptNumber
        });
      }
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"sale",entityId:sale.id,action:"created",
        details:{invoiceNumber,lineCount:v.lines.length,total,currency:v.currency,soldItems}
      });
      return {sale,items:soldItems};
    });
    return Response.json(result,{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message.includes("sales_user_invoice_unique"))return Response.json({error:"duplicate_invoice_number"},{status:409});
    if(message==="sale_customer_not_found"||message==="sale_item_not_found")return Response.json({error:message},{status:404});
    if(["sale_item_not_available","stone_is_mounted_in_jewellery","parcel_weight_required","parcel_quantity_must_be_one","gemstone_quantity_must_be_one","insufficient_parcel_weight","insufficient_stock","weight_only_sale_requires_parcel","non_business_item_cannot_be_sold"].includes(message))
      return Response.json({error:message},{status:409});
    console.error("Sale create failed:",error);
    return Response.json({error:"sale_create_failed"},{status:500});
  }
}
