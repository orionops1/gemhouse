import { get } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { gemCertificates } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const [cert] = await getDb()
      .select({ photoBlobPath: gemCertificates.photoBlobPath, photoMimeType: gemCertificates.photoMimeType })
      .from(gemCertificates)
      .where(and(eq(gemCertificates.id, id), eq(gemCertificates.userId, owner.id)))
      .limit(1);

    if (!cert?.photoBlobPath) return Response.json({ error: "not_found" }, { status: 404 });
    const result = await get(cert.photoBlobPath, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return Response.json({ error: "file_unavailable" }, { status: 404 });
    }

    const headers = new Headers();
    headers.set("Content-Type", result.blob.contentType || cert.photoMimeType || "image/jpeg");
    headers.set("Cache-Control", "private, no-store, max-age=0");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(result.stream, { status: 200, headers });
  } catch (error) {
    console.error("Certificate photo read failed:", error);
    return Response.json({ error: "file_unavailable" }, { status: 503 });
  }
}
