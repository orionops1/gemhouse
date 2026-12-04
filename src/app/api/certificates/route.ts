import { put } from "@vercel/blob";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, gemCertificates, inventoryItems } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";
import { decryptTrackingToken, issueTrackingToken } from "@/lib/order-tracking";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const maxBytes = 4 * 1024 * 1024;

const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().max(max).optional());
const optionalNumber = (max = 100000) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().finite().positive().max(max).optional());

const schema = z.object({
  certificateNumber: optionalText(60),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  itemId: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().uuid().optional()),
  clientName: optionalText(160),
  reference: optionalText(160),
  identification: z.string().trim().min(2).max(200),
  species: optionalText(120),
  variety: optionalText(120),
  colour: optionalText(80),
  weightCt: optionalNumber(100000),
  dimensionsMm: optionalText(100),
  shapeCut: optionalText(120),
  cuttingStyle: optionalText(120),
  transparency: optionalText(80),
  refractiveIndex: optionalText(80),
  specificGravity: optionalText(60),
  opticCharacter: optionalText(120),
  pleochroism: optionalText(120),
  fluorescence: optionalText(160),
  absorptionSpectrum: optionalText(200),
  magnificationNotes: optionalText(500),
  origin: optionalText(160),
  treatmentComments: optionalText(500),
  testedBy: optionalText(160),
  signatory: optionalText(160),
  notes: optionalText(2000),
  photoBlobPath: optionalText(500),
  photoMimeType: optionalText(120),
});

function verifyUrlFromRequest(request: Request, token: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const origin = configured ? configured.replace(/\/+$/, "") : new URL(request.url).origin;
  return `${origin}/verify/${encodeURIComponent(token)}`;
}

export async function GET(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    const rows = await getDb()
      .select({
        id: gemCertificates.id,
        certificateNumber: gemCertificates.certificateNumber,
        issueDate: gemCertificates.issueDate,
        itemId: gemCertificates.itemId,
        clientName: gemCertificates.clientName,
        reference: gemCertificates.reference,
        photoBlobPath: gemCertificates.photoBlobPath,
        identification: gemCertificates.identification,
        species: gemCertificates.species,
        variety: gemCertificates.variety,
        colour: gemCertificates.colour,
        weightCt: gemCertificates.weightCt,
        dimensionsMm: gemCertificates.dimensionsMm,
        shapeCut: gemCertificates.shapeCut,
        cuttingStyle: gemCertificates.cuttingStyle,
        transparency: gemCertificates.transparency,
        refractiveIndex: gemCertificates.refractiveIndex,
        specificGravity: gemCertificates.specificGravity,
        opticCharacter: gemCertificates.opticCharacter,
        pleochroism: gemCertificates.pleochroism,
        fluorescence: gemCertificates.fluorescence,
        absorptionSpectrum: gemCertificates.absorptionSpectrum,
        magnificationNotes: gemCertificates.magnificationNotes,
        origin: gemCertificates.origin,
        treatmentComments: gemCertificates.treatmentComments,
        testedBy: gemCertificates.testedBy,
        signatory: gemCertificates.signatory,
        notes: gemCertificates.notes,
        verifyEnabled: gemCertificates.verifyEnabled,
        verifyTokenEncrypted: gemCertificates.verifyTokenEncrypted,
        createdAt: gemCertificates.createdAt,
        itemSku: inventoryItems.sku,
        itemName: inventoryItems.name,
        itemType: inventoryItems.itemType,
      })
      .from(gemCertificates)
      .leftJoin(inventoryItems, eq(gemCertificates.itemId, inventoryItems.id))
      .where(eq(gemCertificates.userId, owner.id))
      .orderBy(desc(gemCertificates.issueDate), desc(gemCertificates.createdAt));

    const certificates = rows.map((row) => {
      let verifyUrl: string | null = null;
      if (row.verifyEnabled && row.verifyTokenEncrypted) {
        try {
          verifyUrl = verifyUrlFromRequest(request, decryptTrackingToken(row.verifyTokenEncrypted));
        } catch {
          verifyUrl = null;
        }
      }
      return {
        ...row,
        verifyTokenEncrypted: undefined,
        hasPhoto: Boolean(row.photoBlobPath),
        photoUrl: row.photoBlobPath ? `/api/certificates/${row.id}/photo` : null,
        verifyUrl,
      };
    });

    return Response.json({ certificates }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Certificates read failed:", error);
    return Response.json({ error: "certificates_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  try {
    const contentType = request.headers.get("content-type") || "";
    let rawBody: Record<string, unknown> = {};
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      for (const [k, v] of form.entries()) {
        if (k === "photo" && v instanceof File && v.size > 0) {
          uploadedFile = v;
        } else if (typeof v === "string") {
          rawBody[k] = v;
        }
      }
    } else {
      rawBody = (await request.json()) as Record<string, unknown>;
    }

    const parsed = schema.safeParse(rawBody);
    if (!parsed.success) {
      return Response.json({ error: "invalid_input", details: parsed.error.flatten() }, { status: 400 });
    }
    const v = parsed.data;

    let photoBlobPath = v.photoBlobPath && v.photoBlobPath.startsWith(`gemhouse/${owner.id}/`) ? v.photoBlobPath : null;
    let photoMimeType = photoBlobPath ? (v.photoMimeType ?? null) : null;

    if (uploadedFile) {
      if (uploadedFile.size > maxBytes) return Response.json({ error: "file_too_large", maxBytes }, { status: 413 });
      if (!allowedTypes.has(uploadedFile.type)) return Response.json({ error: "unsupported_file_type" }, { status: 415 });
      const safeName = uploadedFile.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80) || "stone.jpg";
      const pathname = `gemhouse/${owner.id}/certificates/${crypto.randomUUID()}-${safeName}`;
      const blob = await put(pathname, uploadedFile, { access: "private", addRandomSuffix: false, contentType: uploadedFile.type });
      photoBlobPath = blob.pathname;
      photoMimeType = uploadedFile.type;
    }

    const token = issueTrackingToken();

    const created = await getTransactionalDb().transaction(async (tx) => {
      if (v.itemId) {
        const [item] = await tx
          .select({ id: inventoryItems.id })
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, v.itemId), eq(inventoryItems.userId, owner.id)))
          .limit(1);
        if (!item) throw new Error("item_not_found");
      }

      const certificateNumber = isAutoNumber(v.certificateNumber)
        ? await nextDocumentNumber(tx, owner.id, "CERT")
        : v.certificateNumber!.trim();

      const [cert] = await tx
        .insert(gemCertificates)
        .values({
          userId: owner.id,
          certificateNumber,
          issueDate: v.issueDate,
          itemId: v.itemId ?? null,
          clientName: v.clientName ?? null,
          reference: v.reference ?? null,
          photoBlobPath,
          photoMimeType,
          identification: v.identification,
          species: v.species ?? null,
          variety: v.variety ?? null,
          colour: v.colour ?? null,
          weightCt: v.weightCt === undefined ? null : String(v.weightCt),
          dimensionsMm: v.dimensionsMm ?? null,
          shapeCut: v.shapeCut ?? null,
          cuttingStyle: v.cuttingStyle ?? null,
          transparency: v.transparency ?? null,
          refractiveIndex: v.refractiveIndex ?? null,
          specificGravity: v.specificGravity ?? null,
          opticCharacter: v.opticCharacter ?? null,
          pleochroism: v.pleochroism ?? null,
          fluorescence: v.fluorescence ?? null,
          absorptionSpectrum: v.absorptionSpectrum ?? null,
          magnificationNotes: v.magnificationNotes ?? null,
          origin: v.origin ?? null,
          treatmentComments: v.treatmentComments ?? null,
          testedBy: v.testedBy ?? null,
          signatory: v.signatory ?? null,
          notes: v.notes ?? null,
          verifyTokenHash: token.hash,
          verifyTokenEncrypted: token.encrypted,
          verifyEnabled: true,
        })
        .returning();

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "gem_certificate",
        entityId: cert.id,
        action: "created",
        details: { certificateNumber, identification: v.identification, weightCt: v.weightCt ?? null },
      });

      return cert;
    });

    return Response.json(
      {
        certificate: {
          ...created,
          verifyTokenEncrypted: undefined,
          hasPhoto: Boolean(created.photoBlobPath),
          photoUrl: created.photoBlobPath ? `/api/certificates/${created.id}/photo` : null,
          verifyUrl: verifyUrlFromRequest(request, token.token),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message.includes("gem_certificates_user_number_unique")) {
      return Response.json({ error: "duplicate_certificate_number" }, { status: 409 });
    }
    if (message === "item_not_found") return Response.json({ error: message }, { status: 404 });
    console.error("Certificate create failed:", error);
    return Response.json({ error: "certificate_create_failed" }, { status: 500 });
  }
}
