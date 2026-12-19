import { z } from 'zod';
import { ENUMS } from '../enums';
import { dateSchema } from './common';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** The only file types we accept (checked by content, not just by the name or declared type). */
export const ALLOWED_UPLOAD_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;
export type UploadMimeType = (typeof ALLOWED_UPLOAD_TYPES)[number];
export const MAX_DOCUMENTS_PER_LEARNER = 30;

type DocumentType = (typeof ENUMS.document_type)[number];

/** Document types a person can upload. `signed_enrollment_form` is produced by the system when a form is signed. */
export const UPLOADABLE_DOCUMENT_TYPES = ENUMS.document_type.filter(
  (t) => t !== 'signed_enrollment_form',
) as unknown as [
  Exclude<DocumentType, 'signed_enrollment_form'>,
  ...Exclude<DocumentType, 'signed_enrollment_form'>[],
];

export const documentStatusSchema = z.enum(ENUMS.document_status);
export type DocumentStatus = (typeof ENUMS.document_status)[number];

/** What a learner must hand over once: the enrollment wizard and the licence journey both read this. */
export const DOCUMENT_REQUIREMENTS = [
  {
    key: 'identity_proof',
    label: 'Identity proof',
    required: true,
    accepts: ['aadhaar_card', 'pan_card', 'passport', 'voter_id', 'existing_driving_licence'],
  },
  {
    key: 'address_proof',
    label: 'Address proof',
    required: true,
    accepts: ['address_proof', 'aadhaar_card', 'passport', 'voter_id'],
  },
  {
    key: 'passport_photo',
    label: 'Passport-size photo',
    required: true,
    accepts: ['passport_photo'],
  },
  { key: 'signature', label: 'Signature', required: false, accepts: ['signature'] },
] as const satisfies readonly {
  key: string;
  label: string;
  required: boolean;
  accepts: readonly DocumentType[];
}[];

export type RequirementKey = (typeof DOCUMENT_REQUIREMENTS)[number]['key'];
export type RequirementState = 'verified' | 'pending_review' | 'rejected' | 'expired' | 'missing';

export const requirementSchema = z.object({
  key: z.enum(['identity_proof', 'address_proof', 'passport_photo', 'signature']),
  label: z.string(),
  required: z.boolean(),
  accepts: z.array(z.enum(ENUMS.document_type)),
  state: z.enum(['verified', 'pending_review', 'rejected', 'expired', 'missing']),
  documentId: z.uuid().nullable(),
  rejectionReason: z.string().nullable(),
});
export type Requirement = z.infer<typeof requirementSchema>;

const STATE_RANK: Record<RequirementState, number> = {
  verified: 4,
  pending_review: 3,
  expired: 2,
  rejected: 1,
  missing: 0,
};

/** True when a stored document has passed its expiry date (in the school's business-date terms). */
export const isExpiredOn = (expiresOn: string | null, today: string): boolean =>
  !!expiresOn && expiresOn < today;

/** Pure: given a learner's documents and today's date, which requirements are met? */
export function evaluateRequirements(
  docs: {
    id: string;
    type: DocumentType;
    status: DocumentStatus;
    expiresOn: string | null;
    rejectionReason: string | null;
  }[],
  today: string,
): Requirement[] {
  return DOCUMENT_REQUIREMENTS.map((req) => {
    let best: { state: RequirementState; docId: string | null; reason: string | null } = {
      state: 'missing',
      docId: null,
      reason: null,
    };
    for (const d of docs) {
      if (!(req.accepts as readonly string[]).includes(d.type)) continue;
      const expired = isExpiredOn(d.expiresOn, today) || d.status === 'expired';
      const state: RequirementState =
        d.status === 'rejected'
          ? 'rejected'
          : expired
            ? 'expired'
            : d.status === 'verified'
              ? 'verified'
              : 'pending_review';
      if (STATE_RANK[state] > STATE_RANK[best.state])
        best = { state, docId: d.id, reason: d.rejectionReason };
    }
    return {
      key: req.key,
      label: req.label,
      required: req.required,
      accepts: [...req.accepts],
      state: best.state,
      documentId: best.docId,
      rejectionReason: best.state === 'rejected' ? best.reason : null,
    };
  });
}

/** All required items verified: ready for the licence paperwork. */
export const documentsComplete = (reqs: Requirement[]): boolean =>
  reqs.filter((r) => r.required).every((r) => r.state === 'verified');

// ── upload (raw bytes in the body; details in the query string) ─────────────
export const uploadDocumentQuerySchema = z
  .object({
    type: z.enum(UPLOADABLE_DOCUMENT_TYPES),
    issuedOn: dateSchema.optional(),
    expiresOn: dateSchema.optional(),
    /** Last 4 letters/digits only. A full ID number is never sent, stored or logged. */
    numberLast4: z
      .string()
      .regex(/^[A-Za-z0-9]{4}$/, 'Send only the last 4 characters of the number.')
      .optional(),
    /** shown to staff; the stored name is made safe */
    filename: z.string().trim().max(160).optional(),
  })
  .refine((q) => !q.issuedOn || !q.expiresOn || q.expiresOn > q.issuedOn, {
    message: 'The expiry date must be after the issue date.',
    path: ['expiresOn'],
  });
export type UploadDocumentQuery = z.infer<typeof uploadDocumentQuerySchema>;

export const rejectDocumentSchema = z.object({ reason: z.string().trim().min(3).max(300) });

export const reviewQueueQuerySchema = z.object({
  status: documentStatusSchema.default('pending_review'),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// ── responses ───────────────────────────────────────────────────────────────
const person = z.object({ id: z.uuid(), fullName: z.string() });

export const documentSchema = z.object({
  id: z.uuid(),
  learnerId: z.uuid(),
  type: z.enum(ENUMS.document_type),
  /** as stored */
  status: documentStatusSchema,
  /** what staff should act on: a verified or pending document past its expiry date reads "expired" */
  effectiveStatus: documentStatusSchema,
  fileName: z.string(),
  mimeType: z.enum(ALLOWED_UPLOAD_TYPES),
  sizeBytes: z.number().int(),
  numberMasked: z.string().nullable(),
  issuedOn: z.string().nullable(),
  expiresOn: z.string().nullable(),
  uploadedAt: z.iso.datetime({ offset: true }),
  uploadedBy: person.nullable(),
  /** who decided (verified OR rejected) and when */
  reviewedAt: z.iso.datetime({ offset: true }).nullable(),
  reviewedBy: person.nullable(),
  rejectionReason: z.string().nullable(),
});
export type LearnerDocument = z.infer<typeof documentSchema>;

export const documentListSchema = z.object({
  documents: z.array(documentSchema),
  requirements: z.array(requirementSchema),
  complete: z.boolean(),
});
export type DocumentList = z.infer<typeof documentListSchema>;

export const reviewItemSchema = documentSchema.extend({
  learner: z.object({ id: z.uuid(), code: z.string(), fullName: z.string() }),
});
export const reviewQueueSchema = z.object({
  data: z.array(reviewItemSchema),
  nextCursor: z.string().nullable(),
});

export const downloadLinkSchema = z.object({
  /** short-lived (a few minutes); fetch it straight away */
  url: z.string(),
  expiresAt: z.iso.datetime({ offset: true }),
  fileName: z.string(),
  contentType: z.enum(ALLOWED_UPLOAD_TYPES),
});
export type DownloadLink = z.infer<typeof downloadLinkSchema>;
