"use client";

import { useEffect, useState } from "react";
import { Award, ShieldCheck } from "lucide-react";

type VerifiedCert = {
  certificate: {
    certificateNumber: string;
    issueDate: string;
    photoUrl: string | null;
    identification: string;
    species: string | null;
    variety: string | null;
    colour: string | null;
    weightCt: string | null;
    dimensionsMm: string | null;
    shapeCut: string | null;
    cuttingStyle: string | null;
    transparency: string | null;
    refractiveIndex: string | null;
    specificGravity: string | null;
    opticCharacter: string | null;
    pleochroism: string | null;
    fluorescence: string | null;
    absorptionSpectrum: string | null;
    magnificationNotes: string | null;
    origin: string | null;
    treatmentComments: string | null;
    testedBy: string | null;
    signatory: string | null;
  };
  business: {
    businessName: string;
    registeredName: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
  };
};

export function CertificateVerification({ token }: { token: string }) {
  const [data, setData] = useState<VerifiedCert | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/verify/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error("not_found");
        return body as VerifiedCert;
      })
      .then((body) => { if (active) setData(body); })
      .catch(() => { if (active) setMissing(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  return (
    <main className="tracking-page">
      <div className="tracking-brand">
        <span className="tracking-brand-mark brand-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span>
        <span>{data?.business.businessName || "DISANAYAKE GEM STUDIO"}</span>
      </div>
      <section className="tracking-card">
        {loading ? (
          <div className="tracking-state">
            <span className="tracking-eyebrow">CERTIFICATE VERIFICATION</span>
            <h1>Verifying certificate…</h1>
            <p>Please wait while we retrieve the gemstone certificate record.</p>
          </div>
        ) : missing || !data ? (
          <div className="tracking-state">
            <ShieldCheck size={27} />
            <h1>Certificate not found or disabled</h1>
            <p>This verification QR link is invalid or has been disabled by the issuing business.</p>
          </div>
        ) : (
          <>
            <span className="tracking-eyebrow"><Award size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />VERIFIED GEMSTONE CERTIFICATE</span>
            <h1>{data.certificate.identification}</h1>
            <div className="tracking-order-number">Certificate · {data.certificate.certificateNumber} · Issued {data.certificate.issueDate}</div>

            {data.certificate.photoUrl && (
              <div style={{ margin: "16px 0", textAlign: "center" }}>
                <img src={data.certificate.photoUrl} alt={data.certificate.identification} style={{ maxWidth: 180, maxHeight: 180, borderRadius: 10, border: "1px solid #e6ebe7" }} />
              </div>
            )}

            <div className="tracking-meta">
              <div><span>WEIGHT</span><strong>{data.certificate.weightCt ? `${data.certificate.weightCt} ct` : "—"}</strong></div>
              <div><span>DIMENSIONS</span><strong>{data.certificate.dimensionsMm || "—"}</strong></div>
              <div><span>REFRACTIVE INDEX</span><strong>{data.certificate.refractiveIndex || "—"}</strong></div>
              <div><span>COLOUR</span><strong>{data.certificate.colour || "—"}</strong></div>
              <div><span>SHAPE & CUT</span><strong>{data.certificate.shapeCut || "—"}</strong></div>
              <div><span>TREATMENT / COMMENTS</span><strong>{data.certificate.treatmentComments || "None"}</strong></div>
              {data.certificate.species && <div><span>SPECIES</span><strong>{data.certificate.species}</strong></div>}
              {data.certificate.origin && <div><span>ORIGIN</span><strong>{data.certificate.origin}</strong></div>}
              {data.certificate.specificGravity && <div><span>SPECIFIC GRAVITY</span><strong>{data.certificate.specificGravity}</strong></div>}
              {data.certificate.opticCharacter && <div><span>OPTIC CHARACTER</span><strong>{data.certificate.opticCharacter}</strong></div>}
            </div>
          </>
        )}
      </section>
      <footer className="tracking-footer">
        Issued by {data?.business.businessName || "Disanayake Gem Studio"}
        {data?.business.phone ? ` · ${data.business.phone}` : ""}
        {data?.business.website ? ` · ${data.business.website}` : ""}
      </footer>
    </main>
  );
}
