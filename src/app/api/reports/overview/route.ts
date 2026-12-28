import { and, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { billingDocuments, cashEntries, contacts, inventoryItems, itemValuations, processingJobs, purchaseLines, purchases, saleLines, sales, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import {businessDate} from "@/lib/dates";

export const dynamic="force-dynamic";

const monthKey=(value:string)=>value.slice(0,7);
const toLkr=(amount:string|number,rate:string|number)=>Number(amount||0)*Number(rate||1);
const plusDays=(date:string,days:number)=>{const value=new Date(date+"T00:00:00.000Z");value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);};

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const db=getDb();
    const [items,purchaseRows,saleRows,entries,jobs,valuations,serviceInvoices,contactRows,recentMovementRows]=await Promise.all([
      db.select().from(inventoryItems).where(eq(inventoryItems.userId,owner.id)),
      db.select().from(purchases).where(and(eq(purchases.userId,owner.id),ne(purchases.status,"void"))).orderBy(desc(purchases.purchasedAt)),
      db.select().from(sales).where(and(eq(sales.userId,owner.id),ne(sales.status,"void"))).orderBy(desc(sales.soldAt)),
      db.select().from(cashEntries).where(eq(cashEntries.userId,owner.id)).orderBy(desc(cashEntries.entryDate),desc(cashEntries.createdAt)),
      db.select().from(processingJobs).where(eq(processingJobs.userId,owner.id)).orderBy(desc(processingJobs.createdAt)),
      db.select().from(itemValuations).where(eq(itemValuations.userId,owner.id)).orderBy(desc(itemValuations.valuationDate),desc(itemValuations.createdAt)),
      db.select({
        id: billingDocuments.id,
        customerId: billingDocuments.customerId,
        documentNumber: billingDocuments.documentNumber,
        issueDate: billingDocuments.issueDate,
        dueDate: billingDocuments.dueDate,
        currency: billingDocuments.currency,
        exchangeRateToLkr: billingDocuments.exchangeRateToLkr,
        total: billingDocuments.total,
        amountPaid: billingDocuments.amountPaid,
      }).from(billingDocuments).where(and(eq(billingDocuments.userId,owner.id),eq(billingDocuments.documentType,"invoice"),ne(billingDocuments.status,"void")))
        .orderBy(desc(billingDocuments.issueDate)),
      db.select({id:contacts.id,name:contacts.name}).from(contacts).where(eq(contacts.userId,owner.id)),
      db.select({id:stockMovements.id,itemId:stockMovements.itemId,movementType:stockMovements.movementType,quantityChange:stockMovements.quantityChange,weightChangeCt:stockMovements.weightChangeCt,fromLocation:stockMovements.fromLocation,toLocation:stockMovements.toLocation,reference:stockMovements.reference,notes:stockMovements.notes,createdAt:stockMovements.createdAt,sku:inventoryItems.sku,itemName:inventoryItems.name,itemType:inventoryItems.itemType})
        .from(stockMovements).innerJoin(inventoryItems,eq(stockMovements.itemId,inventoryItems.id))
        .where(eq(stockMovements.userId,owner.id)).orderBy(desc(stockMovements.createdAt)).limit(8)
    ]);
    const activeItems=items.filter(item=>!["archived","sold","out_of_stock","processed"].includes(item.status));
    const stockValueLkr=activeItems.filter(item=>item.ownershipType==="business").reduce((sum,item)=>{
      const basis=Number(item.purchaseCostLkr??0);
      return sum+basis*(item.itemType==="gem_parcel"?1:item.quantity);
    },0);
    const businessItemIds=new Set(activeItems.filter(item=>item.ownershipType==="business").map(item=>item.id));
    const latestMarketValuations=new Map<string,typeof valuations[number]>();
    for(const valuation of valuations){
      if(valuation.basis!=="market"||!businessItemIds.has(valuation.itemId)||latestMarketValuations.has(valuation.itemId))continue;
      latestMarketValuations.set(valuation.itemId,valuation);
    }
    const latestMarketValues=[...latestMarketValuations.values()];
    const lkrMarketValues=latestMarketValues.filter(value=>value.currency==="LKR");
    const marketValuationLkr=lkrMarketValues.reduce((sum,value)=>sum+Number(value.amount),0);
    const salesValueLkr=saleRows.reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const purchasesValueLkr=purchaseRows.reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const productReceivablesLkr=saleRows.reduce((sum,row)=>sum+toLkr(Math.max(0,Number(row.total)-Number(row.amountPaid)),row.exchangeRateToLkr),0);
    const serviceReceivablesLkr=serviceInvoices.reduce((sum,row)=>sum+toLkr(Math.max(0,Number(row.total)-Number(row.amountPaid)),row.exchangeRateToLkr),0);
    const receivablesLkr=productReceivablesLkr+serviceReceivablesLkr;
    const serviceInvoiceValueLkr=serviceInvoices.reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const payablesLkr=purchaseRows.reduce((sum,row)=>sum+toLkr(Math.max(0,Number(row.total)-Number(row.amountPaid)),row.exchangeRateToLkr),0);
    const incomeLkr=entries.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const expenseLkr=entries.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const [saleLineRows,purchaseLineRows]=await Promise.all([
      db.select({saleId:saleLines.saleId,lineTotal:saleLines.lineTotal,costAtSale:saleLines.costAtSale})
        .from(saleLines).where(eq(saleLines.userId,owner.id)),
      db.select({purchaseId:purchaseLines.purchaseId,lineTotal:purchaseLines.lineTotal})
        .from(purchaseLines).where(eq(purchaseLines.userId,owner.id))
    ]);
    const salesById=new Map(saleRows.map(row=>[row.id,row]));
    const grossProfitLkr=saleLineRows.reduce((sum,line)=>{
      const sale=salesById.get(line.saleId);
      if(!sale)return sum;
      const netFactor=Number(sale.subtotal)>0
        ?Math.max(0,(Number(sale.subtotal)-Number(sale.discount||0))/Number(sale.subtotal)):1;
      return sum+(Number(line.lineTotal)*netFactor-Number(line.costAtSale))*Number(sale.exchangeRateToLkr);
    },0);
    const yieldRows=jobs.filter(job=>job.status==="completed"&&job.inputWeightCt!==null&&job.outputWeightCt!==null&&Number(job.inputWeightCt)>0);
    const yieldInputWeight=yieldRows.reduce((sum,job)=>sum+Number(job.inputWeightCt),0);
    const yieldOutputWeight=yieldRows.reduce((sum,job)=>sum+Number(job.outputWeightCt),0);
    const averageYield=yieldInputWeight>0?(yieldOutputWeight/yieldInputWeight)*100:0;
    const inventoryByType=Object.entries(activeItems.reduce<Record<string,number>>((acc,item)=>{
      acc[item.itemType]=(acc[item.itemType]??0)+1;return acc;
    },{})).map(([type,count])=>({type,count}));
    const ownership=Object.entries(activeItems.reduce<Record<string,number>>((acc,item)=>{
      acc[item.ownershipType]=(acc[item.ownershipType]??0)+1;return acc;
    },{})).map(([type,count])=>({type,count}));
    const today=businessDate();
    const todayCash=entries.filter(row=>row.entryDate===today);
    const todaySalesLkr=saleRows.filter(row=>row.soldAt===today).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const todayServiceInvoicesLkr=serviceInvoices.filter(row=>row.issueDate===today).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const todayPurchasesLkr=purchaseRows.filter(row=>row.purchasedAt===today).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const todayCashInLkr=todayCash.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const todayCashOutLkr=todayCash.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const contactNames=new Map(contactRows.map(row=>[row.id,row.name]));
    const dueCutoff=plusDays(today,30);
    const allDueItems=[
      ...saleRows.filter(row=>row.dueDate&&row.dueDate<=dueCutoff&&Number(row.total)>Number(row.amountPaid)).map(row=>({kind:"product_invoice",number:row.invoiceNumber,dueDate:row.dueDate!,customerName:row.customerId?contactNames.get(row.customerId)??"Customer":"Walk-in customer",balanceLkr:toLkr(Number(row.total)-Number(row.amountPaid),row.exchangeRateToLkr),currency:row.currency})),
      ...serviceInvoices.filter(row=>row.dueDate&&row.dueDate<=dueCutoff&&Number(row.total)>Number(row.amountPaid)).map(row=>({kind:"service_invoice",number:row.documentNumber,dueDate:row.dueDate!,customerName:row.customerId?contactNames.get(row.customerId)??"Walk-in customer":"Walk-in customer",balanceLkr:toLkr(Number(row.total)-Number(row.amountPaid),row.exchangeRateToLkr),currency:row.currency}))
    ].sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
    const overdueInvoiceCount=allDueItems.filter(row=>row.dueDate<today).length;
    const dueItems=allDueItems.slice(0,8);
    const missingCostCount=activeItems.filter(item=>item.ownershipType==="business"&&Number(item.purchaseCostLkr??0)<=0).length;
    const incompleteGemstoneCount=activeItems.filter(item=>item.ownershipType==="business"&&item.itemType==="gemstone"&&(!item.gemstoneSpecies||!item.variety||!item.colour)).length;
    const processingQueueCount=jobs.filter(job=>!["completed","cancelled"].includes(job.status)).length;
    const [businessYear,businessMonth]=today.split("-").map(Number);
    const sixMonths=Array.from({length:6},(_,i)=>{
      const offset=businessYear*12+(businessMonth-1)-(5-i);
      const year=Math.floor(offset/12);
      const month=String(offset%12+1).padStart(2,"0");
      return String(year)+"-"+month;
    });
    const monthly=sixMonths.map(month=>{
      const inRows=entries.filter(row=>monthKey(row.entryDate)===month);
      const saleTotal=saleRows.filter(row=>monthKey(row.soldAt)===month).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
      const serviceTotal=serviceInvoices.filter(row=>monthKey(row.issueDate)===month).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
      const purchaseTotal=purchaseRows.filter(row=>monthKey(row.purchasedAt)===month).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
      const cashIn=inRows.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
      const cashOut=inRows.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
      return {month,salesLkr:saleTotal,serviceInvoicesLkr:serviceTotal,purchasesLkr:purchaseTotal,cashInLkr:cashIn,cashOutLkr:cashOut,netCashLkr:cashIn-cashOut};
    });
    const recentValues=valuations.reduce<typeof valuations>((acc,value)=>{
      if(!acc.some(existing=>existing.itemId===value.itemId))acc.push(value);
      return acc;
    },[]).slice(0,10);
    const recentItems=activeItems.slice().sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime()).slice(0,8)
      .map(item=>({id:item.id,sku:item.sku,name:item.name,itemType:item.itemType,weightCt:item.weightCt,status:item.status,ownershipType:item.ownershipType}));
    return Response.json({
      metrics:{
        activeItemCount:activeItems.length,totalPieces:activeItems.reduce((sum,item)=>sum+item.quantity,0),
        totalWeightCt:activeItems.reduce((sum,item)=>sum+Number(item.weightCt??0),0),
        stockValueLkr,salesValueLkr,serviceInvoiceValueLkr,purchasesValueLkr,grossProfitLkr,
        productReceivablesLkr,serviceReceivablesLkr,receivablesLkr,payablesLkr,
        cashIncomeLkr:incomeLkr,cashExpenseLkr:expenseLkr,netCashLkr:incomeLkr-expenseLkr,
        thirdPartyItemCount:activeItems.filter(item=>item.ownershipType!=="business").length,
        marketValuationLkr,marketValuationLkrCount:lkrMarketValues.length,
        marketValuationNonLkrCount:latestMarketValues.length-lkrMarketValues.length,
        marketValuationMissingCount:Math.max(0,businessItemIds.size-latestMarketValues.length),
        averageProcessingYield:averageYield,completedProcessingJobCount:yieldRows.length,processingJobCount:jobs.length,processingQueueCount,
        todaySalesLkr,todayServiceInvoicesLkr,todayPurchasesLkr,todayCashInLkr,todayCashOutLkr,
        overdueInvoiceCount,missingCostCount,incompleteGemstoneCount
      },
      today,dueItems,recentMovements:recentMovementRows,inventoryByType,ownership,monthly,
      recentSales:saleRows.slice(0,5),recentPurchases:purchaseRows.slice(0,5),
      recentCashEntries:entries.slice(0,6).map(row=>({id:row.id,entryType:row.entryType,category:row.category,entryDate:row.entryDate,description:row.description,amount:row.amount,currency:row.currency,amountLkr:toLkr(row.amount,row.exchangeRateToLkr)})),
      recentValuations:recentValues,recentItems
    });
  }catch(error){
    console.error("Reports overview failed:",error);
    return Response.json({error:"reports_unavailable"},{status:503});
  }
}
