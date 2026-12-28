import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import {
  auditEvents,
  billingDocuments,
  billingLines,
  billingPayments,
  cashEntries,
  contacts,
  customerOrders,
  inventoryItems,
} from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { isAutoNumber, nextDocumentNumber } from "@/lib/api/sequences";
import { ensureBillingSchema } from "@/lib/db/ensure-billing-schema";

export const dynamic = "force-dynamic";

const optionalDate = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
);
const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().uuid().optional()
);
const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().max(max).optional()
  );

const lineSchema = z
  .object({
    itemId: optionalUuid,
    lineType: z.enum(["service", "custom_item", "gem", "jewellery", "other"]).default("service"),
    description: z.string().trim().min(2).max(240),
    quantity: z.coerce.number().finite().positive().max(100000),
    unit: z.string().trim().min(1).max(30).default("service"),
    originalUnitPrice: z.coerce.number().finite().min(0).max(100000000000).optional(),
    discountType: z.enum(["none", "percent", "fixed"]).default("none"),
    discountValue: z.coerce.number().finite().min(0).max(100000000000).default(0),
    unitPrice: z.coerce.number().finite().min(0).max(100000000000),
    notes: optionalText(1000),
  })
  .strict()
  .superRefine((line, ctx) => {
    if (line.discountType === "percent" && line.discountValue > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Line discount percentage cannot exceed 100%.",
      });
    }
  });

const schema = z
  .object({
    documentType: z.enum(["quotation", "invoice"]),
    documentNumber: z.string().trim().max(60).optional(),
    customerId: optionalUuid,
    customerOrderId: optionalUuid,
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dueDate: optionalDate,
    currency: z.enum(["LKR", "USD", "EUR", "GBP", "AED"]).default("LKR"),
    exchangeRateToLkr: z.coerce.number().finite().positive().max(100000000).default(1),
    discountType: z.enum(["fixed", "percent"]).default("fixed"),
    discountValue: z.coerce.number().finite().min(0).max(100000000000).optional(),
    discount: z.coerce.number().finite().min(0).max(100000000000).default(0),
    taxRate: z.coerce.number().finite().min(0).max(100).default(0),
    amountReceived: z.coerce.number().finite().min(0).max(100000000000).default(0),
    paymentMethod: z.enum(["cash", "bank_transfer", "card", "cheque", "other"]).default("cash"),
    paymentReference: optionalText(160),
    terms: optionalText(2000),
    notes: optionalText(3000),
    lines: z.array(lineSchema).min(1).max(100),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.dueDate && value.dueDate < value.issueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Due date cannot be before issue date.",
      });
    }
    if (value.documentType === "quotation" && value.amountReceived > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["amountReceived"],
        message: "A quotation cannot receive a payment.",
      });
    }
    if (value.discountType === "percent" && (value.discountValue ?? value.discount) > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Invoice discount percentage cannot exceed 100%.",
      });
    }
  });

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function computeLine(line: z.infer<typeof lineSchema>) {
  const qty = line.quantity;
  const actualUnit = round2(line.originalUnitPrice ?? line.unitPrice);
  const grossLine = round2(qty * actualUnit);

  let discountType: "none" | "percent" | "fixed" = line.discountType;
  let discountValue = round2(line.discountValue);
  let effectiveUnit = round2(line.unitPrice);
  let discountAmount = 0;

  if (discountType === "percent") {
    const pct = Math.min(100, Math.max(0, discountValue));
    discountValue = pct;
    discountAmount = round2(grossLine * (pct / 100));
    effectiveUnit = round2(Math.max(0, actualUnit * (1 - pct / 100)));
  } else if (discountType === "fixed") {
    discountAmount = round2(Math.min(grossLine, Math.max(0, discountValue)));
    discountValue = discountAmount;
    const netLine = round2(Math.max(0, grossLine - discountAmount));
    effectiveUnit = qty > 0 ? round2(netLine / qty) : 0;
  } else if (actualUnit > effectiveUnit + 0.004) {
    // User typed both an actual price and a lower discounted unit price directly
    const netLine = round2(qty * effectiveUnit);
    discountAmount = round2(Math.max(0, grossLine - netLine));
    discountType = "fixed";
    discountValue = discountAmount;
  } else {
    discountType = "none";
    discountValue = 0;
    discountAmount = 0;
    effectiveUnit = actualUnit;
  }

  const lineTotal = round2(Math.max(0, grossLine - discountAmount));
  return {
    itemId: line.itemId ?? null,
    lineType: line.lineType,
    description: line.description,
    quantity: qty,
    unit: line.unit,
    originalUnitPrice: actualUnit,
    discountType,
    discountValue,
    discountAmount,
    unitPrice: effectiveUnit,
    grossLine,
    lineTotal,
    notes: line.notes ?? null,
  };
}

export async function GET(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    await ensureBillingSchema();
    const db = getDb();
    const rows = await db
      .select({
        id: billingDocuments.id,
        customerId: billingDocuments.customerId,
        customerOrderId: billingDocuments.customerOrderId,
        documentNumber: billingDocuments.documentNumber,
        documentType: billingDocuments.documentType,
        status: billingDocuments.status,
        issueDate: billingDocuments.issueDate,
        dueDate: billingDocuments.dueDate,
        currency: billingDocuments.currency,
        exchangeRateToLkr: billingDocuments.exchangeRateToLkr,
        subtotal: billingDocuments.subtotal,
        grossSubtotal: billingDocuments.grossSubtotal,
        totalLineDiscount: billingDocuments.totalLineDiscount,
        discountType: billingDocuments.discountType,
        discountValue: billingDocuments.discountValue,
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
        customerName: contacts.name,
        customerCompany: contacts.company,
        customerPhone: contacts.phone,
        customerEmail: contacts.email,
        customerAddress: contacts.address,
        orderNumber: customerOrders.orderNumber,
        orderTitle: customerOrders.title,
        orderType: customerOrders.orderType,
      })
      .from(billingDocuments)
      .leftJoin(contacts, eq(billingDocuments.customerId, contacts.id))
      .leftJoin(customerOrders, eq(billingDocuments.customerOrderId, customerOrders.id))
      .where(eq(billingDocuments.userId, owner.id))
      .orderBy(desc(billingDocuments.issueDate), desc(billingDocuments.createdAt));

    const ids = rows.map((row) => row.id);
    const [lines, payments] = ids.length
      ? await Promise.all([
          db
            .select()
            .from(billingLines)
            .where(and(eq(billingLines.userId, owner.id), inArray(billingLines.documentId, ids)))
            .orderBy(billingLines.createdAt),
          db
            .select()
            .from(billingPayments)
            .where(and(eq(billingPayments.userId, owner.id), inArray(billingPayments.documentId, ids)))
            .orderBy(desc(billingPayments.paidAt), desc(billingPayments.createdAt)),
        ])
      : [[], []];

    return Response.json(
      {
        documents: rows.map((row) => ({
          ...row,
          grossSubtotal: row.grossSubtotal ?? row.subtotal,
          lines: lines.filter((line) => line.documentId === row.id),
          payments: payments.filter((payment) => payment.documentId === row.id),
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Billing read failed:", error);
    return Response.json({ error: "billing_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: "invalid_input", details: parsed.error.flatten() }, { status: 400 });
    }
    const value = parsed.data;
    const computedLines = value.lines.map(computeLine);
    const grossSubtotal = round2(computedLines.reduce((sum, line) => sum + line.grossLine, 0));
    const totalLineDiscount = round2(computedLines.reduce((sum, line) => sum + line.discountAmount, 0));
    const subtotal = round2(computedLines.reduce((sum, line) => sum + line.lineTotal, 0));

    const invoiceDiscountInput = value.discountValue ?? value.discount;
    const invoiceDiscount =
      value.discountType === "percent"
        ? round2(subtotal * (Math.min(100, Math.max(0, invoiceDiscountInput)) / 100))
        : round2(invoiceDiscountInput);

    if (invoiceDiscount > subtotal + 0.005) {
      return Response.json({ error: "discount_exceeds_subtotal" }, { status: 400 });
    }

    const taxable = round2(Math.max(0, subtotal - invoiceDiscount));
    const taxAmount = round2((taxable * value.taxRate) / 100);
    const total = round2(taxable + taxAmount);

    await ensureBillingSchema();
    const result = await getTransactionalDb().transaction(async (tx) => {
      if (value.customerId) {
        const [customer] = await tx
          .select({ id: contacts.id })
          .from(contacts)
          .where(and(eq(contacts.id, value.customerId), eq(contacts.userId, owner.id)))
          .limit(1);
        if (!customer) throw new Error("billing_customer_not_found");
      }

      // Verify any linked inventory item IDs belong to this owner
      const referencedItemIds = [...new Set(computedLines.map((line) => line.itemId).filter((id): id is string => Boolean(id)))];
      if (referencedItemIds.length > 0) {
        const foundItems = await tx
          .select({ id: inventoryItems.id })
          .from(inventoryItems)
          .where(and(eq(inventoryItems.userId, owner.id), inArray(inventoryItems.id, referencedItemIds)));
        if (foundItems.length !== referencedItemIds.length) {
          throw new Error("billing_item_not_found");
        }
      }

      let order = null as typeof customerOrders.$inferSelect | null;
      if (value.customerOrderId) {
        const [found] = await tx
          .select()
          .from(customerOrders)
          .where(and(eq(customerOrders.id, value.customerOrderId), eq(customerOrders.userId, owner.id)))
          .for("update")
          .limit(1);
        if (!found) throw new Error("billing_order_not_found");
        if (value.customerId && found.contactId !== value.customerId) throw new Error("billing_order_customer_mismatch");
        order = found;
        if (value.documentType === "invoice") {
          const [existing] = await tx
            .select({ id: billingDocuments.id })
            .from(billingDocuments)
            .where(
              and(
                eq(billingDocuments.userId, owner.id),
                eq(billingDocuments.customerOrderId, found.id),
                eq(billingDocuments.documentType, "invoice"),
                ne(billingDocuments.status, "void")
              )
            )
            .limit(1);
          if (existing) throw new Error("billing_order_already_invoiced");
        }
      }

      const openingPayment = value.documentType === "invoice" && order ? round2(Number(order.depositPaid)) : 0;
      if (openingPayment > total + 0.005) throw new Error("billing_opening_deposit_exceeds_total");
      const paymentReceived = value.documentType === "invoice" ? round2(value.amountReceived) : 0;
      if (openingPayment + paymentReceived > total + 0.005) throw new Error("payment_exceeds_balance");
      const paidAtIssue = round2(openingPayment + paymentReceived);

      const status =
        value.documentType === "quotation"
          ? "sent"
          : total === 0 || paidAtIssue >= total - 0.005
            ? "paid"
            : paidAtIssue > 0
              ? "partially_paid"
              : "issued";

      const documentNumber = isAutoNumber(value.documentNumber)
        ? await nextDocumentNumber(tx, owner.id, value.documentType === "quotation" ? "QT" : "SVC")
        : value.documentNumber!.trim();

      const resolvedCustomerId = value.customerId ?? order?.contactId ?? null;

      const [document] = await tx
        .insert(billingDocuments)
        .values({
          userId: owner.id,
          customerId: resolvedCustomerId,
          customerOrderId: order?.id ?? null,
          documentNumber,
          documentType: value.documentType,
          status,
          issueDate: value.issueDate,
          dueDate: value.dueDate ?? null,
          currency: value.currency,
          exchangeRateToLkr: String(value.exchangeRateToLkr),
          subtotal: String(subtotal),
          grossSubtotal: String(grossSubtotal),
          totalLineDiscount: String(totalLineDiscount),
          discountType: value.discountType,
          discountValue: String(round2(invoiceDiscountInput)),
          discount: String(invoiceDiscount),
          taxRate: String(value.taxRate),
          taxAmount: String(taxAmount),
          total: String(total),
          amountPaid: String(paidAtIssue),
          terms: value.terms ?? null,
          notes: value.notes ?? null,
          updatedAt: new Date(),
        })
        .returning();
      if (!document) throw new Error("billing_document_create_failed");

      await tx.insert(billingLines).values(
        computedLines.map((line) => ({
          userId: owner.id,
          documentId: document.id,
          itemId: line.itemId,
          lineType: line.lineType,
          description: line.description,
          quantity: String(line.quantity),
          unit: line.unit,
          originalUnitPrice: String(line.originalUnitPrice),
          discountType: line.discountType,
          discountValue: String(line.discountValue),
          discountAmount: String(line.discountAmount),
          unitPrice: String(line.unitPrice),
          lineTotal: String(line.lineTotal),
          notes: line.notes,
        }))
      );

      if (openingPayment > 0 && order) {
        await tx.insert(billingPayments).values({
          userId: owner.id,
          documentId: document.id,
          receiptNumber: "OPEN-" + documentNumber,
          amount: String(openingPayment),
          currency: value.currency,
          paidAt: order.receivedAt,
          paymentMethod: "previously_received",
          reference: order.orderNumber,
          notes: "Deposit carried forward from the existing customer order record.",
          isOpeningBalance: true,
        });
      }

      let payment = null as typeof billingPayments.$inferSelect | null;
      if (paymentReceived > 0) {
        const receiptNumber = await nextDocumentNumber(tx, owner.id, "RCT");
        const [createdPayment] = await tx
          .insert(billingPayments)
          .values({
            userId: owner.id,
            documentId: document.id,
            receiptNumber,
            amount: String(paymentReceived),
            currency: value.currency,
            paidAt: value.issueDate,
            paymentMethod: value.paymentMethod,
            reference: value.paymentReference ?? null,
            notes: "Payment received when the bill was issued.",
          })
          .returning();
        payment = createdPayment ?? null;
        await tx.insert(cashEntries).values({
          userId: owner.id,
          entryType: "income",
          category: "operating_income",
          entryDate: value.issueDate,
          description: "Payment received on invoice " + documentNumber,
          amount: String(paymentReceived),
          currency: value.currency,
          exchangeRateToLkr: String(value.exchangeRateToLkr),
          contactId: resolvedCustomerId,
          paymentMethod: value.paymentMethod,
          reference: value.paymentReference ?? receiptNumber,
          notes: "Receipt " + receiptNumber,
        });
      }

      if (order) {
        await tx
          .update(customerOrders)
          .set({
            quotedAmount: String(total),
            depositPaid: value.documentType === "invoice" ? String(paidAtIssue) : order.depositPaid,
            currency: value.currency,
            updatedAt: new Date(),
          })
          .where(and(eq(customerOrders.id, order.id), eq(customerOrders.userId, owner.id)));
      }

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "billing_document",
        entityId: document.id,
        action: "created",
        details: {
          documentNumber,
          documentType: value.documentType,
          grossSubtotal,
          totalLineDiscount,
          invoiceDiscount,
          total,
          currency: value.currency,
          customerId: resolvedCustomerId,
          customerOrderId: order?.id ?? null,
          openingPayment,
          paymentReceived,
          receiptNumber: payment?.receiptNumber ?? null,
        },
      });
      return { document, openingPayment, payment };
    });

    return Response.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message.includes("billing_documents_user_number_unique")) {
      return Response.json({ error: "duplicate_document_number" }, { status: 409 });
    }
    const status =
      message === "billing_customer_not_found" ||
      message === "billing_order_not_found" ||
      message === "billing_item_not_found"
        ? 404
        : [
              "billing_order_customer_mismatch",
              "billing_order_already_invoiced",
              "billing_opening_deposit_exceeds_total",
              "payment_exceeds_balance",
            ].includes(message)
          ? 409
          : 500;
    if (status === 500) console.error("Billing document create failed:", error);
    return Response.json({ error: status === 500 ? "billing_document_create_failed" : message }, { status });
  }
}
