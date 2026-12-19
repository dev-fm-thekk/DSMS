import {
  SIGNATURE_MAX_BYTES,
  wallClock,
  type AgreementView,
  type CreateAgreementInput,
  type ENUMS,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import { withTenant } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { env } from '@/config/env';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { getContext, currentTenant } from '@/core/context/request-context';
import { lookupTenantBySlug } from '@/core/tenancy/tenant-directory';
import { newOpaqueToken, sha256 } from '@/core/security/tokens';
import { logger } from '@/core/logger';
import { getSmsSender } from '@/integrations/sms';
import { renderAgreementPdf } from '@/integrations/pdf/agreement';
import { consumePhoneOtp, requestPhoneOtp } from '@/modules/auth';
import { getCourseSnapshot } from '@/modules/courses';
import { addSystemDocument } from '@/modules/documents';
import { createDownloadLink, storeUpload } from '@/modules/files';
import { getLearnerForEnrollment, type LearnerForEnrollment } from '@/modules/learners';
import { getSetting } from '@/modules/settings';
import { getSchoolIdentity, getTenantTimezone } from '@/modules/tenants';
import { AGREEMENT_TEMPLATE_VERSION, buildAgreement, contentHash } from './agreement-template';
import * as enrollments from './enrollments.service';
import * as repo from './enrollments.repository';

type Relation = (typeof ENUMS.signer_relation)[number];

/** How long a signing link works. A new link replaces the old one. */
export const SIGNING_LINK_DAYS = 7;
const OPEN_STATUSES = ['draft', 'active', 'on_hold'];

const COMPONENT_LABELS: Record<string, string> = {
  practical_lesson: 'Practical driving lessons',
  theory_class: 'Theory classes',
  road_signs_class: 'Road-signs classes',
  simulator_session: 'Simulator sessions',
  home_pickup: 'Pick-up and drop at home',
  licence_assistance: 'Licence application help',
  rto_test_booking: 'RTO test booking',
  test_day_vehicle: 'Vehicle on test day',
};

const LINK_INVALID = () =>
  new AppError('NOT_FOUND', {
    message: 'This link is not valid any more. Ask the school to send a new one.',
  });

const phoneHint = (phone: string) => `${'•'.repeat(6)}${phone.replace(/\D/g, '').slice(-3)}`;

interface Signer {
  relation: Relation;
  guardianId: string | null;
  name: string;
  phone: string;
  userId: string | null;
}

function resolveSigner(
  learner: LearnerForEnrollment,
  relation: Relation,
  guardianId: string | null,
): Signer {
  if (relation === 'self') {
    return {
      relation,
      guardianId: null,
      name: learner.fullName,
      phone: learner.phone,
      userId: learner.userId,
    };
  }
  const g = learner.guardians.find((x) => x.guardianId === guardianId);
  if (!g) throw businessRule('That person is not linked to this learner as a parent or guardian.');
  return { relation, guardianId: g.guardianId, name: g.fullName, phone: g.phone, userId: g.userId };
}

const DUE_TEXT: Record<string, string> = {
  on_enrollment: 'on enrollment',
  before_ll_test: "before the learner's licence test",
  before_dl_test: 'before the driving test',
};

interface Built {
  hash: string;
  title: string;
  sections: AgreementView['sections'];
  signer: Signer;
  learner: LearnerForEnrollment;
  school: Awaited<ReturnType<typeof getSchoolIdentity>>;
}

/** The agreement's wording and fingerprint from the enrollment's CURRENT numbers. */
async function buildContent(
  tx: Tx,
  tenantId: string,
  e: repo.EnrollmentRow,
  relation: Relation,
  guardianId: string | null,
): Promise<Built> {
  const learner = await getLearnerForEnrollment(tx, tenantId, e.learnerId);
  if (!learner) throw notFound('Learner not found.');
  const signer = resolveSigner(learner, relation, guardianId);
  const school = await getSchoolIdentity(tx, tenantId);
  const names = await repo.namesFor(tx, tenantId, e);
  const course = await getCourseSnapshot(tx, tenantId, e.courseId);
  const entitlements = await repo.entitlementsFor(tx, tenantId, e.id);
  const installments = await repo.installmentsFor(tx, tenantId, e.id);
  const gstRateBps = await getSetting(tx, tenantId, 'billing.gst_rate_bps');
  const pricesIncludeGst = await getSetting(tx, tenantId, 'billing.prices_include_gst');

  const content = buildAgreement({
    school,
    learner: { code: learner.code, fullName: learner.fullName, phone: learner.phone },
    signer: { relation, name: signer.name },
    enrollment: {
      code: e.code ?? '',
      courseName: names.course?.name ?? 'Course',
      pricingModel: names.course?.pricingModel ?? 'package',
      listPricePaise: e.listPricePaise,
      discountPaise: e.discountPaise,
      netPricePaise: e.listPricePaise - e.discountPaise,
      extraLessonPricePaise: e.extraLessonPricePaise,
      startsOn: e.startsOn,
      validityDays: course?.validityDays ?? null,
    },
    gst: { rateBps: gstRateBps, pricesIncludeGst },
    components: entitlements.map((c) => ({
      label: COMPONENT_LABELS[c.componentType] ?? c.componentType,
      quantity: c.quantityTotal,
      durationMinutes: c.durationMinutes,
    })),
    installments: installments.map((i) => ({
      label: i.label,
      amountPaise: i.amountPaise,
      dueText: i.dueTrigger === 'fixed_date' ? (i.dueDate ?? '') : (DUE_TEXT[i.dueTrigger] ?? ''),
    })),
  });
  const hash = contentHash(content, {
    learnerName: learner.fullName,
    signerName: signer.name,
    signerRelation: relation,
  });
  return { hash, ...content, signer, learner, school };
}

function viewOf(a: repo.AgreementRow, built: Built, expiresAt: Date | null): AgreementView {
  const signed = a.status === 'signed';
  return {
    status: a.status,
    templateVersion: a.templateVersion,
    contentHash: built.hash,
    title: built.title,
    school: { name: built.school.displayName, brandColour: built.school.brandColour },
    learnerName: built.learner.fullName,
    signer: {
      relation: built.signer.relation,
      name: built.signer.name,
      phoneHint: phoneHint(built.signer.phone),
    },
    sections: signed ? [] : built.sections, // once signed, the signed PDF is the record
    signedAt: a.signedAt ? a.signedAt.toISOString() : null,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}

function assertSignable(e: repo.EnrollmentRow): void {
  if (!OPEN_STATUSES.includes(e.status)) {
    throw businessRule(`A ${e.status} enrollment has no agreement to sign.`);
  }
}

// ── staff: create / re-send the agreement ───────────────────────────────────
export async function create(
  tx: Tx,
  actor: Actor,
  enrollmentId: string,
  input: CreateAgreementInput,
) {
  const t = actor.tenantId;
  const e = await enrollments.load(tx, actor, enrollmentId);
  assertSignable(e);
  const existing = await repo.agreementFor(tx, t, enrollmentId);
  if (existing?.status === 'signed') {
    throw new AppError('CONFLICT', { message: 'This agreement is already signed.' });
  }

  const learner = await getLearnerForEnrollment(tx, t, e.learnerId);
  if (!learner) throw notFound('Learner not found.');
  const guardianId = input.signer.relation === 'guardian' ? input.signer.guardianId : null;
  const signer = resolveSigner(learner, input.signer.relation, guardianId);
  if (signer.relation === 'self' && learner.dateOfBirth) {
    const born = new Date(`${learner.dateOfBirth}T00:00:00Z`);
    const eighteen = new Date(
      Date.UTC(born.getUTCFullYear() + 18, born.getUTCMonth(), born.getUTCDate()),
    );
    if (eighteen.getTime() > Date.now()) {
      throw businessRule(
        'A learner under 18 cannot sign for themselves. Choose a parent or guardian as the signer.',
      );
    }
  }

  const built = await buildContent(tx, t, e, input.signer.relation, guardianId);
  const fields = {
    templateVersion: AGREEMENT_TEMPLATE_VERSION,
    contentSha256: built.hash,
    status: 'pending' as const,
    signerRelation: input.signer.relation,
    guardianId,
    signerName: null,
    signatureFileId: null,
    signedPdfFileId: null,
    signedAt: null,
    otpVerified: false,
    updatedBy: actor.userId,
  };
  const row = existing
    ? (await repo.updateAgreement(tx, t, existing.id, fields))!
    : await repo.insertAgreement(tx, {
        tenantId: t,
        enrollmentId,
        ...fields,
        createdBy: actor.userId,
      });

  await repo.revokeTokensFor(tx, t, row.id); // only the newest link works
  const token = newOpaqueToken();
  const expiresAt = new Date(Date.now() + SIGNING_LINK_DAYS * 86_400_000);
  await repo.insertToken(tx, {
    tenantId: t,
    purpose: 'agreement_signing',
    tokenHash: sha256(token),
    subjectId: row.id,
    payload: { signerRelation: input.signer.relation },
    expiresAt,
    createdBy: actor.userId,
  });

  const tenant = currentTenant();
  const signUrl = `${env().PUBLIC_APP_URL}/t/${tenant.slug}/sign/${token}`;
  let smsSent = false;
  if (input.sendSms) {
    try {
      await getSmsSender().send(
        signer.phone,
        `${built.school.displayName}: please read and sign your enrollment form for ${built.learner.fullName}: ${signUrl} (valid ${SIGNING_LINK_DAYS} days)`,
      );
      smsSent = true;
    } catch (err) {
      logger().error({ err }, 'sending the signing link failed'); // the office can still share the link by hand
    }
  }
  await audit(tx, {
    action: existing ? 'update' : 'create',
    entityType: 'enrollment_agreement',
    entityId: row.id,
    changes: { enrollmentId, signerRelation: input.signer.relation, smsSent },
  });
  return {
    agreement: viewOf(row, built, expiresAt),
    signUrl,
    expiresAt: expiresAt.toISOString(),
    smsSent,
  };
}

// ── staff and signed-in signers: read it ────────────────────────────────────
async function agreementOf(
  tx: Tx,
  tenantId: string,
  e: repo.EnrollmentRow,
): Promise<repo.AgreementRow> {
  const a = await repo.agreementFor(tx, tenantId, e.id);
  if (!a) throw notFound('No agreement has been created for this enrollment yet.');
  return a;
}

export async function view(tx: Tx, actor: Actor, enrollmentId: string): Promise<AgreementView> {
  const e = await enrollments.load(tx, actor, enrollmentId);
  const a = await agreementOf(tx, actor.tenantId, e);
  const built = await buildContent(tx, actor.tenantId, e, a.signerRelation ?? 'self', a.guardianId);
  return viewOf(a, built, null);
}

export async function signedPdfLink(tx: Tx, actor: Actor, enrollmentId: string) {
  const e = await enrollments.load(tx, actor, enrollmentId);
  const a = await agreementOf(tx, actor.tenantId, e);
  if (a.status !== 'signed' || !a.signedPdfFileId)
    throw notFound('This agreement has not been signed yet.');
  await audit(tx, { action: 'view_sensitive', entityType: 'enrollment_agreement', entityId: a.id });
  return createDownloadLink(tx, actor, a.signedPdfFileId);
}

// ── signing (one function behind all three ways) ────────────────────────────
interface SignBody {
  signerName: string;
  signatureImage: string;
  contentHash: string;
}
interface SignContext {
  tenantId: string;
  userId: string | null;
  method: 'link' | 'app' | 'desk';
  otpVerified: boolean;
}

function decodeSignature(dataUrl: string): Buffer {
  const m = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  const bytes = m ? Buffer.from(m[1]!, 'base64') : Buffer.alloc(0);
  if (bytes.length === 0)
    throw new AppError('VALIDATION_ERROR', { message: 'The signature is empty.' });
  if (bytes.length > SIGNATURE_MAX_BYTES)
    throw new AppError('PAYLOAD_TOO_LARGE', { message: 'The signature image is too large.' });
  return bytes;
}

const METHOD_TEXT = {
  link: "Signed from a link sent to the signer's phone, verified with a one-time code.",
  app: "Signed inside the signer's own signed-in app.",
  desk: 'Signed in person at the school, in front of a member of staff.',
} as const;

async function performSign(
  tx: Tx,
  ctx: SignContext,
  e: repo.EnrollmentRow,
  a: repo.AgreementRow,
  body: SignBody,
) {
  assertSignable(e);
  if (a.status !== 'pending') {
    throw new AppError('CONFLICT', {
      message:
        a.status === 'signed'
          ? 'This agreement is already signed.'
          : 'This agreement is no longer open for signing.',
    });
  }
  const built = await buildContent(tx, ctx.tenantId, e, a.signerRelation ?? 'self', a.guardianId);
  if (built.hash !== body.contentHash) {
    // the terms moved while the signer was reading: they must see the new text first
    throw new AppError('CONFLICT', {
      message: 'The agreement changed while you were reading it. Open it again to see the latest.',
    });
  }
  const signature = decodeSignature(body.signatureImage);
  const who = { tenantId: ctx.tenantId, userId: ctx.userId };
  const signatureFile = await storeUpload(tx, who, {
    bytes: signature,
    declaredType: 'image/png',
    fileName: 'signature.png',
    folder: `agreements/${e.id}`,
  });

  const signedAt = new Date();
  const tz = await getTenantTimezone(tx, ctx.tenantId);
  const pdf = await renderAgreementPdf({
    schoolName: built.school.legalName,
    schoolAddress: [built.school.address, built.school.city, built.school.pincode]
      .filter(Boolean)
      .join(', '),
    title: built.title,
    sections: built.sections,
    signature: {
      image: signature,
      signerName: body.signerName,
      relation: built.signer.relation,
      learnerName: built.learner.fullName,
      signedAtText: `${signedAt.toISOString().slice(0, 10)} ${wallClock(signedAt, tz)} (${tz})`,
      method: METHOD_TEXT[ctx.method],
    },
    contentHash: built.hash,
  });
  const pdfFile = await storeUpload(tx, who, {
    bytes: pdf,
    declaredType: 'application/pdf',
    fileName: `enrollment-form-${e.code ?? e.id}.pdf`,
    folder: `agreements/${e.id}`,
  });

  const reqCtx = getContext();
  const updated = await repo.updateAgreement(
    tx,
    ctx.tenantId,
    a.id,
    {
      status: 'signed',
      templateVersion: AGREEMENT_TEMPLATE_VERSION,
      contentSha256: built.hash,
      signerName: body.signerName,
      signatureFileId: signatureFile.id,
      signedPdfFileId: pdfFile.id,
      signedAt,
      signerIp: reqCtx?.ip ?? null,
      signerUserAgent: reqCtx?.userAgent ? reqCtx.userAgent.slice(0, 300) : null,
      otpVerified: ctx.otpVerified,
      updatedBy: ctx.userId,
    },
    'pending', // only if nobody signed in the meantime
  );
  if (!updated) throw new AppError('CONFLICT', { message: 'This agreement was just signed.' });

  await addSystemDocument(tx, who, {
    learnerId: e.learnerId,
    type: 'signed_enrollment_form',
    fileId: pdfFile.id,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'enrollment_agreement',
    entityId: a.id,
    tenantId: ctx.tenantId,
    changes: {
      status: ['pending', 'signed'],
      method: ctx.method,
      otpVerified: ctx.otpVerified,
      signerRelation: built.signer.relation,
    },
  });
  return { status: 'signed' as const, signedAt: signedAt.toISOString() };
}

/** In the learner's or guardian's own signed-in app. */
export async function signInApp(tx: Tx, actor: Actor, enrollmentId: string, body: SignBody) {
  const e = await enrollments.load(tx, actor, enrollmentId);
  const a = await agreementOf(tx, actor.tenantId, e);
  const learner = await getLearnerForEnrollment(tx, actor.tenantId, e.learnerId);
  if (!learner) throw notFound('Learner not found.');
  const signer = resolveSigner(learner, a.signerRelation ?? 'self', a.guardianId);
  // only the person the school asked can sign: a sibling or the other parent cannot
  if (!signer.userId || signer.userId !== actor.userId) {
    throw new AppError('FORBIDDEN', {
      message: 'This form is waiting for a signature from someone else.',
    });
  }
  return performSign(
    tx,
    { tenantId: actor.tenantId, userId: actor.userId, method: 'app', otpVerified: true },
    e,
    a,
    body,
  );
}

/** At the desk, with the person present. Recorded as NOT phone-verified. */
export async function signInPerson(tx: Tx, actor: Actor, enrollmentId: string, body: SignBody) {
  const e = await enrollments.load(tx, actor, enrollmentId);
  const a = await agreementOf(tx, actor.tenantId, e);
  return performSign(
    tx,
    { tenantId: actor.tenantId, userId: actor.userId, method: 'desk', otpVerified: false },
    e,
    a,
    body,
  );
}

// ── public: the signing link (no sign-in) ───────────────────────────────────
async function openSchool(slug: string) {
  const tenant = await lookupTenantBySlug(slug);
  if (!tenant) throw LINK_INVALID();
  if (tenant.status === 'suspended' || tenant.status === 'cancelled')
    throw new AppError('TENANT_SUSPENDED');
  return tenant;
}

async function resolveLink(tx: Tx, tenantId: string, token: string) {
  const tok = await repo.findToken(tx, tenantId, sha256(token));
  if (!tok || tok.revokedAt || tok.expiresAt.getTime() < Date.now()) throw LINK_INVALID();
  const a = await repo.agreementById(tx, tenantId, tok.subjectId);
  const e = a ? await repo.findAny(tx, tenantId, a.enrollmentId) : undefined;
  if (!a || !e || a.status === 'voided' || e.status === 'cancelled') throw LINK_INVALID();
  return { tok, a, e };
}

export async function publicView(slug: string, token: string): Promise<AgreementView> {
  const tenant = await openSchool(slug);
  return withTenant(tenant.id, async (tx) => {
    const { tok, a, e } = await resolveLink(tx, tenant.id, token);
    await repo.touchToken(tx, tenant.id, tok.id);
    const built = await buildContent(tx, tenant.id, e, a.signerRelation ?? 'self', a.guardianId);
    return viewOf(a, built, tok.expiresAt);
  });
}

export async function publicSendCode(
  slug: string,
  token: string,
  client: { ip?: string; userAgent?: string },
) {
  const tenant = await openSchool(slug);
  const target = await withTenant(tenant.id, async (tx) => {
    const { a, e } = await resolveLink(tx, tenant.id, token);
    assertSignable(e);
    if (a.status !== 'pending')
      throw new AppError('CONFLICT', { message: 'This agreement is already signed.' });
    const built = await buildContent(tx, tenant.id, e, a.signerRelation ?? 'self', a.guardianId);
    return { phone: built.signer.phone, school: built.school.displayName };
  });
  await requestPhoneOtp(
    target.phone,
    'verify_phone',
    (code, minutes) =>
      `${code} is your code to sign your ${target.school} enrollment form. It expires in ${minutes} minutes.`,
    client,
  );
  return { message: "We sent a code to the signer's phone.", phoneHint: phoneHint(target.phone) };
}

export async function publicSign(slug: string, token: string, body: SignBody & { code: string }) {
  const tenant = await openSchool(slug);
  const phone = await withTenant(tenant.id, async (tx) => {
    const { a, e } = await resolveLink(tx, tenant.id, token);
    assertSignable(e);
    if (a.status !== 'pending')
      throw new AppError('CONFLICT', { message: 'This agreement is already signed.' });
    return (await buildContent(tx, tenant.id, e, a.signerRelation ?? 'self', a.guardianId)).signer
      .phone;
  });
  // The phone check runs on its own connection first, so a wrong code is counted even though nothing is written.
  await consumePhoneOtp(phone, 'verify_phone', body.code);
  return withTenant(tenant.id, async (tx) => {
    const { a, e } = await resolveLink(tx, tenant.id, token);
    return performSign(
      tx,
      { tenantId: tenant.id, userId: null, method: 'link', otpVerified: true },
      e,
      a,
      body,
    );
  });
}
