import { eq } from "drizzle-orm";
import {businessDate} from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  auditEvents,billingDocuments,billingLines,billingPayments,businessSettings,cashEntries,contacts,customerOrderUpdates,customerOrders,
  gemCertificates,gemTests,inventoryItems,itemAttachments,itemValuations,jewelleryStones,locations,processingJobOutputs,processingJobs,
  purchaseLines,purchasePayments,purchases,saleLines,salePayments,sales,stockMovements,whatsappMessages
} from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { ensureBillingSchema } from "@/lib/db/ensure-billing-schema";

export const dynamic="force-dynamic";
export const runtime="nodejs";

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    await ensureBillingSchema();
    const db=getDb();
    const [items,movements,contactRows,locationRows,valuations,tests,attachments,jobs,jobOutputs,purchaseRows,purchaseLineRows,purchasePaymentRows,saleRows,saleLineRows,salePaymentRows,billingRows,billingLineRows,billingPaymentRows,orderRows,orderUpdateRows,whatsappRows,settingRows,cashRows,auditRows,jewelleryStoneRows,certificateRows]=await Promise.all([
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
      db.select().from(purchasePayments).where(eq(purchasePayments.userId,owner.id)),
      db.select().from(sales).where(eq(sales.userId,owner.id)),
      db.select().from(saleLines).where(eq(saleLines.userId,owner.id)),
      db.select().from(salePayments).where(eq(salePayments.userId,owner.id)),
      db.select().from(billingDocuments).where(eq(billingDocuments.userId,owner.id)),
      db.select().from(billingLines).where(eq(billingLines.userId,owner.id)),
      db.select().from(billingPayments).where(eq(billingPayments.userId,owner.id)),
      db.select().from(customerOrders).where(eq(customerOrders.userId,owner.id)),
      db.select().from(customerOrderUpdates).where(eq(customerOrderUpdates.userId,owner.id)),
      db.select().from(whatsappMessages).where(eq(whatsappMessages.userId,owner.id)),
      db.select().from(businessSettings).where(eq(businessSettings.userId,owner.id)),
      db.select().from(cashEntries).where(eq(cashEntries.userId,owner.id)),
      db.select().from(auditEvents).where(eq(auditEvents.userId,owner.id)),
      db.select().from(jewelleryStones).where(eq(jewelleryStones.userId,owner.id)),
      db.select({id:gemCertificates.id,userId:gemCertificates.userId,certificateNumber:gemCertificates.certificateNumber,issueDate:gemCertificates.issueDate,itemId:gemCertificates.itemId,clientName:gemCertificates.clientName,reference:gemCertificates.reference,identification:gemCertificates.identification,species:gemCertificates.species,variety:gemCertificates.variety,colour:gemCertificates.colour,weightCt:gemCertificates.weightCt,dimensionsMm:gemCertificates.dimensionsMm,shapeCut:gemCertificates.shapeCut,cuttingStyle:gemCertificates.cuttingStyle,transparency:gemCertificates.transparency,refractiveIndex:gemCertificates.refractiveIndex,specificGravity:gemCertificates.specificGravity,opticCharacter:gemCertificates.opticCharacter,pleochroism:gemCertificates.pleochroism,fluorescence:gemCertificates.fluorescence,absorptionSpectrum:gemCertificates.absorptionSpectrum,magnificationNotes:gemCertificates.magnificationNotes,origin:gemCertificates.origin,treatmentComments:gemCertificates.treatmentComments,testedBy:gemCertificates.testedBy,signatory:gemCertificates.signatory,notes:gemCertificates.notes,verifyEnabled:gemCertificates.verifyEnabled,createdAt:gemCertificates.createdAt}).from(gemCertificates).where(eq(gemCertificates.userId,owner.id))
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
        purchases:purchaseRows,purchaseLines:purchaseLineRows,purchasePayments:purchasePaymentRows,sales:saleRows,saleLines:saleLineRows,salePayments:salePaymentRows,
        billingDocuments:billingRows,billingLines:billingLineRows,billingPayments:billingPaymentRows,
        customerOrders:orderRows,customerOrderUpdates:orderUpdateRows,whatsappMessages:whatsappRows,
        businessSettings:settingRows,cashEntries:cashRows,auditEvents:auditRows,
        jewelleryStones:jewelleryStoneRows,gemCertificates:certificateRows
      },
      counts:{
        inventoryItems:items.length,stockMovements:movements.length,contacts:contactRows.length,locations:locationRows.length,
        itemValuations:valuations.length,gemTests:tests.length,attachments:attachments.length,
        processingJobs:jobs.length,purchases:purchaseRows.length,purchasePayments:purchasePaymentRows.length,sales:saleRows.length,salePayments:salePaymentRows.length,
        billingDocuments:billingRows.length,billingLines:billingLineRows.length,billingPayments:billingPaymentRows.length,
        customerOrders:orderRows.length,customerOrderUpdates:orderUpdateRows.length,whatsappMessages:whatsappRows.length,
        businessSettings:settingRows.length,cashEntries:cashRows.length,auditEvents:auditRows.length
      }
    };
    const date=businessDate();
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
