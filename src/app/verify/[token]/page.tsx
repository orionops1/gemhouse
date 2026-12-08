import type { Metadata } from "next";
import { CertificateVerification } from "@/components/certificate-verification";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Verify Gemstone Certificate | Disanayake Gem Studio",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function VerifyCertificatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CertificateVerification token={token} />;
}
