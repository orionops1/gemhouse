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
  reserveStone: z.boolean().default(true),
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

    const stone = await getTransactionalDb().transaction(async (tx) => {
      const [jewellery] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, id), eq(inventoryItems.userId, owner.id)))
        .limit(1);
      if (!jewellery) throw new Error("jewellery_not_found");

      let stoneName = v.stoneName ?? "Gemstone";
      let species = v.species ?? null;
      let variety = v.variety ?? null;
      let colour = v.colour ?? null;
      let weightCt = v.weightCt === undefined ? null : String(v.weightCt);

      if (v.stoneItemId) {
        const [linked] = await tx
          .select()
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, v.stoneItemId), eq(inventoryItems.userId, owner.id)))
          .for("update")
          .limit(1);
        if (!linked) throw new Error("stone_not_found");
        stoneName = v.stoneName || `${linked.name} (${linked.sku})`;
        species = v.species || linked.gemstoneSpecies;
        variety = v.variety || linked.variety;
        colour = v.colour || linked.colour;
        weightCt = v.weightCt !== undefined ? String(v.weightCt) : linked.weightCt;

        if (v.reserveStone && linked.status === "in_stock") {
          await tx
            .update(inventoryItems)
            .set({ status: "reserved", location: jewellery.location ?? linked.location, updatedAt: new Date() })
            .where(and(eq(inventoryItems.id, linked.id), eq(inventoryItems.userId, owner.id)));
          await tx.insert(stockMovements).values({
            userId: owner.id,
            itemId: linked.id,
            movementType: "reserve",
            quantityChange: 0,
            weightChangeCt: "0",
            fromLocation: linked.location,
            toLocation: jewellery.location ?? linked.location,
            reference: jewellery.sku,
            notes: `Mounted into jewellery ${jewellery.sku}`,
          });
        }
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
        details: { jewellerySku: jewellery.sku, stoneName, weightCt, role: v.role },
      });

      return created;
    });

    return Response.json({ stone }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message === "jewellery_not_found" || message === "stone_not_found") return Response.json({ error: message }, { status: 404 });
    console.error("Mount stone failed:", error);
    return Response.json({ error: "mount_stone_failed" }, { status: 500 });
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
    await getTransactionalDb().transaction(async (tx) => {
      const [removed] = await tx
        .delete(jewelleryStones)
        .where(and(eq(jewelleryStones.id, stoneId), eq(jewelleryStones.jewelleryItemId, id), eq(jewelleryStones.userId, owner.id)))
        .returning();
      if (!removed) throw new Error("mounted_stone_not_found");

      await tx.insert(auditEvents).values({
        userId: owner.id,
        entityType: "inventory_item",
        entityId: id,
        action: "stone_unmounted",
        details: { stoneName: removed.stoneName },
      });
    });

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    if (message === "mounted_stone_not_found") return Response.json({ error: message }, { status: 404 });
    console.error("Unmount stone failed:", error);
    return Response.json({ error: "unmount_stone_failed" }, { status: 500 });
  }
}
