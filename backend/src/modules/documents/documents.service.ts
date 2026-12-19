import {
  MAX_DOCUMENTS_PER_LEARNER,
  businessDate,
  documentsComplete,
  evaluateRequirements,
  isExpiredOn,
  type DocumentList,
  type DocumentStatus,
  type DownloadLink,
  type LearnerDocument,
  type Requirement,
  type TimelineEvent,
  type UploadDocumentQuery,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, notFound } from '@/core/errors/app-error';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import { assertLearnerVisible, registerTimelineSource } from '@/modules/learners';
import { createDownloadLink, removeFile, storeUpload } from '@/modules/files';
import { getTenantTimezone } from '@/modules/tenants';
import * as repo from './documents.repository';

const today = async (tx: Tx, tenantId: string) =>
  businessDate(new Date(), await getTenantTimezone(tx, tenantId));
const person = (id: string | null, name: string | null) =>
  id ? { id, fullName: name ?? '' } : null;
const typeLabel = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ');

/** Only the last 4 characters are ever kept. Aadhaar is shown in its familiar form. */
export function maskNumber(type: string, last4: string | undefined): string | null {
  if (!last4) return null;
  const v = last4.toUpperCase();
  return type === 'aadhaar_card' ? `XXXX-XXXX-${v}` : `XXXXXX${v}`;
}

function toDocument(r: repo.DocumentWithFile, todayStr: string): LearnerDocument {
  const stored = r.status as DocumentStatus;
  const effective: DocumentStatus =
    stored === 'rejected'
      ? 'rejected'
      : stored === 'expired' || isExpiredOn(r.expiresOn, todayStr)
        ? 'expired'
        : stored;
  return {
    id: r.id,
    learnerId: r.learnerId,
    type: r.documentType,
    status: stored,
    effectiveStatus: effective,
    fileName: r.fileName,
    mimeType: r.mimeType as LearnerDocument['mimeType'],
    sizeBytes: r.sizeBytes,
    numberMasked: r.documentNumberMasked,
    issuedOn: r.issuedOn,
    expiresOn: r.expiresOn,
    uploadedAt: r.createdAt.toISOString(),
    uploadedBy: person(r.createdBy, r.uploaderName),
    reviewedAt: r.verifiedAt ? r.verifiedAt.toISOString() : null,
    reviewedBy: person(r.verifiedBy, r.reviewerName),
    rejectionReason: r.rejectionReason,
  };
}

/** The document, if its learner is visible to this person (staff: all; learner: own; guardian: linked). */
async function load(tx: Tx, actor: Actor, docId: string): Promise<repo.DocumentWithFile> {
  const doc = await repo.findById(tx, actor.tenantId, docId);
  if (!doc) throw notFound('Document not found.');
  await assertLearnerVisible(tx, actor, doc.learnerId);
  return doc;
}

// ── reading ─────────────────────────────────────────────────────────────────
export async function list(tx: Tx, actor: Actor, learnerId: string): Promise<DocumentList> {
  await assertLearnerVisible(tx, actor, learnerId);
  const todayStr = await today(tx, actor.tenantId);
  const rows = await repo.listForLearner(tx, actor.tenantId, learnerId);
  const requirements = evaluateRequirements(
    rows.map((r) => ({
      id: r.id,
      type: r.documentType,
      status: r.status,
      expiresOn: r.expiresOn,
      rejectionReason: r.rejectionReason,
    })),
    todayStr,
  );
  return {
    documents: rows.map((r) => toDocument(r, todayStr)),
    requirements,
    complete: documentsComplete(requirements),
  };
}

/** For other modules (enrollment wizard, licence journey): which documents are still missing for this learner? */
export async function getDocumentRequirements(
  tx: Tx,
  tenantId: string,
  learnerId: string,
): Promise<Requirement[]> {
  const todayStr = await today(tx, tenantId);
  const rows = await repo.listForLearner(tx, tenantId, learnerId);
  return evaluateRequirements(
    rows.map((r) => ({
      id: r.id,
      type: r.documentType,
      status: r.status,
      expiresOn: r.expiresOn,
      rejectionReason: r.rejectionReason,
    })),
    todayStr,
  );
}

export async function reviewQueue(
  tx: Tx,
  actor: Actor,
  q: { status: DocumentStatus; cursor?: string; limit: number },
) {
  const todayStr = await today(tx, actor.tenantId);
  const rows = await repo.reviewQueue(
    tx,
    actor.tenantId,
    q.status,
    decodeCursor(q.cursor),
    q.limit,
  );
  const page = pageOf(rows, q.limit);
  return {
    data: page.data.map((r) => ({
      ...toDocument(r, todayStr),
      learner: { id: r.learnerId, code: r.learnerCode ?? '', fullName: r.learnerName },
    })),
    nextCursor: page.nextCursor,
  };
}

// ── uploading ───────────────────────────────────────────────────────────────
export async function upload(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  q: UploadDocumentQuery,
  bytes: Buffer,
  declaredType: string | undefined,
): Promise<LearnerDocument> {
  await assertLearnerVisible(tx, actor, learnerId);
  const todayStr = await today(tx, actor.tenantId);
  if (q.expiresOn && q.expiresOn < todayStr) {
    throw new AppError('VALIDATION_ERROR', {
      details: {
        in: 'query',
        issues: [{ path: 'expiresOn', message: 'This document has already expired.' }],
      },
    });
  }
  if ((await repo.countForLearner(tx, actor.tenantId, learnerId)) >= MAX_DOCUMENTS_PER_LEARNER) {
    throw new AppError('BUSINESS_RULE', {
      message: `A learner can have up to ${MAX_DOCUMENTS_PER_LEARNER} documents. Remove ones that are no longer needed.`,
    });
  }

  const file = await storeUpload(tx, actor, {
    bytes,
    declaredType,
    fileName: q.filename,
    folder: `documents/${learnerId}`,
  });
  const created = await repo.insert(tx, {
    tenantId: actor.tenantId,
    learnerId,
    documentType: q.type,
    fileId: file.id,
    documentNumberMasked: maskNumber(q.type, q.numberLast4),
    issuedOn: q.issuedOn ?? null,
    expiresOn: q.expiresOn ?? null,
    status: 'pending_review', // whoever uploads it, a member of staff still checks the original
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'document',
    entityId: created.id,
    changes: { learnerId, type: q.type, fileId: file.id, sizeBytes: file.sizeBytes },
  });
  return toDocument((await repo.findById(tx, actor.tenantId, created.id))!, todayStr);
}

// ── review ──────────────────────────────────────────────────────────────────
export async function verify(tx: Tx, actor: Actor, docId: string): Promise<LearnerDocument> {
  const doc = await load(tx, actor, docId);
  const todayStr = await today(tx, actor.tenantId);
  if (doc.status === 'verified') return toDocument(doc, todayStr); // idempotent
  if (doc.status !== 'pending_review') {
    throw new AppError('BUSINESS_RULE', {
      message: 'Only a document waiting for review can be verified. Ask for a new upload.',
    });
  }
  if (isExpiredOn(doc.expiresOn, todayStr))
    throw new AppError('BUSINESS_RULE', {
      message: 'This document has expired and cannot be verified.',
    });
  await repo.update(tx, actor.tenantId, docId, {
    status: 'verified',
    verifiedBy: actor.userId,
    verifiedAt: new Date(),
    rejectionReason: null,
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'document',
    entityId: docId,
    changes: { learnerId: doc.learnerId, status: [doc.status, 'verified'] },
  });
  return toDocument((await repo.findById(tx, actor.tenantId, docId))!, todayStr);
}

export async function reject(
  tx: Tx,
  actor: Actor,
  docId: string,
  reason: string,
): Promise<LearnerDocument> {
  const doc = await load(tx, actor, docId);
  if (doc.status === 'rejected')
    throw new AppError('BUSINESS_RULE', { message: 'This document is already rejected.' });
  await repo.update(tx, actor.tenantId, docId, {
    status: 'rejected',
    rejectionReason: reason,
    verifiedBy: actor.userId,
    verifiedAt: new Date(),
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'document',
    entityId: docId,
    changes: { learnerId: doc.learnerId, status: [doc.status, 'rejected'], reason },
  });
  return toDocument(
    (await repo.findById(tx, actor.tenantId, docId))!,
    await today(tx, actor.tenantId),
  );
}

// ── download and delete ─────────────────────────────────────────────────────
/** Identity documents are sensitive: every download is recorded (who, which, when). */
export async function downloadLink(tx: Tx, actor: Actor, docId: string): Promise<DownloadLink> {
  const doc = await load(tx, actor, docId);
  const link = await createDownloadLink(tx, actor, doc.fileId);
  await audit(tx, {
    action: 'view_sensitive',
    entityType: 'document',
    entityId: docId,
    changes: { learnerId: doc.learnerId, type: doc.documentType },
  });
  return link;
}

export async function remove(tx: Tx, actor: Actor, docId: string): Promise<void> {
  const doc = await load(tx, actor, docId);
  if (actor.scope !== 'any' && doc.createdBy !== actor.userId) {
    throw new AppError('FORBIDDEN', {
      message: 'You can only remove documents you uploaded yourself.',
    });
  }
  if (doc.status === 'verified') {
    throw new AppError('CONFLICT', {
      message:
        'A verified document is part of the licence record and cannot be deleted. Reject it first if it was a mistake.',
    });
  }
  await repo.remove(tx, actor.tenantId, docId);
  await removeFile(tx, actor, doc.fileId);
  await audit(tx, {
    action: 'delete',
    entityType: 'document',
    entityId: docId,
    changes: { learnerId: doc.learnerId, type: doc.documentType, status: doc.status },
  });
}

// ── learner timeline ────────────────────────────────────────────────────────
export function registerDocumentsTimeline(): void {
  registerTimelineSource(async (tx, actor, learner): Promise<TimelineEvent[]> => {
    const rows = await repo.listForLearner(tx, actor.tenantId, learner.id);
    const events: TimelineEvent[] = [];
    for (const r of rows) {
      events.push({
        at: r.createdAt.toISOString(),
        type: 'document_uploaded',
        title: `${typeLabel(r.documentType)} uploaded`,
        detail: r.fileName,
        actor: person(r.createdBy, r.uploaderName),
      });
      if (r.verifiedAt && (r.status === 'verified' || r.status === 'rejected')) {
        events.push({
          at: r.verifiedAt.toISOString(),
          type: `document_${r.status}`,
          title: `${typeLabel(r.documentType)} ${r.status === 'verified' ? 'verified' : 'rejected'}`,
          detail: r.status === 'rejected' ? r.rejectionReason : null,
          actor: person(r.verifiedBy, r.reviewerName),
        });
      }
    }
    return events;
  });
}

/** For other modules: is there a (not rejected) document of this type on file? */
export const hasDocumentOfType = (
  tx: Tx,
  tenantId: string,
  learnerId: string,
  type: Parameters<typeof repo.hasDocumentOfType>[3],
) => repo.hasDocumentOfType(tx, tenantId, learnerId, type);

/**
 * A document the SYSTEM produces (the signed enrollment form). Already verified: nobody has to check the original.
 */
export async function addSystemDocument(
  tx: Tx,
  who: { tenantId: string; userId?: string | null },
  v: { learnerId: string; type: 'signed_enrollment_form'; fileId: string },
): Promise<string> {
  const created = await repo.insert(tx, {
    tenantId: who.tenantId,
    learnerId: v.learnerId,
    documentType: v.type,
    fileId: v.fileId,
    status: 'verified',
    verifiedAt: new Date(),
    createdBy: who.userId ?? null,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'document',
    entityId: created.id,
    tenantId: who.tenantId,
    changes: { learnerId: v.learnerId, type: v.type, system: true },
  });
  return created.id;
}
