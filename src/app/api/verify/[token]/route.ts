import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { businessSettings, gemCertificates } from "@/lib/db/schema";
import { hashTrackingToken } from "@/lib/order-tracking";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return Response.json({ error: "certificate_not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const db = getDb();
    const [cert] = await db
      .select({
        id: gemCertificates.id,
        userId: gemCertificates.userId,
        certificateNumber: gemCertificates.certificateNumber,
        issueDate: gemCertificates.issueDate,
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
      })
      .from(gemCertificates)
      .where(and(eq(gemCertificates.verifyTokenHash, hashTrackingToken(token)), eq(gemCertificates.verifyEnabled, true)))
      .limit(1);

    if (!cert) {
      return Response.json({ error: "certificate_not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const [profile] = await db
      .select({
        businessName: businessSettings.businessName,
        registeredName: businessSettings.registeredName,
        address: businessSettings.address,
        phone: businessSettings.phone,
        email: businessSettings.email,
        website: businessSettings.website,
      })
      .from(businessSettings)
      .where(eq(businessSettings.userId, cert.userId))
      .limit(1);

    return Response.json(
      {
        certificate: {
          ...cert,
          userId: undefined,
          photoBlobPath: undefined,
          photoUrl: cert.photoBlobPath ? `/api/verify/${encodeURIComponent(token)}/photo` : null,
        },
        business: profile || { businessName: "Disanayake Gem Studio", registeredName: null, address: null, phone: null, email: null, website: null },
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
          "X-Robots-Tag": "noindex, nofollow",
          "Referrer-Policy": "no-referrer",
        },
      }
    );
  } catch (error) {
    console.error("Certificate verification failed:", error);
    return Response.json({ error: "verification_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
