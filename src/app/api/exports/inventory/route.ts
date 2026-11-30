import { eq } from "drizzle-orm";
import {businessDate} from "@/lib/dates";
import { getDb } from "@/lib/db";
import { inventoryItems } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const escape=(value:unknown)=>{
  const raw=value===null||value===undefined?"":value instanceof Date?value.toISOString():String(value);
  const safe=/^[=+\-@\t\r]/.test(raw)?"'"+raw:raw;
  return `"${safe.replaceAll('"','""')}"`;
};

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const rows=await getDb().select().from(inventoryItems).where(eq(inventoryItems.userId,owner.id)).orderBy(inventoryItems.createdAt);
    const columns=[
      ["SKU","sku"],["Name","name"],["Record type","itemType"],["Species","gemstoneSpecies"],["Variety","variety"],
      ["Colour","colour"],["Form","form"],["Origin","origin"],["Origin evidence","originEvidence"],
      ["Treatment","treatment"],["Weight ct","weightCt"],["Quantity","quantity"],["Unit","unit"],
      ["Ownership","ownershipType"],["Owner / consignor","ownerName"],["Location","location"],["Status","status"],
      ["Acquisition cost LKR","purchaseCostLkr"],["Asking price","askingPriceLkr"],["Cost currency","costCurrency"],
      ["Asking currency","askingCurrency"],["Cut shape","cutShape"],["Cut style","cutStyle"],["Cut quality","cutQuality"],
      ["Transparency","transparency"],["Clarity","clarityGrade"],["Length mm","lengthMm"],["Width mm","widthMm"],["Depth mm","depthMm"],
      ["Refractive index","refractiveIndex"],["Specific gravity","specificGravity"],["Fluorescence","fluorescence"],
      ["Pleochroism","pleochroism"],["Certificate laboratory","certificateLab"],["Certificate number","certificateNumber"],
      ["Certificate date","certificateDate"],["Certificate status","certificateStatus"],["Barcode","barcode"],
      ["Acquired at","acquiredAt"],["Notes","notes"],["Created at","createdAt"],["Updated at","updatedAt"]
    ] as const;
    const lines=[columns.map(([label])=>escape(label)).join(",")];
    for(const row of rows)lines.push(columns.map(([,key])=>escape(row[key])).join(","));
    const date=businessDate();
    return new Response("\uFEFF"+lines.join("\r\n"),{
      status:200,
      headers:{
        "Content-Type":"text/csv; charset=utf-8",
        "Content-Disposition":`attachment; filename="gemhouse-inventory-${date}.csv"`,
        "Cache-Control":"private, no-store, max-age=0",
        "X-Content-Type-Options":"nosniff"
      }
    });
  }catch(error){
    console.error("Inventory CSV export failed:",error);
    return Response.json({error:"inventory_export_failed"},{status:503});
  }
}
