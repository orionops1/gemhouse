import { ContactLedger } from "@/components/contact-ledger";

export default async function ContactLedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ContactLedger id={id} />;
}
