import { and, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cashEntries, inventoryItems, itemValuations, processingJobs, purchaseLines, purchases, saleLines, sales } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";

const monthKey=(value:string)=>value.slice(0,7);
const toLkr=(amount:string|number,rate:string|number)=>Number(amount||0)*Number(rate||1);

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const db=getDb();
    const [items,purchaseRows,saleRows,entries,jobs,valuations]=await Promise.all([
      db.select().from(inventoryItems).where(eq(inventoryItems.userId,owner.id)).limit(5000),
      db.select().from(purchases).where(eq(purchases.userId,owner.id)).orderBy(desc(purchases.purchasedAt)).limit(1000),
      db.select().from(sales).where(eq(sales.userId,owner.id)).orderBy(desc(sales.soldAt)).limit(1000),
      db.select().from(cashEntries).where(eq(cashEntries.userId,owner.id)).orderBy(desc(cashEntries.entryDate)).limit(3000),
      db.select().from(processingJobs).where(eq(processingJobs.userId,owner.id)).orderBy(desc(processingJobs.createdAt)).limit(1000),
      db.select().from(itemValuations).where(eq(itemValuations.userId,owner.id)).orderBy(desc(itemValuations.valuationDate)).limit(2000)
    ]);
    const activeItems=items.filter(item=>!["archived","sold","out_of_stock","processed"].includes(item.status));
    const stockValueLkr=activeItems.filter(item=>item.ownershipType==="business").reduce((sum,item)=>{
      const basis=Number(item.purchaseCostLkr??0);
      return sum+basis*(item.itemType==="gem_parcel"?1:item.quantity);
    },0);
    const salesValueLkr=saleRows.reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const purchasesValueLkr=purchaseRows.reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
    const receivablesLkr=saleRows.reduce((sum,row)=>sum+toLkr(Math.max(0,Number(row.total)-Number(row.amountPaid)),row.exchangeRateToLkr),0);
    const payablesLkr=purchaseRows.reduce((sum,row)=>sum+toLkr(Math.max(0,Number(row.total)-Number(row.amountPaid)),row.exchangeRateToLkr),0);
    const incomeLkr=entries.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const expenseLkr=entries.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
    const [saleLineRows,purchaseLineRows]=await Promise.all([
      db.select({saleId:saleLines.saleId,lineTotal:saleLines.lineTotal,costAtSale:saleLines.costAtSale})
        .from(saleLines).where(eq(saleLines.userId,owner.id)).limit(5000),
      db.select({purchaseId:purchaseLines.purchaseId,lineTotal:purchaseLines.lineTotal})
        .from(purchaseLines).where(eq(purchaseLines.userId,owner.id)).limit(5000)
    ]);
    const salesById=new Map(saleRows.map(row=>[row.id,row]));
    const grossProfitLkr=saleLineRows.reduce((sum,line)=>{
      const sale=salesById.get(line.saleId);
      return sale?sum+(Number(line.lineTotal)-Number(line.costAtSale))*Number(sale.exchangeRateToLkr):sum;
    },0);
    const averageYieldRows=jobs.filter(job=>job.yieldPercent!==null);
    const averageYield=averageYieldRows.length
      ?averageYieldRows.reduce((sum,job)=>sum+Number(job.yieldPercent),0)/averageYieldRows.length:0;
    const inventoryByType=Object.entries(activeItems.reduce<Record<string,number>>((acc,item)=>{
      acc[item.itemType]=(acc[item.itemType]??0)+1;return acc;
    },{})).map(([type,count])=>({type,count}));
    const ownership=Object.entries(activeItems.reduce<Record<string,number>>((acc,item)=>{
      acc[item.ownershipType]=(acc[item.ownershipType]??0)+1;return acc;
    },{})).map(([type,count])=>({type,count}));
    const today=new Date();
    const sixMonths=Array.from({length:6},(_,i)=>{
      const d=new Date(today.getFullYear(),today.getMonth()-(5-i),1);
      return d.toISOString().slice(0,7);
    });
    const monthly=sixMonths.map(month=>{
      const inRows=entries.filter(row=>monthKey(row.entryDate)===month);
      const saleTotal=saleRows.filter(row=>monthKey(row.soldAt)===month).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
      const purchaseTotal=purchaseRows.filter(row=>monthKey(row.purchasedAt)===month).reduce((sum,row)=>sum+toLkr(row.total,row.exchangeRateToLkr),0);
      const cashIn=inRows.filter(row=>row.entryType==="income").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
      const cashOut=inRows.filter(row=>row.entryType==="expense").reduce((sum,row)=>sum+toLkr(row.amount,row.exchangeRateToLkr),0);
      return {month,salesLkr:saleTotal,purchasesLkr:purchaseTotal,cashInLkr:cashIn,cashOutLkr:cashOut,netCashLkr:cashIn-cashOut};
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
        stockValueLkr,salesValueLkr,purchasesValueLkr,grossProfitLkr,
        receivablesLkr,payablesLkr,cashIncomeLkr:incomeLkr,cashExpenseLkr:expenseLkr,netCashLkr:incomeLkr-expenseLkr,
        thirdPartyItemCount:activeItems.filter(item=>item.ownershipType!=="business").length,
        averageProcessingYield:averageYield,processingJobCount:jobs.length
      },
      inventoryByType,ownership,monthly,
      recentSales:saleRows.slice(0,5),recentPurchases:purchaseRows.slice(0,5),
      recentValuations:recentValues,recentItems
    });
  }catch(error){
    console.error("Reports overview failed:",error);
    return Response.json({error:"reports_unavailable"},{status:503});
  }
}
