import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, inventoryItems, saleLines, sales, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";
const schema = z.object({ action: z.literal("void"), reason: z.string().trim().max(500).optional() }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "invalid_input", details: parsed.error.flatten() }, { status: 400 });

    const result = await getTransactionalDb().transaction(async (tx) => {
      const [sale] = await tx
        .select()
        .from(sales)
        .where(and(eq(sales.id, id), eq(sales.userId, owner.id)))
        .for("update")
        .limit(1);
      if (!sale) throw new Error("sale_not_found");
      if (sale.status === "void") throw new Error("sale_already_void");

      const lines = await tx
        .select()
        .from(saleLines)
        .where(and(eq(saleLines.saleId, sale.id), eq(saleLines.userId, owner.id)));

      for (const line of lines) {
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, line.itemId), eq(inventoryItems.userId, owner.id)))
          .for("update")
          .limit(1);
        if (!item) continue;
        if (["in_processing", "processed", "archived"].includes(item.status)) {
          throw new Error("sale_stock_has_subsequent_history");
        }
        const itemMovements = await tx.select().from(stockMovements)
          .where(and(eq(stockMovements.userId, owner.id), eq(stockMovements.itemId, item.id)))
          .orderBy(asc(stockMovements.createdAt));
        const originalSaleIndex = itemMovements.findIndex(
          (movement) => movement.movementType === "sale" && movement.reference === sale.invoiceNumber
        );
        if (originalSaleIndex < 0 || itemMovements.slice(originalSaleIndex + 1).length > 0) {
          throw new Error("sale_stock_has_subsequent_history");
        }

        if (item.itemType === "gem_parcel") {
          const restoredWeight = Number((Number(item.weightCt ?? 0) + Number(line.weightCt ?? 0)).toFixed(3));
          const restoredCostLkr = Number(item.purchaseCostLkr ?? 0) + Number(line.costAtSale ?? 0) * Number(sale.exchangeRateToLkr ?? 1);
          await tx
            .update(inventoryItems)
            .set({
              weightCt: String(restoredWeight),
              purchaseCostLkr: String(restoredCostLkr),
              quantity: 1,
              status: "in_stock",
              updatedAt: new Date(),
            })
            .where(and(eq(inventoryItems.id, item.id), eq(inventoryItems.userId, owner.id)));

          await tx.insert(stockMovements).values({
            userId: owner.id,
            itemId: item.id,
            movementType: "return",
            quantityChange: item.quantity === 0 ? 1 : 0,
            weightChangeCt: String(Number(line.weightCt ?? 0)),
            fromLocation: null,
            toLocation: item.location,
            reference: sale.invoiceNumber,
            notes: parsed.data.reason || "Sale voided — parcel weight restored",
          });
        } else {
          const nextQuantity = item.quantity + line.quantity;
          await tx
            .update(inventoryItems)
            .set({
              quantity: nextQuantity,
              status: "in_stock",
              updatedAt: new Date(),
            })
            .where(and(eq(inventoryItems.id, item.id), eq(inventoryItems.userId, owner.id)));

          await tx.insert(stockMovements).values({
            userId: owner.id,
            itemId: item.id,
            movementType: "return",
            quantityChange: line.quantity,
            weightChangeCt: "0",
            fromLocation: null,
            toLocation: item.location,
            reference: sale.invoiceNumber,
            notes: parsed.data.reason || "Sale voided — stock restored",
          });
        }
      }

      const paidAmount = Number(sale.amountPaid ?? 0);
      // Do not fabricate a refund when voiding the sale. Any actual customer
      // refund is a separate cash movement and must be recorded when paid.

      const [updated] = await tx
        .update(sales)
        .set({ status: "void", updatedAt: new Date() })
        .where(and(eq(sales.id, id), eq(sales.userId, owner.id)))
        .returning();

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "sale",
        entityId: sale.id,
        action: "voided",
        details: {
          invoiceNumber: sale.invoiceNumber,
          paymentsRetainedForRefundReview: paidAmount,
          currency: sale.currency,
          reason: parsed.data.reason ?? null,
        },
      });

      return updated;
    });

    return Response.json({ sale: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message === "sale_not_found") return Response.json({ error: message }, { status: 404 });
    if (message === "sale_already_void" || message === "sale_stock_has_subsequent_history") return Response.json({ error: message }, { status: 409 });
    console.error("Sale void failed:", error);
    return Response.json({ error: "sale_void_failed" }, { status: 500 });
  }
}
