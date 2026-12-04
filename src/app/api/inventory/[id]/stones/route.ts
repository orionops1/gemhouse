import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, inventoryItems, jewelleryStones, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic = "force-dynamic";

const optionalText = (max: number) => z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().max(max).optional());
const optionalNumber = (max = 100000) => z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().finite().positive().max(max).optional());

const schema = z.object({
  stoneItemId: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().uuid().optional()),
  stoneName: optionalText(160),
  species: optionalText(80),
  variety: optionalText(80),
  colour: optionalText(60),
  weightCt: optionalNumber(100000),
  quantity: z.coerce.number().int().min(1).max(10000).default(1),
  role: z.enum(["center", "accent", "side", "other"]).default("center"),
  notes: optionalText(1000),
}).strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "invalid_id" }, { status: 400 });

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "invalid_input", details: parsed.error.flatten() }, { status: 400 });
    const v = parsed.data;
    if (!v.stoneItemId && !v.stoneName) return Response.json({ error: "stone_name_or_item_required" }, { status: 400 });

    const result = await getTransactionalDb().transaction(async (tx) => {
      const [jewellery] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, id), eq(inventoryItems.userId, owner.id)))
        .for("update")
        .limit(1);
      if (!jewellery) throw new Error("jewellery_not_found");
      if (jewellery.itemType !== "jewellery") throw new Error("not_a_jewellery_item");
      if (!["in_stock", "reserved"].includes(jewellery.status)) throw new Error("jewellery_item_not_available");

      let stoneName = v.stoneName ?? "Gemstone";
      let species = v.species ?? null;
      let variety = v.variety ?? null;
      let colour = v.colour ?? null;
      let weightCt = v.weightCt === undefined ? null : String(v.weightCt);
      let inventoryReserved = false;

      if (v.stoneItemId) {
        if (v.quantity !== 1) throw new Error("linked_stone_quantity_must_be_one");
        if (v.stoneItemId === jewellery.id) throw new Error("jewellery_cannot_mount_itself");

        const [linked] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, v.stoneItemId), eq(inventoryItems.userId, owner.id)))
          .for("update")
          .limit(1);
        if (!linked) throw new Error("stone_not_found");
        if (linked.itemType !== "gemstone") throw new Error("linked_stone_must_be_individual");
        if (linked.status !== "in_stock") throw new Error("stone_not_available_for_mounting");

        const [existingMount] = await tx
          .select({ id: jewelleryStones.id })
          .from(jewelleryStones)
          .where(and(eq(jewelleryStones.userId, owner.id), eq(jewelleryStones.stoneItemId, linked.id)))
          .limit(1);
        if (existingMount) throw new Error("stone_already_mounted");

        if (v.weightCt !== undefined && linked.weightCt !== null && Math.abs(v.weightCt - Number(linked.weightCt)) > 0.0005) {
          throw new Error("linked_stone_weight_mismatch");
        }
        stoneName = v.stoneName || `${linked.name} (${linked.sku})`;
        species = v.species || linked.gemstoneSpecies;
        variety = v.variety || linked.variety;
        colour = v.colour || linked.colour;
        weightCt = linked.weightCt;
        const destination = jewellery.location ?? linked.location;

        await tx.update(inventoryItems)
          .set({ status: "reserved", location: destination, updatedAt: new Date() })
          .where(and(eq(inventoryItems.id, linked.id), eq(inventoryItems.userId, owner.id)));
        await tx.insert(stockMovements).values({
          userId: owner.id,
          itemId: linked.id,
          movementType: "reserve",
          quantityChange: 0,
          weightChangeCt: "0",
          fromLocation: linked.location,
          toLocation: destination,
          reference: jewellery.sku,
          notes: `Mounted into jewellery ${jewellery.sku}`,
        });
        inventoryReserved = true;
      }

      const [created] = await tx
        .insert(jewelleryStones)
        .values({
          userId: owner.id,
          jewelleryItemId: jewellery.id,
          stoneItemId: v.stoneItemId ?? null,
          stoneName,
          species,
          variety,
          colour,
          weightCt,
          quantity: v.quantity,
          role: v.role,
          notes: v.notes ?? null,
        })
        .returning();

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "inventory_item",
        entityId: jewellery.id,
        action: "stone_mounted",
        details: { jewellerySku: jewellery.sku, stoneName, stoneItemId: v.stoneItemId ?? null, weightCt, role: v.role, inventoryReserved },
      });

      return { stone: created, inventoryReserved };
    });

    return Response.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    const status = message === "jewellery_not_found" || message === "stone_not_found" ? 404 :
      ["not_a_jewellery_item", "jewellery_item_not_available", "stone_not_available_for_mounting", "stone_already_mounted",
       "linked_stone_must_be_individual", "linked_stone_quantity_must_be_one", "linked_stone_weight_mismatch",
       "jewellery_cannot_mount_itself"].includes(message) ? 409 : 500;
    if (status === 500) console.error("Mount stone failed:", error);
    return Response.json({ error: message === "unknown_error" && status === 500 ? "mount_stone_failed" : message }, { status });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwner(request);
  if (!owner) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const stoneId = new URL(request.url).searchParams.get("stoneId");
  if (!z.string().uuid().safeParse(id).success || !stoneId || !z.string().uuid().safeParse(stoneId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  try {
    const result = await getTransactionalDb().transaction(async (tx) => {
      const [jewellery] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, id), eq(inventoryItems.userId, owner.id)))
        .for("update")
        .limit(1);
      if (!jewellery) throw new Error("jewellery_not_found");
      if (jewellery.itemType !== "jewellery") throw new Error("not_a_jewellery_item");
      if (!["in_stock", "reserved"].includes(jewellery.status)) throw new Error("jewellery_item_not_available");

      const [mounted] = await tx
        .select()
        .from(jewelleryStones)
        .where(and(eq(jewelleryStones.id, stoneId), eq(jewelleryStones.jewelleryItemId, jewellery.id), eq(jewelleryStones.userId, owner.id)))
        .limit(1);
      if (!mounted) throw new Error("mounted_stone_not_found");

      let inventoryReleased = false;
      let linkedStoneName = mounted.stoneName;
      if (mounted.stoneItemId) {
        const [linked] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, mounted.stoneItemId), eq(inventoryItems.userId, owner.id)))
          .for("update")
          .limit(1);
        if (linked) {
          linkedStoneName = `${linked.name} (${linked.sku})`;
          await tx.delete(jewelleryStones)
            .where(and(eq(jewelleryStones.id, mounted.id), eq(jewelleryStones.userId, owner.id)));

          const [otherMount] = await tx
            .select({ id: jewelleryStones.id })
            .from(jewelleryStones)
            .where(and(eq(jewelleryStones.userId, owner.id), eq(jewelleryStones.stoneItemId, linked.id)))
            .limit(1);
          const [mountReservation] = await tx
            .select({ id: stockMovements.id })
            .from(stockMovements)
            .where(and(
              eq(stockMovements.userId, owner.id),
              eq(stockMovements.itemId, linked.id),
              eq(stockMovements.movementType, "reserve"),
              eq(stockMovements.reference, jewellery.sku),
              eq(stockMovements.notes, `Mounted into jewellery ${jewellery.sku}`)
            ))
            .limit(1);

          if (!otherMount && linked.status === "reserved" && mountReservation) {
            const destination = jewellery.location ?? linked.location;
            await tx.update(inventoryItems)
              .set({ status: "in_stock", location: destination, updatedAt: new Date() })
              .where(and(eq(inventoryItems.id, linked.id), eq(inventoryItems.userId, owner.id)));
            await tx.insert(stockMovements).values({
              userId: owner.id,
              itemId: linked.id,
              movementType: "release",
              quantityChange: 0,
              weightChangeCt: "0",
              fromLocation: linked.location,
              toLocation: destination,
              reference: jewellery.sku,
              notes: `Unmounted from jewellery ${jewellery.sku}; loose stone returned to available stock`,
            });
            inventoryReleased = true;
          }
        } else {
          await tx.delete(jewelleryStones)
            .where(and(eq(jewelleryStones.id, mounted.id), eq(jewelleryStones.userId, owner.id)));
        }
      } else {
        await tx.delete(jewelleryStones)
          .where(and(eq(jewelleryStones.id, mounted.id), eq(jewelleryStones.userId, owner.id)));
      }

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "inventory_item",
        entityId: jewellery.id,
        action: "stone_unmounted",
        details: { stoneName: mounted.stoneName, stoneItemId: mounted.stoneItemId, inventoryReleased },
      });

      return { inventoryReleased, stoneName: linkedStoneName };
    });

    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    const status = message === "jewellery_not_found" || message === "mounted_stone_not_found" ? 404 :
      ["not_a_jewellery_item", "jewellery_item_not_available"].includes(message) ? 409 : 500;
    if (status === 500) console.error("Unmount stone failed:", error);
    return Response.json({ error: message === "unknown_error" && status === 500 ? "unmount_stone_failed" : message }, { status });
  }
}
