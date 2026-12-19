import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { files } from '@/db/tables';

export type FileRow = typeof files.$inferSelect;

export async function insert(tx: Tx, row: typeof files.$inferInsert) {
  const [created] = await tx.insert(files).values(row).returning();
  return created!;
}

export async function find(tx: Tx, tenantId: string, id: string) {
  const [row] = await tx
    .select()
    .from(files)
    .where(and(eq(files.tenantId, tenantId), eq(files.id, id), isNull(files.deletedAt)))
    .limit(1);
  return row;
}

export const markDeleted = (tx: Tx, tenantId: string, id: string) =>
  tx
    .update(files)
    .set({ deletedAt: new Date() })
    .where(and(eq(files.tenantId, tenantId), eq(files.id, id)));
