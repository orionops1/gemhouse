import { get } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { gemCertificates } from "@/lib/db/schema";
import { hashTrackingToken } from "@/lib/order-tracking";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  try {
    const [cert] = await getDb()
      .select({ photoBlobPath: gemCertificates.photoBlobPath, photoMimeType: gemCertificates.photoMimeType })
      .from(gemCertificates)
      .where(and(eq(gemCertificates.verifyTokenHash, hashTrackingToken(token)), eq(gemCertificates.verifyEnabled, true)))
      .limit(1);

    if (!cert?.photoBlobPath) return Response.json({ error: "not_found" }, { status: 404 });
    const result = await get(cert.photoBlobPath, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return Response.json({ error: "not_found" }, { status: 404 });

    const headers = new Headers();
    headers.set("Content-Type", result.blob.contentType || cert.photoMimeType || "image/jpeg");
    headers.set("Cache-Control", "no-store, max-age=0");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(result.stream, { status: 200, headers });
  } catch {
    return Response.json({ error: "file_unavailable" }, { status: 503 });
  }
}
