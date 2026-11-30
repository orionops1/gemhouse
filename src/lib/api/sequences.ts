import { sql } from "drizzle-orm";
import { documentSequences } from "@/lib/db/schema";
import { businessDate } from "@/lib/dates";
import type { getTransactionalDb } from "@/lib/db/transaction";

type Tx = Parameters<Parameters<ReturnType<typeof getTransactionalDb>["transaction"]>[0]>[0];

/**
 * Atomically increments and formats a sequential document number for the owner.
 * Format: PREFIX-YYYY-0001 (e.g., INV-2026-0001).
 */
export async function nextDocumentNumber(tx: Tx, userId: string, prefix: string): Promise<string> {
  const year = businessDate().slice(0, 4);
  const scopedPrefix = `${prefix.toUpperCase()}-${year}`;
  const [row] = await tx
    .insert(documentSequences)
    .values({ userId, prefix: scopedPrefix, lastValue: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [documentSequences.userId, documentSequences.prefix],
      set: {
        lastValue: sql`${documentSequences.lastValue} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning({ lastValue: documentSequences.lastValue });

  const seq = String(row?.lastValue ?? 1).padStart(4, "0");
  return `${scopedPrefix}-${seq}`;
}

export function isAutoNumber(value: string | undefined | null): boolean {
  const trimmed = value?.trim().toUpperCase();
  return !trimmed || trimmed === "AUTO";
}
