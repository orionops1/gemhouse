import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, cashEntries, inventoryItems, purchaseLines, purchases, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";
import { businessDate } from "@/lib/dates";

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
      const [purchase] = await tx
        .select()
        .from(purchases)
        .where(and(eq(purchases.id, id), eq(purchases.userId, owner.id)))
        .for("update")
        .limit(1);
      if (!purchase) throw new Error("purchase_not_found");
      if (purchase.status === "void") throw new Error("purchase_already_void");

      const lines = await tx
        .select()
        .from(purchaseLines)
        .where(and(eq(purchaseLines.purchaseId, purchase.id), eq(purchaseLines.userId, owner.id)));

      for (const line of lines) {
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, line.itemId), eq(inventoryItems.userId, owner.id)))
          .for("update")
          .limit(1);
        if (!item) throw new Error("purchase_stock_already_used");
        if (!["in_stock", "reserved"].includes(item.status)) throw new Error("purchase_stock_already_used");

        if (item.itemType === "gem_parcel") {
          const currentWeight = Number(item.weightCt ?? 0);
          const lineWeight = Number(line.weightCt ?? 0);
          if (currentWeight + 0.0005 < lineWeight) throw new Error("purchase_stock_already_used");
          const remainingWeight = Number(Math.max(0, currentWeight - lineWeight).toFixed(3));
          const isDepleted = remainingWeight <= 0.0005;
          await tx
            .update(inventoryItems)
            .set({
              weightCt: String(isDepleted ? 0 : remainingWeight),
              quantity: isDepleted ? 0 : 1,
              status: isDepleted ? "out_of_stock" : item.status,
              updatedAt: new Date(),
            })
            .where(and(eq(inventoryItems.id, item.id), eq(inventoryItems.userId, owner.id)));

          await tx.insert(stockMovements).values({
            userId: owner.id,
            itemId: item.id,
            movementType: "supplier_return",
            quantityChange: isDepleted ? -1 : 0,
            weightChangeCt: String(-lineWeight),
            fromLocation: item.location,
            toLocation: null,
            reference: purchase.purchaseNumber,
            notes: parsed.data.reason || "Purchase voided — parcel weight returned",
          });
        } else {
          if (item.quantity < line.quantity) throw new Error("purchase_stock_already_used");
          const nextQty = item.quantity - line.quantity;
          await tx
            .update(inventoryItems)
            .set({
              quantity: nextQty,
              status: nextQty === 0 ? "out_of_stock" : item.status,
              updatedAt: new Date(),
            })
            .where(and(eq(inventoryItems.id, item.id), eq(inventoryItems.userId, owner.id)));

          await tx.insert(stockMovements).values({
            userId: owner.id,
            itemId: item.id,
            movementType: "supplier_return",
            quantityChange: -line.quantity,
            weightChangeCt: "0",
            fromLocation: item.location,
            toLocation: null,
            reference: purchase.purchaseNumber,
            notes: parsed.data.reason || "Purchase voided — stock returned to supplier",
          });
        }
      }

      const paidAmount = Number(purchase.amountPaid ?? 0);
      if (paidAmount > 0) {
        await tx.insert(cashEntries).values({
          userId: owner.id,
          entryType: "income",
          category: "gem_purchase",
          entryDate: businessDate(),
          description: `Supplier refund / reversal for voided purchase ${purchase.purchaseNumber}`,
          amount: String(paidAmount),
          currency: purchase.currency,
          exchangeRateToLkr: purchase.exchangeRateToLkr,
          contactId: purchase.supplierId,
          purchaseId: purchase.id,
          reference: purchase.purchaseNumber,
          notes: parsed.data.reason ?? null,
        });
      }

      const [updated] = await tx
        .update(purchases)
        .set({ status: "void", updatedAt: new Date() })
        .where(and(eq(purchases.id, id), eq(purchases.userId, owner.id)))
        .returning();

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "purchase",
        entityId: purchase.id,
        action: "voided",
        details: {
          purchaseNumber: purchase.purchaseNumber,
          reversedPaidAmount: paidAmount,
          currency: purchase.currency,
          reason: parsed.data.reason ?? null,
        },
      });

      return updated;
    });

    return Response.json({ purchase: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message === "purchase_not_found") return Response.json({ error: message }, { status: 404 });
    if (message === "purchase_already_void" || message === "purchase_stock_already_used") {
      return Response.json({ error: message }, { status: 409 });
    }
    console.error("Purchase void failed:", error);
    return Response.json({ error: "purchase_void_failed" }, { status: 500 });
  }
}
