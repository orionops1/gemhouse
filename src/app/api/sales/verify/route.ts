import { and, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { contacts, inventoryItems, saleLines, sales } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });

  const ref = new URL(request.url).searchParams.get("ref")?.trim();
  if (!ref || ref.length < 2) {
    return Response.json({ error: "reference_required" }, { status: 400 });
  }

  try {
    const db = getDb();
    const [sale] = await db
      .select({
        id: sales.id,
        invoiceNumber: sales.invoiceNumber,
        reference: sales.reference,
        soldAt: sales.soldAt,
        currency: sales.currency,
        total: sales.total,
        amountPaid: sales.amountPaid,
        status: sales.status,
        paymentStatus: sales.paymentStatus,
        customerName: contacts.name,
        customerPhone: contacts.phone,
      })
      .from(sales)
      .leftJoin(contacts, eq(sales.customerId, contacts.id))
      .where(
        and(
          eq(sales.userId, owner.id),
          or(ilike(sales.reference, ref), ilike(sales.invoiceNumber, ref))!
        )
      )
      .limit(1);

    if (!sale) {
      return Response.json({ verified: false, query: ref });
    }

    const lines = await db
      .select({
        id: saleLines.id,
        sku: inventoryItems.sku,
        name: inventoryItems.name,
        quantity: saleLines.quantity,
        weightCt: saleLines.weightCt,
        lineTotal: saleLines.lineTotal,
      })
      .from(saleLines)
      .innerJoin(inventoryItems, eq(saleLines.itemId, inventoryItems.id))
      .where(and(eq(saleLines.saleId, sale.id), eq(saleLines.userId, owner.id)));

    return Response.json({
      verified: true,
      sale: { ...sale, lines },
    });
  } catch (error) {
    console.error("Sale verification failed:", error);
    return Response.json({ error: "sale_verify_failed" }, { status: 500 });
  }
}
