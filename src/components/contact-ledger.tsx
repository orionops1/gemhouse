"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, RefreshCw, ShieldCheck, UserRound } from "lucide-react";

type Contact = {
  id: string;
  contactType: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
};

type LedgerData = {
  contact: Contact;
  summary: {
    totalSalesLkr: number;
    salesPaidLkr: number;
    salesOutstandingLkr: number;
    totalServiceLkr: number;
    servicePaidLkr: number;
    serviceOutstandingLkr: number;
    totalReceivableLkr: number;
    totalPurchasesLkr: number;
    purchasesPaidLkr: number;
    totalPayableLkr: number;
    netBalanceLkr: number;
    orderCount: number;
  };
  sales: { id: string; invoiceNumber: string; soldAt: string; dueDate: string | null; currency: string; total: string; amountPaid: string; status: string; paymentStatus: string }[];
  billingDocuments: { id: string; documentNumber: string; documentType: string; status: string; issueDate: string; dueDate: string | null; currency: string; total: string; amountPaid: string }[];
  purchases: { id: string; purchaseNumber: string; purchasedAt: string; currency: string; total: string; amountPaid: string; status: string; paymentStatus: string }[];
  orders: { id: string; orderNumber: string; orderType: string; title: string; status: string; receivedAt: string; dueDate: string | null; currency: string; quotedAmount: string | null; depositPaid: string }[];
  cashEntries: { id: string; entryType: string; category: string; entryDate: string; description: string; amount: string; currency: string; reference: string | null }[];
};

const fmt = (value: string | number | null | undefined, currency = "LKR") =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0));

const cap = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function ContactLedger({ id }: { id: string }) {
  const [data, setData] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"invoices" | "purchases" | "orders" | "cashbook">("invoices");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/contacts/${id}/ledger`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load contact ledger.");
      setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load contact ledger.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [id]);

  if (loading) return <div className="dossier-loading"><span className="loader" /> Loading contact ledger…</div>;
  if (error || !data) {
    return (
      <main className="register-page">
        <Link href="/contacts" className="dossier-back"><ArrowLeft size={16} /> Back to contacts</Link>
        <div className="dossier-error"><ShieldCheck size={22} /><h2>Unable to open ledger</h2><p>{error || "Contact not found."}</p></div>
      </main>
    );
  }

  const { contact, summary } = data;
  const invoiceCount = data.sales.length + data.billingDocuments.length;

  return (
    <main className="register-page">
      <div className="register-top">
        <Link href="/contacts" className="dossier-back"><ArrowLeft size={16} /> Trade contacts</Link>
        <span><ShieldCheck size={14} /> Customer & supplier statement</span>
      </div>

      <header className="register-heading">
        <div className="register-icon"><UserRound size={23} /></div>
        <div>
          <span className="eyebrow">{cap(contact.contactType).toUpperCase()} LEDGER</span>
          <h1>{contact.name}</h1>
          <p>{[contact.company, contact.phone, contact.email, contact.address].filter(Boolean).join(" · ") || "No additional contact details recorded."}</p>
        </div>
        <div className="register-heading-actions">
          <button className="secondary-button" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</button>
          <Link href="/billing" className="primary-button"><BookOpen size={15} /> Open Billing</Link>
        </div>
      </header>

      <div className="billing-summary">
        <article>
          <span>CUSTOMER RECEIVABLE · LKR</span>
          <strong className={summary.totalReceivableLkr > 0 ? "billing-balance" : ""}>{fmt(summary.totalReceivableLkr)}</strong>
          <small>Outstanding product & service invoices</small>
        </article>
        <article>
          <span>SUPPLIER PAYABLE · LKR</span>
          <strong>{fmt(summary.totalPayableLkr)}</strong>
          <small>Outstanding purchase balances</small>
        </article>
        <article>
          <span>NET POSITION · LKR</span>
          <strong>{fmt(summary.netBalanceLkr)}</strong>
          <small>{summary.netBalanceLkr >= 0 ? "Net receivable from contact" : "Net payable to contact"}</small>
        </article>
        <article>
          <span>ACTIVE ORDERS</span>
          <strong>{summary.orderCount}</strong>
          <small>{invoiceCount} invoices/quotes · {data.purchases.length} purchases</small>
        </article>
      </div>

      <nav className="dossier-tabs" aria-label="Contact ledger sections">
        <button className={tab === "invoices" ? "active" : ""} onClick={() => setTab("invoices")}>Invoices & Quotes ({invoiceCount})</button>
        <button className={tab === "purchases" ? "active" : ""} onClick={() => setTab("purchases")}>Purchases ({data.purchases.length})</button>
        <button className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Service Orders ({data.orders.length})</button>
        <button className={tab === "cashbook" ? "active" : ""} onClick={() => setTab("cashbook")}>Cashbook ({data.cashEntries.length})</button>
      </nav>

      <section className="register-panel" style={{ marginTop: 14 }}>
        {tab === "invoices" && (
          invoiceCount === 0 ? (
            <div className="dossier-empty"><BookOpen size={24} /><h3>No sales or service billing yet</h3><p>Sales invoices, quotations, and service invoices for {contact.name} will appear here.</p></div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table">
                <thead><tr><th>DOCUMENT</th><th>KIND</th><th>DATE</th><th>TOTAL</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead>
                <tbody>
                  {data.sales.map((s) => (
                    <tr key={s.id}>
                      <td><Link href={`/billing?search=${encodeURIComponent(s.invoiceNumber)}`} className="commerce-document-open">{s.invoiceNumber}</Link></td>
                      <td>Product Sale</td>
                      <td>{s.soldAt}</td>
                      <td className="commerce-money">{fmt(s.total, s.currency)}</td>
                      <td>{fmt(s.amountPaid, s.currency)}</td>
                      <td>{fmt(Math.max(0, Number(s.total) - Number(s.amountPaid)), s.currency)}</td>
                      <td><span className={"commerce-status " + (s.status === "void" ? "void" : s.paymentStatus)}>{s.status === "void" ? "Void" : cap(s.paymentStatus)}</span></td>
                    </tr>
                  ))}
                  {data.billingDocuments.map((b) => (
                    <tr key={b.id}>
                      <td><Link href={`/billing?search=${encodeURIComponent(b.documentNumber)}`} className="commerce-document-open">{b.documentNumber}</Link></td>
                      <td>Service {cap(b.documentType)}</td>
                      <td>{b.issueDate}</td>
                      <td className="commerce-money">{fmt(b.total, b.currency)}</td>
                      <td>{fmt(b.amountPaid, b.currency)}</td>
                      <td>{fmt(Math.max(0, Number(b.total) - Number(b.amountPaid)), b.currency)}</td>
                      <td><span className={"commerce-status " + b.status}>{cap(b.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "purchases" && (
          data.purchases.length === 0 ? (
            <div className="dossier-empty"><BookOpen size={24} /><h3>No purchases recorded</h3><p>Stock purchases from {contact.name} will appear here.</p></div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table">
                <thead><tr><th>PURCHASE</th><th>DATE</th><th>TOTAL</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead>
                <tbody>
                  {data.purchases.map((p) => (
                    <tr key={p.id}>
                      <td><Link href="/purchases" className="commerce-document-open">{p.purchaseNumber}</Link></td>
                      <td>{p.purchasedAt}</td>
                      <td className="commerce-money">{fmt(p.total, p.currency)}</td>
                      <td>{fmt(p.amountPaid, p.currency)}</td>
                      <td>{fmt(Math.max(0, Number(p.total) - Number(p.amountPaid)), p.currency)}</td>
                      <td><span className={"commerce-status " + (p.status === "void" ? "void" : p.paymentStatus)}>{p.status === "void" ? "Void" : cap(p.paymentStatus)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "orders" && (
          data.orders.length === 0 ? (
            <div className="dossier-empty"><BookOpen size={24} /><h3>No service orders recorded</h3><p>Cutting, heat-treatment, and jewellery orders for {contact.name} will appear here.</p></div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table">
                <thead><tr><th>ORDER</th><th>TITLE</th><th>SERVICE</th><th>RECEIVED</th><th>QUOTED</th><th>PAID</th><th>STATUS</th></tr></thead>
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td><Link href="/orders" className="commerce-document-open">{o.orderNumber}</Link></td>
                      <td>{o.title}</td>
                      <td>{cap(o.orderType)}</td>
                      <td>{o.receivedAt}</td>
                      <td className="commerce-money">{o.quotedAmount ? fmt(o.quotedAmount, o.currency) : "—"}</td>
                      <td>{fmt(o.depositPaid, o.currency)}</td>
                      <td><span className={"order-status " + o.status}>{cap(o.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "cashbook" && (
          data.cashEntries.length === 0 ? (
            <div className="dossier-empty"><BookOpen size={24} /><h3>No cashbook entries linked</h3><p>Payments and receipts linked to {contact.name} will appear here.</p></div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table">
                <thead><tr><th>DATE</th><th>TYPE</th><th>CATEGORY</th><th>DESCRIPTION</th><th>REFERENCE</th><th>AMOUNT</th></tr></thead>
                <tbody>
                  {data.cashEntries.map((c) => (
                    <tr key={c.id}>
                      <td>{c.entryDate}</td>
                      <td><span className={"commerce-status " + (c.entryType === "income" ? "paid" : "unpaid")}>{cap(c.entryType)}</span></td>
                      <td>{cap(c.category)}</td>
                      <td>{c.description}</td>
                      <td>{c.reference || "—"}</td>
                      <td className="commerce-money">{fmt(c.amount, c.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>
    </main>
  );
}
