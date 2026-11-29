import { put } from "@vercel/blob";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { inventoryItems, itemAttachments } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const allowedTypes=new Set(["image/jpeg","image/png","image/webp","image/avif","application/pdf"]);
const maxBytes=4*1024*1024;

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const itemId=new URL(request.url).searchParams.get("itemId");
  if(!itemId||!z.string().uuid().safeParse(itemId).success) return Response.json({error:"invalid_item_id"},{status:400});
  try {
    const [item]=await getDb().select({id:inventoryItems.id}).from(inventoryItems)
      .where(and(eq(inventoryItems.id,itemId),eq(inventoryItems.userId,owner.id))).limit(1);
    if(!item) return Response.json({error:"item_not_found"},{status:404});
    const files=await getDb().select().from(itemAttachments)
      .where(and(eq(itemAttachments.itemId,itemId),eq(itemAttachments.userId,owner.id)))
      .orderBy(desc(itemAttachments.createdAt));
    return Response.json({attachments:files});
  } catch(error) {
    console.error("Attachment list failed:",error);
    return Response.json({error:"attachments_unavailable"},{status:503});
  }
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  try {
    const form=await request.formData();
    const itemId=String(form.get("itemId")??"");
    const caption=String(form.get("caption")??"").trim().slice(0,300);
    const attachmentType=String(form.get("attachmentType")??"photo");
    const file=form.get("file");
    if(!z.string().uuid().safeParse(itemId).success) return Response.json({error:"invalid_item_id"},{status:400});
    if(!(file instanceof File)||file.size===0) return Response.json({error:"file_required"},{status:400});
    if(file.size>maxBytes) return Response.json({error:"file_too_large",maxBytes},{status:413});
    if(!allowedTypes.has(file.type)) return Response.json({error:"unsupported_file_type"},{status:415});
    if(!["photo","microscope_image","certificate","invoice","receipt","report","other"].includes(attachmentType)) {
      return Response.json({error:"invalid_attachment_type"},{status:400});
    }
    const [item]=await getDb().select({id:inventoryItems.id,sku:inventoryItems.sku}).from(inventoryItems)
      .where(and(eq(inventoryItems.id,itemId),eq(inventoryItems.userId,owner.id))).limit(1);
    if(!item) return Response.json({error:"item_not_found"},{status:404});
    const safeName=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-100)||"file";
    const pathname=`gemhouse/${owner.id}/items/${item.id}/${crypto.randomUUID()}-${safeName}`;
    const blob=await put(pathname,file,{access:"private",addRandomSuffix:false,contentType:file.type});
    const [attachment]=await getDb().insert(itemAttachments).values({
      userId:owner.id,itemId:item.id,fileName:file.name.slice(0,250),fileUrl:blob.pathname,
      mimeType:file.type,fileSize:file.size,attachmentType,caption:caption||null
    }).returning();
    if(!attachment) return Response.json({error:"attachment_record_failed"},{status:500});
    await recordAudit(owner.id,"item_attachment",attachment.id,"uploaded",{itemSku:item.sku,fileName:attachment.fileName,attachmentType});
    return Response.json({attachment},{status:201});
  } catch(error) {
    console.error("Attachment upload failed:",error);
    return Response.json({error:"attachment_upload_failed"},{status:500});
  }
}
