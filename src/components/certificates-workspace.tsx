"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, Award, ExternalLink, MessageCircle, Plus, Printer, QrCode, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
import { businessDate } from "@/lib/dates";

type InventoryItem = {
  id: string;
  sku: string;
  name: string;
  itemType: string;
  gemstoneSpecies: string | null;
  variety: string | null;
  colour: string | null;
  weightCt: string | null;
  lengthMm: string | null;
  widthMm: string | null;
  depthMm: string | null;
  cutShape: string | null;
  cutStyle: string | null;
  transparency: string | null;
  refractiveIndex: string | null;
  specificGravity: string | null;
  fluorescence: string | null;
  pleochroism: string | null;
  origin: string | null;
  treatment: string | null;
};

type Certificate = {
  id: string;
  certificateNumber: string;
  issueDate: string;
  itemId: string | null;
  itemSku: string | null;
  itemName: string | null;
  itemType: string | null;
  clientName: string | null;
  reference: string | null;
  hasPhoto: boolean;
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
  notes: string | null;
  verifyEnabled: boolean;
  verifyUrl: string | null;
};

type BusinessProfile = {
  businessName: string;
  registeredName: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
};

const blankForm = () => ({
  certificateNumber: "AUTO",
  issueDate: businessDate(),
  itemId: "",
  clientName: "",
  reference: "",
  identification: "",
  species: "",
  variety: "",
  colour: "",
  weightCt: "",
  dimensionsMm: "",
  shapeCut: "",
  cuttingStyle: "",
  transparency: "Transparent",
  refractiveIndex: "",
  specificGravity: "",
  opticCharacter: "",
  pleochroism: "",
  fluorescence: "",
  absorptionSpectrum: "",
  magnificationNotes: "",
  origin: "",
  treatmentComments: "",
  testedBy: "",
  signatory: "",
  notes: "",
});

export function CertificatesWorkspace() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [selected, setSelected] = useState<Certificate | null>(null);
  const [printLayout, setPrintLayout] = useState<"memo" | "report">("memo");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [whatsappUrl, setWhatsappUrl] = useState<string>("");
  const [whatsappPhone, setWhatsappPhone] = useState<string>("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [certRes, invRes, setRes] = await Promise.all([
        fetch("/api/certificates", { cache: "no-store" }),
        fetch("/api/inventory?limit=1000", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      const [certBody, invBody, setBody] = await Promise.all([certRes.json(), invRes.json(), setRes.json()]);
      if (!certRes.ok) throw new Error(certBody.error || "Unable to load certificates.");
      setCertificates(certBody.certificates || []);
      setItems(invBody.items || []);
      setProfile(setBody.settings || null);

      const params = new URLSearchParams(window.location.search);
      const itemIdParam = params.get("itemId");
      const certIdParam = params.get("certId");
      if (certIdParam) {
        const match = (certBody.certificates || []).find((c: Certificate) => c.id === certIdParam);
        if (match) setSelected(match);
      } else if (itemIdParam && (invBody.items || []).length) {
        const found = (invBody.items as InventoryItem[]).find((i) => i.id === itemIdParam);
        if (found) {
          prefillFromItem(found, invBody.items);
          setShowCreate(true);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load certificates.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    if (!selected?.verifyUrl) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(selected.verifyUrl, { width: 180, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [selected]);

  function prefillFromItem(item: InventoryItem, _all?: InventoryItem[]) {
    const dims = [item.lengthMm, item.widthMm, item.depthMm].filter(Boolean).join(" x ");
    setForm((prev) => ({
      ...prev,
      itemId: item.id,
      identification: [item.variety || item.name, item.colour].filter(Boolean).join(" · "),
      species: item.gemstoneSpecies || "",
      variety: item.variety || "",
      colour: item.colour || "",
      weightCt: item.weightCt || "",
      dimensionsMm: dims ? `${dims} mm` : "",
      shapeCut: item.cutShape || "",
      cuttingStyle: item.cutStyle || "",
      transparency: item.transparency || "Transparent",
      refractiveIndex: item.refractiveIndex || "",
      specificGravity: item.specificGravity || "",
      pleochroism: item.pleochroism || "",
      fluorescence: item.fluorescence || "",
      origin: item.origin || "",
      treatmentComments: item.treatment || "",
      reference: item.sku,
    }));
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return certificates.filter(
      (c) =>
        !q ||
        [c.certificateNumber, c.identification, c.species || "", c.variety || "", c.colour || "", c.clientName || "", c.itemSku || ""].some(
          (v) => v.toLowerCase().includes(q)
        )
    );
  }, [certificates, query]);

  async function createCertificate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(form)) {
        if (v !== "") fd.set(k, v);
      }
      if (photoFile) fd.set("photo", photoFile);

      const response = await fetch("/api/certificates", { method: "POST", body: fd });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error === "duplicate_certificate_number" ? "That certificate number already exists." : body.error || "Unable to create certificate.");
      }

      setShowCreate(false);
      setForm(blankForm());
      setPhotoFile(null);
      setSelected(body.certificate);
      setPrintLayout("memo");
      setNotice(`Certificate ${body.certificate.certificateNumber} issued.`);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create certificate.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleVerify(cert: Certificate) {
    setSaving(true);
    try {
      const res = await fetch(`/api/certificates/${cert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verifyEnabled: !cert.verifyEnabled }),
      });
      if (res.ok) {
        setNotice(`QR verification ${!cert.verifyEnabled ? "enabled" : "disabled"} for ${cert.certificateNumber}.`);
        await refresh();
        setSelected((cur) => (cur && cur.id === cert.id ? { ...cur, verifyEnabled: !cert.verifyEnabled } : cur));
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteCert(cert: Certificate) {
    if (!window.confirm(`Delete certificate ${cert.certificateNumber}?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/certificates/${cert.id}`, { method: "DELETE" });
      if (res.ok) {
        setSelected(null);
        setNotice(`Certificate ${cert.certificateNumber} deleted.`);
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const businessName = profile?.businessName || "DISANAYAKE GEM STUDIO";

  function normalizeWhatsApp(value: string) {
    const digits = value.replace(/\D/g, "");
    if (!digits) return "";
    if (value.trim().startsWith("+")) return digits;
    if (digits.startsWith("00")) return digits.slice(2);
    if (digits.startsWith("0")) return "94" + digits.slice(1);
    if (digits.length === 9) return "94" + digits;
    return digits;
  }

  function shareCertWhatsApp(cert: Certificate, phoneOverride?: string) {
    const phone = normalizeWhatsApp(phoneOverride ?? whatsappPhone);
    const lines = [
      `Gemstone Certificate — ${businessName}`,
      `Certificate No: ${cert.certificateNumber}`,
      `Date: ${cert.issueDate}`,
      `Identification: ${cert.identification}`,
      cert.weightCt ? `Weight: ${cert.weightCt} ct` : "",
      cert.dimensionsMm ? `Dimensions: ${cert.dimensionsMm}` : "",
      cert.shapeCut ? `Shape & Cut: ${cert.shapeCut}` : "",
      cert.colour ? `Colour: ${cert.colour}` : "",
      cert.refractiveIndex ? `Refractive Index (RI): ${cert.refractiveIndex}` : "",
      cert.treatmentComments ? `Comments: ${cert.treatmentComments}` : "",
      cert.verifyEnabled && cert.verifyUrl ? `Verify online: ${cert.verifyUrl}` : "",
      `Thank you,\n${businessName}`,
    ].filter(Boolean).join("\n");
    const base = phone.length >= 8 && phone.length <= 15 ? `https://wa.me/${phone}` : "https://wa.me/";
    setWhatsappUrl(`${base}?text=${encodeURIComponent(lines)}`);
  }

  return (
    <main className="billing-page">
      <div className="commerce-top">
        <Link href="/" className="dossier-back"><ArrowLeft size={16} /> Disanayake Gem Studio</Link>
        <span><ShieldCheck size={14} /> Gemological certificates & memo cards</span>
      </div>

      <header className="commerce-heading">
        <div className="commerce-icon"><Award size={23} /></div>
        <div>
          <span className="eyebrow">GEMOLOGY & CERTIFICATION</span>
          <h1>Gemstone certificates</h1>
          <p>Issue small paper memo cards and full identification reports with dimensions, carat weight, refractive index, and QR verification.</p>
        </div>
        <div className="commerce-actions">
          <button className="secondary-button" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</button>
          <button className="primary-button" onClick={() => { setForm(blankForm()); setPhotoFile(null); setError(""); setShowCreate(true); }}>
            <Plus size={16} /> New certificate
          </button>
        </div>
      </header>

      <div className="billing-summary">
        <article><span>ISSUED CERTIFICATES</span><strong>{certificates.length}</strong><small>Memo cards & reports</small></article>
        <article><span>QR VERIFICATION ACTIVE</span><strong>{certificates.filter((c) => c.verifyEnabled).length}</strong><small>Scannable online verification</small></article>
        <article><span>LINKED TO INVENTORY</span><strong>{certificates.filter((c) => c.itemId).length}</strong><small>Attached to stock or jewellery</small></article>
        <article><span>STANDARDS</span><strong>Memo + A4</strong><small>Pocket card & full lab-style layout</small></article>
      </div>

      {notice && <div className="dossier-notice"><ShieldCheck size={15} />{notice}</div>}
      {error && <div className="form-error commerce-error">{error}</div>}

      <section className="billing-panel">
        <div className="billing-toolbar">
          <div className="search-box">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search certificate number, identification, colour, SKU or client…" />
          </div>
          <span className="record-count">{shown.length} CERTIFICATES</span>
        </div>

        {loading ? (
          <div className="table-state">Loading certificates…</div>
        ) : shown.length === 0 ? (
          <div className="dossier-empty">
            <Award size={26} />
            <h3>{certificates.length ? "No matching certificates" : "No certificates issued yet"}</h3>
            <p>Generate a small paper memo card or full identification report for any loose gemstone or jewellery stone.</p>
            <button className="primary-button" onClick={() => { setForm(blankForm()); setShowCreate(true); }}><Plus size={15} /> Issue first certificate</button>
          </div>
        ) : (
          <div className="billing-table-wrap">
            <table className="billing-table">
              <thead>
                <tr><th>CERT NO</th><th>DATE</th><th>IDENTIFICATION</th><th>WEIGHT / DIMS</th><th>RI</th><th>LINKED ITEM</th><th>QR VERIFY</th></tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="commerce-clickable-row" onClick={() => { setSelected(c); setPrintLayout("memo"); }}>
                    <td><button type="button" className="commerce-document-open" onClick={(e) => { e.stopPropagation(); setSelected(c); setPrintLayout("memo"); }}>{c.certificateNumber}</button><small>{c.clientName || c.reference || "—"}</small></td>
                    <td>{c.issueDate}</td>
                    <td><strong>{c.identification}</strong><small>{[c.species, c.colour, c.treatmentComments].filter(Boolean).join(" · ") || "—"}</small></td>
                    <td><strong>{c.weightCt ? `${c.weightCt} ct` : "—"}</strong><small>{c.dimensionsMm || "—"}</small></td>
                    <td>{c.refractiveIndex || "—"}</td>
                    <td>{c.itemSku ? `${c.itemSku} · ${c.itemName}` : "Standalone"}</td>
                    <td><span className={"commerce-status " + (c.verifyEnabled ? "paid" : "void")}>{c.verifyEnabled ? "Active" : "Disabled"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showCreate && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}>
          <section className="item-modal billing-create-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">GEMOLOGICAL CERTIFICATE</span>
                <h2>Issue gemstone certificate & memo card</h2>
                <p>Link an inventory stone/jewellery piece to auto-fill, or enter gemological measurements manually.</p>
              </div>
              <button className="icon-button" onClick={() => setShowCreate(false)}>×</button>
            </div>
            <form className="item-form" onSubmit={createCertificate}>
              <div className="form-grid">
                <label className="full-field">
                  Auto-fill from inventory item (optional)
                  <select value={form.itemId} onChange={(e) => {
                    const id = e.target.value;
                    setForm((p) => ({ ...p, itemId: id }));
                    const found = items.find((i) => i.id === id);
                    if (found) prefillFromItem(found);
                  }}>
                    <option value="">Standalone certificate (manual entry)</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>{i.sku} · {i.name} ({i.itemType.replaceAll("_", " ")}){i.weightCt ? ` · ${i.weightCt} ct` : ""}</option>
                    ))}
                  </select>
                </label>
                <label>Certificate number<input value={form.certificateNumber} onChange={(e) => setForm({ ...form, certificateNumber: e.target.value })} placeholder="AUTO" /></label>
                <label>Issue date *<input type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} /></label>
                <label className="full-field">Identification / Conclusion *<input required value={form.identification} onChange={(e) => setForm({ ...form, identification: e.target.value })} placeholder="e.g. Natural Blue Sapphire" /></label>
                <label>Species<input value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value })} placeholder="e.g. Natural Corundum" /></label>
                <label>Variety<input value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} placeholder="e.g. Blue Sapphire" /></label>
                <label>Weight (ct)<input type="number" min="0.001" step="0.001" value={form.weightCt} onChange={(e) => setForm({ ...form, weightCt: e.target.value })} placeholder="e.g. 3.120" /></label>
                <label>Dimensions (mm)<input value={form.dimensionsMm} onChange={(e) => setForm({ ...form, dimensionsMm: e.target.value })} placeholder="e.g. 9.31 x 6.70 x 5.64 mm" /></label>
                <label>Colour<input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} placeholder="e.g. Royal Blue" /></label>
                <label>Shape & Cut<input value={form.shapeCut} onChange={(e) => setForm({ ...form, shapeCut: e.target.value })} placeholder="e.g. Oval / Mixed" /></label>
                <label>Cutting style<input value={form.cuttingStyle} onChange={(e) => setForm({ ...form, cuttingStyle: e.target.value })} placeholder="e.g. Brilliant / Step" /></label>
                <label>Transparency<select value={form.transparency} onChange={(e) => setForm({ ...form, transparency: e.target.value })}><option value="Transparent">Transparent</option><option value="Translucent">Translucent</option><option value="Semi-translucent">Semi-translucent</option><option value="Opaque">Opaque</option></select></label>
                <label>Refractive Index (RI)<input value={form.refractiveIndex} onChange={(e) => setForm({ ...form, refractiveIndex: e.target.value })} placeholder="e.g. 1.762 - 1.770" /></label>
                <label>Specific Gravity (SG)<input value={form.specificGravity} onChange={(e) => setForm({ ...form, specificGravity: e.target.value })} placeholder="e.g. 4.00" /></label>
                <label>Optic character / Polariscope<input value={form.opticCharacter} onChange={(e) => setForm({ ...form, opticCharacter: e.target.value })} placeholder="e.g. Doubly Refractive (DR)" /></label>
                <label>Pleochroism<input value={form.pleochroism} onChange={(e) => setForm({ ...form, pleochroism: e.target.value })} placeholder="e.g. Dichroic (Blue / Greenish Blue)" /></label>
                <label>Fluorescence (LWUV / SWUV)<input value={form.fluorescence} onChange={(e) => setForm({ ...form, fluorescence: e.target.value })} placeholder="e.g. LW: Inert, SW: Inert" /></label>
                <label>Absorption spectrum<input value={form.absorptionSpectrum} onChange={(e) => setForm({ ...form, absorptionSpectrum: e.target.value })} placeholder="e.g. 450 nm band" /></label>
                <label className="full-field">Magnification / Inclusions<input value={form.magnificationNotes} onChange={(e) => setForm({ ...form, magnificationNotes: e.target.value })} placeholder="e.g. Silk needles, feathers, crystal inclusions" /></label>
                <label>Origin (if applicable)<input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="e.g. Sri Lanka (Ratnapura)" /></label>
                <label>Treatment / Comments<input value={form.treatmentComments} onChange={(e) => setForm({ ...form, treatmentComments: e.target.value })} placeholder="e.g. No indication of thermal treatment" /></label>
                <label>Client / Request of<input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} placeholder="Customer name (optional)" /></label>
                <label>Reference / Jewellery SKU<input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="e.g. Ring SKU or Order #" /></label>
                <label>Tested by (Gemmologist)<input value={form.testedBy} onChange={(e) => setForm({ ...form, testedBy: e.target.value })} placeholder="Name & credentials" /></label>
                <label>Authorized signatory<input value={form.signatory} onChange={(e) => setForm({ ...form, signatory: e.target.value })} placeholder="Signatory name" /></label>
                <label className="full-field">Stone photograph (JPG / PNG / WebP, max 4 MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} /></label>
                <label className="full-field">Internal notes (not printed)<textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Issuing…" : "Issue certificate"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <section className="item-modal billing-detail-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">GEMOLOGICAL CERTIFICATE</span>
                <h2>{selected.certificateNumber} · {selected.identification}</h2>
                <p>Issued {selected.issueDate}{selected.clientName ? ` · ${selected.clientName}` : ""}</p>
              </div>
              <button className="icon-button" onClick={() => setSelected(null)}>×</button>
            </div>

            <div className="billing-detail-actions">
              <button type="button" className={printLayout === "memo" ? "primary-button" : "secondary-button"} onClick={() => setPrintLayout("memo")}>Small Paper Memo Card</button>
              <button type="button" className={printLayout === "report" ? "primary-button" : "secondary-button"} onClick={() => setPrintLayout("report")}>Full A4 Report</button>
              <button type="button" className="secondary-button" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>
              <button type="button" className="secondary-button" onClick={() => shareCertWhatsApp(selected)}><MessageCircle size={15} /> Prepare WhatsApp</button>
              {selected.verifyUrl && (
                <a className="secondary-button" href={selected.verifyUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Verify link</a>
              )}
              <button type="button" className="secondary-button" disabled={saving} onClick={() => void toggleVerify(selected)}>
                <QrCode size={14} /> {selected.verifyEnabled ? "Disable QR" : "Enable QR"}
              </button>
              <button type="button" className="secondary-button" disabled={saving} onClick={() => void deleteCert(selected)}><Trash2 size={14} /></button>
            </div>
            {whatsappUrl && (
              <div className="order-created-link" style={{ margin: "0 24px 14px" }}>
                <MessageCircle size={16} />
                <strong>Certificate message ready:</strong>
                <input
                  type="text"
                  value={whatsappPhone}
                  onChange={(e) => { setWhatsappPhone(e.target.value); shareCertWhatsApp(selected, e.target.value); }}
                  placeholder="Optional WhatsApp # (e.g. 0771234567)"
                  style={{ height: 30, padding: "0 8px", borderRadius: 6, border: "1px solid #d5dcd8", fontSize: 11, maxWidth: 200 }}
                />
                <a className="order-action primary" href={whatsappUrl} target="_blank" rel="noreferrer">Open WhatsApp to send</a>
              </div>
            )}

            <div className="billing-print-sheet cert-print-sheet">
              {printLayout === "memo" ? (
                <div className="cert-memo-sheet">
                  <div className="cert-memo-pair">
                    <article className="cert-memo-card cert-memo-front">
                      <div className="cert-memo-header">
                        <div className="cert-memo-brand-row">
                          <img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt={businessName} className="cert-memo-logo" />
                          <div>
                            <strong>{businessName}</strong>
                            <small>GEMSTONE MEMO CARD</small>
                          </div>
                        </div>
                        <span>{selected.certificateNumber}</span>
                      </div>
                      <div className="cert-memo-body">
                        <div className="cert-memo-photo">
                          {selected.photoUrl ? <img src={selected.photoUrl} alt={selected.identification} /> : <span>NO PHOTO</span>}
                        </div>
                        <div className="cert-memo-specs">
                          <div className="cert-memo-id">{selected.identification}</div>
                          <div><span>Date</span><b>{selected.issueDate}</b></div>
                          <div><span>Weight</span><b>{selected.weightCt ? `${selected.weightCt} ct` : "—"}</b></div>
                          <div><span>Dims</span><b>{selected.dimensionsMm || "—"}</b></div>
                          <div><span>Shape/Cut</span><b>{selected.shapeCut || "—"}</b></div>
                          <div><span>Colour</span><b>{selected.colour || "—"}</b></div>
                          <div><span>RI</span><b>{selected.refractiveIndex || "—"}</b></div>
                          <div><span>Comment</span><b>{selected.treatmentComments || "—"}</b></div>
                        </div>
                      </div>
                      <div className="cert-memo-footer">{profile?.website || profile?.phone || businessName}</div>
                    </article>

                    <article className="cert-memo-card cert-memo-back">
                      <div className="cert-memo-back-head">
                        <strong>Important Notes & Verification</strong>
                        <small>{selected.certificateNumber}</small>
                      </div>
                      <div className="cert-memo-back-body">
                        <p>
                          This memo card summarizes the gemological observations recorded at the time of examination.
                          {selected.origin ? ` Reported origin: ${selected.origin}.` : ""}
                          {selected.specificGravity ? ` SG: ${selected.specificGravity}.` : ""}
                          {selected.opticCharacter ? ` Optic: ${selected.opticCharacter}.` : ""}
                          {" "}It is not a valuation or financial guarantee.
                        </p>
                        <div className="cert-memo-qr">
                          {qrDataUrl ? <img src={qrDataUrl} alt="Verify certificate QR" /> : <span>QR</span>}
                          <small>Scan to verify</small>
                        </div>
                      </div>
                      <div className="cert-memo-back-foot">
                        <div>
                          <strong>{selected.signatory || selected.testedBy || businessName}</strong>
                          <small>{[profile?.address, profile?.phone, profile?.email].filter(Boolean).join(" · ")}</small>
                        </div>
                      </div>
                    </article>
                  </div>
                </div>
              ) : (
                <div className="billing-document-paper cert-report-paper">
                  <div className="billing-paper-brand">
                    <span className="billing-paper-mark billing-paper-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt={businessName} className="brand-logo-img" /></span>
                    <div>
                      <strong>{businessName}</strong>
                      <small>{profile?.registeredName || "GEMOLOGICAL IDENTIFICATION REPORT"}</small>
                      {profile?.address && <small className="billing-seller-details">{profile.address}</small>}
                      {(profile?.phone || profile?.email) && <small className="billing-seller-details">{[profile.phone, profile.email].filter(Boolean).join(" · ")}</small>}
                    </div>
                    <span className="billing-paper-kind">GEM REPORT</span>
                  </div>

                  <div className="billing-paper-meta">
                    <div>
                      <span>REPORT NUMBER</span><strong>{selected.certificateNumber}</strong>
                      <span>ISSUE DATE</span><strong>{selected.issueDate}</strong>
                      {selected.reference && <><span>REFERENCE</span><strong>{selected.reference}</strong></>}
                    </div>
                    <div>
                      <span>IDENTIFICATION</span><strong>{selected.identification}</strong>
                      {selected.species && <><span>SPECIES</span><strong>{selected.species}</strong></>}
                      {selected.clientName && <><span>PREPARED FOR</span><strong>{selected.clientName}</strong></>}
                    </div>
                  </div>

                  <div className="cert-report-grid">
                    <div className="cert-report-table">
                      <div className="billing-paper-row"><span>Variety / Conclusion</span><strong>{selected.variety || selected.identification}</strong></div>
                      <div className="billing-paper-row"><span>Weight</span><strong>{selected.weightCt ? `${selected.weightCt} ct` : "—"}</strong></div>
                      <div className="billing-paper-row"><span>Measurements</span><strong>{selected.dimensionsMm || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Shape & Cut</span><strong>{[selected.shapeCut, selected.cuttingStyle].filter(Boolean).join(" · ") || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Colour & Transparency</span><strong>{[selected.colour, selected.transparency].filter(Boolean).join(" · ") || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Refractive Index (RI)</span><strong>{selected.refractiveIndex || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Specific Gravity (SG)</span><strong>{selected.specificGravity || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Optic Character</span><strong>{selected.opticCharacter || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Pleochroism</span><strong>{selected.pleochroism || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Fluorescence</span><strong>{selected.fluorescence || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Absorption Spectrum</span><strong>{selected.absorptionSpectrum || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Magnification</span><strong>{selected.magnificationNotes || "—"}</strong></div>
                      <div className="billing-paper-row"><span>Origin</span><strong>{selected.origin || "Not requested"}</strong></div>
                      <div className="billing-paper-row"><span>Treatment / Comments</span><strong>{selected.treatmentComments || "None"}</strong></div>
                    </div>

                    <div className="cert-report-side">
                      <div className="cert-report-photo">
                        {selected.photoUrl ? <img src={selected.photoUrl} alt={selected.identification} /> : <span>NO PHOTOGRAPH</span>}
                        <small>Photo not to actual scale</small>
                      </div>
                      {qrDataUrl && (
                        <div className="cert-report-qr">
                          <img src={qrDataUrl} alt="Verify certificate QR" />
                          <small>Scan to verify report</small>
                        </div>
                      )}
                    </div>
                  </div>

                  <footer>
                    <span>{businessName} · Tested by: {selected.testedBy || "Owner"} · Signatory: {selected.signatory || businessName}</span>
                    <p>This report reflects gemological observations made at the time of examination and is not a financial valuation or guarantee.</p>
                  </footer>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
