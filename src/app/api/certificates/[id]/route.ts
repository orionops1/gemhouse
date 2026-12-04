import { del } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, gemCertificates } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

const schema = z.object({
  verifyEnabled: z.boolean().optional(),
  treatmentComments: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
}).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "invalid_input" }, { status: 400 });

    const [updated] = await getTransactionalDb()
      .update(gemCertificates)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(gemCertificates.id, id), eq(gemCertificates.userId, owner.id)))
      .returning();

    if (!updated) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ certificate: updated });
  } catch (error) {
    console.error("Certificate update failed:", error);
    return Response.json({ error: "certificate_update_failed" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const [cert] = await getTransactionalDb()
      .select()
      .from(gemCertificates)
      .where(and(eq(gemCertificates.id, id), eq(gemCertificates.userId, owner.id)))
      .limit(1);

    if (!cert) return Response.json({ error: "not_found" }, { status: 404 });

    if (cert.photoBlobPath && cert.photoBlobPath.includes("/certificates/")) {
      try {
        await del(cert.photoBlobPath);
      } catch {
        // Ignore blob deletion failures if shared or already deleted
      }
    }

    await getTransactionalDb()
      .delete(gemCertificates)
      .where(and(eq(gemCertificates.id, id), eq(gemCertificates.userId, owner.id)));

    await getTransactionalDb().insert(auditEvents).values({
      userId: owner.id,
      entityType: "gem_certificate",
      entityId: id,
      action: "deleted",
      details: { certificateNumber: cert.certificateNumber },
    });

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Certificate delete failed:", error);
    return Response.json({ error: "certificate_delete_failed" }, { status: 500 });
  }
}
