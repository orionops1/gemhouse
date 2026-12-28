import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  billingDocuments,
  billingPayments,
  cashEntries,
  contacts,
  customerOrders,
  purchasePayments,
  purchases,
  salePayments,
  sales,
} from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

const toLkr = (amount: string | number | null | undefined, rate: string | number | null | undefined) =>
  Number(amount || 0) * Number(rate || 1);

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const db = getDb();
    const [contact] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, owner.id)))
      .limit(1);

    if (!contact) return Response.json({ error: "contact_not_found" }, { status: 404 });

    const [saleRows, billingRows, purchaseRows, orderRows, cashRows] = await Promise.all([
      db.select().from(sales).where(and(eq(sales.userId, owner.id), eq(sales.customerId, id))).orderBy(desc(sales.soldAt)),
      db.select({
        id: billingDocuments.id,
        customerId: billingDocuments.customerId,
        documentNumber: billingDocuments.documentNumber,
        documentType: billingDocuments.documentType,
        status: billingDocuments.status,
        issueDate: billingDocuments.issueDate,
        dueDate: billingDocuments.dueDate,
        currency: billingDocuments.currency,
        exchangeRateToLkr: billingDocuments.exchangeRateToLkr,
        subtotal: billingDocuments.subtotal,
        discount: billingDocuments.discount,
        taxRate: billingDocuments.taxRate,
        taxAmount: billingDocuments.taxAmount,
        total: billingDocuments.total,
        amountPaid: billingDocuments.amountPaid,
        convertedToInvoiceNumber: billingDocuments.convertedToInvoiceNumber,
        terms: billingDocuments.terms,
        notes: billingDocuments.notes,
        createdAt: billingDocuments.createdAt,
        updatedAt: billingDocuments.updatedAt,
      }).from(billingDocuments).where(and(eq(billingDocuments.userId, owner.id), eq(billingDocuments.customerId, id))).orderBy(desc(billingDocuments.issueDate)),
      db.select().from(purchases).where(and(eq(purchases.userId, owner.id), eq(purchases.supplierId, id))).orderBy(desc(purchases.purchasedAt)),
      db.select().from(customerOrders).where(and(eq(customerOrders.userId, owner.id), eq(customerOrders.contactId, id))).orderBy(desc(customerOrders.receivedAt)),
      db.select().from(cashEntries).where(and(eq(cashEntries.userId, owner.id), eq(cashEntries.contactId, id))).orderBy(desc(cashEntries.entryDate)),
    ]);

    const saleIds = saleRows.map((r) => r.id);
    const billingIds = billingRows.map((r) => r.id);
    const purchaseIds = purchaseRows.map((r) => r.id);

    const [salePaymentRows, billingPaymentRows, purchasePaymentRows] = await Promise.all([
      saleIds.length ? db.select().from(salePayments).where(and(eq(salePayments.userId, owner.id), inArray(salePayments.saleId, saleIds))).orderBy(desc(salePayments.paidAt)) : [],
      billingIds.length ? db.select().from(billingPayments).where(and(eq(billingPayments.userId, owner.id), inArray(billingPayments.documentId, billingIds))).orderBy(desc(billingPayments.paidAt)) : [],
      purchaseIds.length ? db.select().from(purchasePayments).where(and(eq(purchasePayments.userId, owner.id), inArray(purchasePayments.purchaseId, purchaseIds))).orderBy(desc(purchasePayments.paidAt)) : [],
    ]);

    const activeSales = saleRows.filter((s) => s.status !== "void");
    const activeServiceInvoices = billingRows.filter((b) => b.documentType === "invoice" && b.status !== "void");
    const activePurchases = purchaseRows.filter((p) => p.status !== "void");

    const totalSalesLkr = activeSales.reduce((sum, s) => sum + toLkr(s.total, s.exchangeRateToLkr), 0);
    const salesPaidLkr = activeSales.reduce((sum, s) => sum + toLkr(s.amountPaid, s.exchangeRateToLkr), 0);
    const salesOutstandingLkr = activeSales.reduce((sum, s) => sum + toLkr(Math.max(0, Number(s.total) - Number(s.amountPaid)), s.exchangeRateToLkr), 0);

    const totalServiceLkr = activeServiceInvoices.reduce((sum, b) => sum + toLkr(b.total, b.exchangeRateToLkr), 0);
    const servicePaidLkr = activeServiceInvoices.reduce((sum, b) => sum + toLkr(b.amountPaid, b.exchangeRateToLkr), 0);
    const serviceOutstandingLkr = activeServiceInvoices.reduce((sum, b) => sum + toLkr(Math.max(0, Number(b.total) - Number(b.amountPaid)), b.exchangeRateToLkr), 0);

    const totalPurchasesLkr = activePurchases.reduce((sum, p) => sum + toLkr(p.total, p.exchangeRateToLkr), 0);
    const purchasesPaidLkr = activePurchases.reduce((sum, p) => sum + toLkr(p.amountPaid, p.exchangeRateToLkr), 0);
    const totalPayableLkr = activePurchases.reduce((sum, p) => sum + toLkr(Math.max(0, Number(p.total) - Number(p.amountPaid)), p.exchangeRateToLkr), 0);

    const totalReceivableLkr = salesOutstandingLkr + serviceOutstandingLkr;

    return Response.json({
      contact,
      summary: {
        totalSalesLkr,
        salesPaidLkr,
        salesOutstandingLkr,
        totalServiceLkr,
        servicePaidLkr,
        serviceOutstandingLkr,
        totalReceivableLkr,
        totalPurchasesLkr,
        purchasesPaidLkr,
        totalPayableLkr,
        netBalanceLkr: totalReceivableLkr - totalPayableLkr,
        orderCount: orderRows.length,
      },
      sales: saleRows.map((s) => ({ ...s, payments: salePaymentRows.filter((p) => p.saleId === s.id) })),
      billingDocuments: billingRows.map((b) => ({ ...b, payments: billingPaymentRows.filter((p) => p.documentId === b.id) })),
      purchases: purchaseRows.map((p) => ({ ...p, payments: purchasePaymentRows.filter((pay) => pay.purchaseId === p.id) })),
      orders: orderRows,
      cashEntries: cashRows,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Contact ledger read failed:", error);
    return Response.json({ error: "contact_ledger_unavailable" }, { status: 503 });
  }
}
