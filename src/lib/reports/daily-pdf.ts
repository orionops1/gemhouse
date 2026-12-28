import PDFDocument from "pdfkit";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  billingDocuments,
  businessSettings,
  cashEntries,
  customerOrders,
  gemCertificates,
  inventoryItems,
  purchases,
  sales,
} from "@/lib/db/schema";
import { businessDate } from "@/lib/dates";

const toLkr = (amount: string | number | null | undefined, rate: string | number | null | undefined) =>
  Number(amount || 0) * Number(rate || 1);

const fmtLkr = (value: number) =>
  "LKR " + new Intl.NumberFormat("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export async function generateDailyReportPdf(userId: string) {
  const db = getDb();
  const date = businessDate();

  const [settingsRows, items, saleRows, serviceInvoices, purchaseRows, cashRows, orderRows, certRows] = await Promise.all([
    db.select().from(businessSettings).where(eq(businessSettings.userId, userId)).limit(1),
    db.select().from(inventoryItems).where(eq(inventoryItems.userId, userId)),
    db.select().from(sales).where(and(eq(sales.userId, userId), ne(sales.status, "void"))),
    db.select({
      issueDate: billingDocuments.issueDate,
      total: billingDocuments.total,
      amountPaid: billingDocuments.amountPaid,
      exchangeRateToLkr: billingDocuments.exchangeRateToLkr,
    }).from(billingDocuments).where(and(eq(billingDocuments.userId, userId), eq(billingDocuments.documentType, "invoice"), ne(billingDocuments.status, "void"))),
    db.select().from(purchases).where(and(eq(purchases.userId, userId), ne(purchases.status, "void"))),
    db.select().from(cashEntries).where(eq(cashEntries.userId, userId)),
    db.select().from(customerOrders).where(eq(customerOrders.userId, userId)),
    db.select({ id: gemCertificates.id, issueDate: gemCertificates.issueDate }).from(gemCertificates).where(eq(gemCertificates.userId, userId)),
  ]);

  const profile = settingsRows[0];
  const businessName = profile?.businessName || "Disanayake Gem Studio";

  const activeItems = items.filter((i) => ["in_stock", "reserved", "in_processing"].includes(i.status));
  const stockValueLkr = activeItems
    .filter((i) => i.ownershipType === "business")
    .reduce((sum, i) => sum + Number(i.purchaseCostLkr || 0) * (i.itemType === "gem_parcel" ? 1 : i.quantity), 0);
  const totalCarats = activeItems.reduce((sum, i) => sum + Number(i.weightCt || 0), 0);

  const todaySales = saleRows.filter((s) => s.soldAt === date);
  const todaySalesLkr = todaySales.reduce((sum, s) => sum + toLkr(s.total, s.exchangeRateToLkr), 0);

  const todayService = serviceInvoices.filter((b) => b.issueDate === date);
  const todayServiceLkr = todayService.reduce((sum, b) => sum + toLkr(b.total, b.exchangeRateToLkr), 0);

  const todayPurchases = purchaseRows.filter((p) => p.purchasedAt === date);
  const todayPurchasesLkr = todayPurchases.reduce((sum, p) => sum + toLkr(p.total, p.exchangeRateToLkr), 0);

  const todayCashIn = cashRows.filter((c) => c.entryDate === date && c.entryType === "income").reduce((sum, c) => sum + toLkr(c.amount, c.exchangeRateToLkr), 0);
  const todayCashOut = cashRows.filter((c) => c.entryDate === date && c.entryType === "expense").reduce((sum, c) => sum + toLkr(c.amount, c.exchangeRateToLkr), 0);

  const totalCashIn = cashRows.filter((c) => c.entryType === "income").reduce((sum, c) => sum + toLkr(c.amount, c.exchangeRateToLkr), 0);
  const totalCashOut = cashRows.filter((c) => c.entryType === "expense").reduce((sum, c) => sum + toLkr(c.amount, c.exchangeRateToLkr), 0);

  const productReceivables = saleRows.reduce((sum, s) => sum + toLkr(Math.max(0, Number(s.total) - Number(s.amountPaid)), s.exchangeRateToLkr), 0);
  const serviceReceivables = serviceInvoices.reduce((sum, b) => sum + toLkr(Math.max(0, Number(b.total) - Number(b.amountPaid)), b.exchangeRateToLkr), 0);
  const payables = purchaseRows.reduce((sum, p) => sum + toLkr(Math.max(0, Number(p.total) - Number(p.amountPaid)), p.exchangeRateToLkr), 0);

  const activeOrders = orderRows.filter((o) => !["completed", "cancelled"].includes(o.status)).length;
  const readyOrders = orderRows.filter((o) => o.status === "ready_for_collection").length;
  const todayCerts = certRows.filter((c) => c.issueDate === date).length;

  const doc = new PDFDocument({ size: "A4", margin: 45 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const bufferPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  // Header Banner
  doc.rect(0, 0, doc.page.width, 88).fill("#6b1d2f");
  doc.fillColor("#ffffff").fontSize(20).font("Helvetica-Bold").text(businessName.toUpperCase(), 45, 26);
  doc.fontSize(10).font("Helvetica").fillColor("#f0dfe4").text(`Daily Business & Inventory Report  ·  ${date}`, 45, 52);

  let y = 112;
  const section = (title: string) => {
    doc.fillColor("#6b1d2f").fontSize(11).font("Helvetica-Bold").text(title, 45, y);
    y += 16;
    doc.moveTo(45, y).lineTo(550, y).strokeColor("#ebd9de").lineWidth(1).stroke();
    y += 10;
  };
  const row = (label: string, value: string) => {
    doc.fillColor("#4a5851").fontSize(10).font("Helvetica").text(label, 45, y);
    doc.fillColor("#1d2828").fontSize(10).font("Helvetica-Bold").text(value, 300, y, { width: 250, align: "right" });
    y += 18;
  };

  section(`TODAY'S ACTIVITY (${date})`);
  row("Product sales issued today", `${todaySales.length}  (${fmtLkr(todaySalesLkr)})`);
  row("Service invoices issued today", `${todayService.length}  (${fmtLkr(todayServiceLkr)})`);
  row("Purchases recorded today", `${todayPurchases.length}  (${fmtLkr(todayPurchasesLkr)})`);
  row("Cashbook income today", fmtLkr(todayCashIn));
  row("Cashbook expenses today", fmtLkr(todayCashOut));
  row("Net cash movement today", fmtLkr(todayCashIn - todayCashOut));
  row("Gem certificates issued today", String(todayCerts));
  y += 12;

  section("INVENTORY POSITION");
  row("Active stock items", String(activeItems.length));
  row("Total pieces / units", String(activeItems.reduce((sum, i) => sum + i.quantity, 0)));
  row("Total carat weight", `${totalCarats.toFixed(3)} ct`);
  row("Business-owned stock cost value", fmtLkr(stockValueLkr));
  row("Customer / consignment items held", String(activeItems.filter((i) => i.ownershipType !== "business").length));
  y += 12;

  section("RECEIVABLES, PAYABLES & CASHBOOK");
  row("Customer receivables (Sales + Services)", fmtLkr(productReceivables + serviceReceivables));
  row("Supplier payables", fmtLkr(payables));
  row("Overall Cashbook net balance", fmtLkr(totalCashIn - totalCashOut));
  y += 12;

  section("CUSTOMER ORDERS & CERTIFICATES");
  row("Open job orders", String(activeOrders));
  row("Orders ready for collection", String(readyOrders));
  row("Total certificates issued", String(certRows.length));

  doc.fillColor("#8b978f").fontSize(8).font("Helvetica").text(
    `Generated automatically by ${businessName} · All amounts in LKR equivalent.`,
    45,
    doc.page.height - 45,
    { align: "center", width: 505 }
  );

  doc.end();
  const buffer = await bufferPromise;
  return {
    buffer,
    filename: `disanayake-gem-studio-daily-report-${date}.pdf`,
    date,
    businessName,
    profileEmail: profile?.email || null,
  };
}

export async function sendDailyReportEmail(params: { to: string; businessName: string; date: string; filename: string; pdfBuffer: Buffer }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("email_not_configured");
  }
  const from = process.env.REPORT_EMAIL_FROM || `${params.businessName} <onboarding@resend.dev>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: `${params.businessName} — Daily Business Report (${params.date})`,
      html: `<p>Attached is your daily business, inventory, cashbook, and receivables PDF report for <strong>${params.date}</strong>.</p>`,
      attachments: [
        {
          filename: params.filename,
          content: params.pdfBuffer.toString("base64"),
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown email error");
    throw new Error(`email_send_failed: ${errText.slice(0, 200)}`);
  }
  return response.json();
}
