import { del, get } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { itemAttachments } from "@/lib/db/schema";
import { getOwner, recordAudit } from "@/lib/api/owner";

export const dynamic="force-dynamic";
export const runtime="nodejs";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  try {
    const [attachment]=await getDb().select().from(itemAttachments)
      .where(and(eq(itemAttachments.id,id),eq(itemAttachments.userId,owner.id))).limit(1);
    if(!attachment) return Response.json({error:"not_found"},{status:404});
    const result=await get(attachment.fileUrl,{access:"private"});
    if(!result||result.statusCode!==200||!result.stream) return Response.json({error:"file_unavailable"},{status:404});
    const headers=new Headers();
    headers.set("Content-Type",result.blob.contentType||attachment.mimeType||"application/octet-stream");
    headers.set("Content-Length",String(result.blob.size??attachment.fileSize??0));
    headers.set("Content-Disposition",`inline; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`);
    headers.set("Cache-Control","private, no-store, max-age=0");
    headers.set("X-Content-Type-Options","nosniff");
    return new Response(result.stream,{status:200,headers});
  } catch(error) {
    console.error("Private attachment delivery failed:",error);
    return Response.json({error:"file_unavailable"},{status:503});
  }
}

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}) {
  const owner=await getOwner(request);
  if(!owner) return Response.json({error:"unauthorized"},{status:401});
  const {id}=await params;
  try {
    const [attachment]=await getDb().select().from(itemAttachments)
      .where(and(eq(itemAttachments.id,id),eq(itemAttachments.userId,owner.id))).limit(1);
    if(!attachment) return Response.json({error:"not_found"},{status:404});
    await del(attachment.fileUrl,{access:"private"});
    await getDb().delete(itemAttachments).where(and(eq(itemAttachments.id,id),eq(itemAttachments.userId,owner.id)));
    await recordAudit(owner.id,"item_attachment",id,"deleted",{fileName:attachment.fileName});
    return Response.json({ok:true});
  } catch(error) {
    console.error("Private attachment delete failed:",error);
    return Response.json({error:"attachment_delete_failed"},{status:503});
  }
}
