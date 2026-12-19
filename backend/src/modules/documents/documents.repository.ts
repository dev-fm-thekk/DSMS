import { and, desc, eq, getTableColumns } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Tx } from '@/db/client';
import { files, learnerDocuments, learners, users } from '@/db/tables';
import { createdAtText, cursorCondition, type Cursor } from '@/core/http/pagination';

export type DocumentRow = typeof learnerDocuments.$inferSelect;
export type DocumentInsert = typeof learnerDocuments.$inferInsert;

const uploader = alias(users, 'uploader');
const reviewer = alias(users, 'reviewer');

/** A document with its file details and the names of who uploaded and who reviewed it. */
const columns = {
  ...getTableColumns(learnerDocuments),
  fileName: files.originalName,
  mimeType: files.mimeType,
  sizeBytes: files.sizeBytes,
  uploaderName: uploader.fullName,
  reviewerName: reviewer.fullName,
};
export type DocumentWithFile = DocumentRow & {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploaderName: string | null;
  reviewerName: string | null;
};

function joined(tx: Tx) {
  return tx
    .select({ ...columns, ts: createdAtText(learnerDocuments.createdAt) })
    .from(learnerDocuments)
    .innerJoin(
      files,
      and(eq(files.id, learnerDocuments.fileId), eq(files.tenantId, learnerDocuments.tenantId)),
    )
    .leftJoin(uploader, eq(uploader.id, learnerDocuments.createdBy))
    .leftJoin(reviewer, eq(reviewer.id, learnerDocuments.verifiedBy));
}

export const listForLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  joined(tx)
    .where(and(eq(learnerDocuments.tenantId, tenantId), eq(learnerDocuments.learnerId, learnerId)))
    .orderBy(desc(learnerDocuments.createdAt), desc(learnerDocuments.id));

export async function findById(tx: Tx, tenantId: string, id: string) {
  const [row] = await joined(tx)
    .where(and(eq(learnerDocuments.tenantId, tenantId), eq(learnerDocuments.id, id)))
    .limit(1);
  return row;
}

export async function insert(tx: Tx, row: DocumentInsert) {
  const [created] = await tx
    .insert(learnerDocuments)
    .values(row)
    .returning({ id: learnerDocuments.id });
  return created!;
}

export const update = (tx: Tx, tenantId: string, id: string, patch: Partial<DocumentInsert>) =>
  tx
    .update(learnerDocuments)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(learnerDocuments.tenantId, tenantId), eq(learnerDocuments.id, id)));

export const remove = (tx: Tx, tenantId: string, id: string) =>
  tx
    .delete(learnerDocuments)
    .where(and(eq(learnerDocuments.tenantId, tenantId), eq(learnerDocuments.id, id)));

export async function countForLearner(
  tx: Tx,
  tenantId: string,
  learnerId: string,
): Promise<number> {
  const rows = await tx
    .select({ id: learnerDocuments.id })
    .from(learnerDocuments)
    .where(and(eq(learnerDocuments.tenantId, tenantId), eq(learnerDocuments.learnerId, learnerId)));
  return rows.length;
}

/** The office's review queue: documents waiting for a decision, oldest-first would starve new uploads, so newest first. */
export function reviewQueue(
  tx: Tx,
  tenantId: string,
  status: DocumentRow['status'],
  cursor: Cursor | undefined,
  limit: number,
) {
  return tx
    .select({
      ...columns,
      learnerCode: learners.code,
      learnerName: learners.fullName,
      ts: createdAtText(learnerDocuments.createdAt),
    })
    .from(learnerDocuments)
    .innerJoin(
      files,
      and(eq(files.id, learnerDocuments.fileId), eq(files.tenantId, learnerDocuments.tenantId)),
    )
    .innerJoin(
      learners,
      and(
        eq(learners.id, learnerDocuments.learnerId),
        eq(learners.tenantId, learnerDocuments.tenantId),
      ),
    )
    .leftJoin(uploader, eq(uploader.id, learnerDocuments.createdBy))
    .leftJoin(reviewer, eq(reviewer.id, learnerDocuments.verifiedBy))
    .where(
      and(
        eq(learnerDocuments.tenantId, tenantId),
        eq(learnerDocuments.status, status),
        cursorCondition(learnerDocuments.createdAt, learnerDocuments.id, cursor),
      ),
    )
    .orderBy(desc(learnerDocuments.createdAt), desc(learnerDocuments.id))
    .limit(limit + 1);
}

export async function hasDocumentOfType(
  tx: Tx,
  tenantId: string,
  learnerId: string,
  type: DocumentRow['documentType'],
): Promise<boolean> {
  const rows = await tx
    .select({ status: learnerDocuments.status })
    .from(learnerDocuments)
    .where(
      and(
        eq(learnerDocuments.tenantId, tenantId),
        eq(learnerDocuments.learnerId, learnerId),
        eq(learnerDocuments.documentType, type),
      ),
    );
  return rows.some((r) => r.status !== 'rejected');
}
