import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  auditEvents,cashEntries,contacts,gemTests,inventoryItems,itemAttachments,itemValuations,
  locations,processingJobOutputs,processingJobs,purchaseLines,purchases,saleLines,sales,stockMovements
} from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
export const runtime="nodejs";

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const db=getDb();
    const [items,movements,contactRows,locationRows,valuations,tests,attachments,jobs,jobOutputs,purchaseRows,purchaseLineRows,saleRows,saleLineRows,cashRows,auditRows]=await Promise.all([
      db.select().from(inventoryItems).where(eq(inventoryItems.userId,owner.id)),
      db.select().from(stockMovements).where(eq(stockMovements.userId,owner.id)),
      db.select().from(contacts).where(eq(contacts.userId,owner.id)),
      db.select().from(locations).where(eq(locations.userId,owner.id)),
      db.select().from(itemValuations).where(eq(itemValuations.userId,owner.id)),
      db.select().from(gemTests).where(eq(gemTests.userId,owner.id)),
      db.select({id:itemAttachments.id,userId:itemAttachments.userId,itemId:itemAttachments.itemId,fileName:itemAttachments.fileName,mimeType:itemAttachments.mimeType,fileSize:itemAttachments.fileSize,attachmentType:itemAttachments.attachmentType,caption:itemAttachments.caption,createdAt:itemAttachments.createdAt}).from(itemAttachments).where(eq(itemAttachments.userId,owner.id)),
      db.select().from(processingJobs).where(eq(processingJobs.userId,owner.id)),
      db.select().from(processingJobOutputs).where(eq(processingJobOutputs.userId,owner.id)),
      db.select().from(purchases).where(eq(purchases.userId,owner.id)),
      db.select().from(purchaseLines).where(eq(purchaseLines.userId,owner.id)),
      db.select().from(sales).where(eq(sales.userId,owner.id)),
      db.select().from(saleLines).where(eq(saleLines.userId,owner.id)),
      db.select().from(cashEntries).where(eq(cashEntries.userId,owner.id)),
      db.select().from(auditEvents).where(eq(auditEvents.userId,owner.id))
    ]);
    const payload={
      format:"gemhouse-private-backup",
      version:1,
      exportedAt:new Date().toISOString(),
      owner:{name:owner.name},
      note:"Private file contents are retained in the connected Vercel private Blob store. This JSON contains attachment metadata only; it does not embed file bytes or authentication secrets.",
      data:{
        inventoryItems:items,stockMovements:movements,contacts:contactRows,locations:locationRows,
        itemValuations:valuations,gemTests:tests,itemAttachments:attachments,
        processingJobs:jobs,processingJobOutputs:jobOutputs,
        purchases:purchaseRows,purchaseLines:purchaseLineRows,sales:saleRows,saleLines:saleLineRows,
        cashEntries:cashRows,auditEvents:auditRows
      },
      counts:{
        inventoryItems:items.length,stockMovements:movements.length,contacts:contactRows.length,locations:locationRows.length,
        itemValuations:valuations.length,gemTests:tests.length,attachments:attachments.length,
        processingJobs:jobs.length,purchases:purchaseRows.length,sales:saleRows.length,cashEntries:cashRows.length,auditEvents:auditRows.length
      }
    };
    const date=new Date().toISOString().slice(0,10);
    return new Response(JSON.stringify(payload,null,2),{
      status:200,
      headers:{
        "Content-Type":"application/json; charset=utf-8",
        "Content-Disposition":`attachment; filename="gemhouse-private-backup-${date}.json"`,
        "Cache-Control":"private, no-store, max-age=0",
        "X-Content-Type-Options":"nosniff"
      }
    });
  }catch(error){
    console.error("Private backup export failed:",error);
    return Response.json({error:"backup_export_failed"},{status:503});
  }
}
