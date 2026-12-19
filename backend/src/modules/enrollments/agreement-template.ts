import { createHash } from 'node:crypto';
import { addExclusive, splitInclusive, type AgreementView } from '@dsms/shared';
import { inr } from '@/integrations/pdf/format';

/**
 * The enrollment agreement as plain structured text. The text is generated from the enrollment's own numbers, so what the
 * person signs is exactly what is stored. `contentHash` is a SHA-256 of the canonical text: it proves, later, which wording
 * was signed. Change this wording => bump AGREEMENT_TEMPLATE_VERSION (old signed agreements keep their own version).
 *
 * NOTE: this is a sensible default, not legal advice. A school should have its own terms reviewed before going live.
 */
export const AGREEMENT_TEMPLATE_VERSION = '1.0';

export interface AgreementInput {
  school: {
    legalName: string;
    displayName: string;
    address: string;
    city: string | null;
    pincode: string | null;
    gstin: string | null;
    phone: string | null;
  };
  learner: { code: string; fullName: string; phone: string };
  signer: { relation: 'self' | 'guardian'; name: string };
  enrollment: {
    code: string;
    courseName: string;
    pricingModel: 'package' | 'per_session';
    listPricePaise: number;
    discountPaise: number;
    netPricePaise: number;
    extraLessonPricePaise: number | null;
    startsOn: string | null;
    validityDays: number | null;
  };
  gst: { rateBps: number; pricesIncludeGst: boolean };
  components: { label: string; quantity: number | null; durationMinutes: number | null }[];
  installments: { label: string; amountPaise: number; dueText: string }[];
}

export { inr };

export function buildAgreement(a: AgreementInput): Pick<AgreementView, 'title' | 'sections'> {
  const e = a.enrollment;
  const where = [a.school.address, a.school.city, a.school.pincode].filter(Boolean).join(', ');
  const g =
    e.netPricePaise > 0
      ? a.gst.pricesIncludeGst
        ? splitInclusive(e.netPricePaise, a.gst.rateBps, true)
        : addExclusive(e.netPricePaise, a.gst.rateBps, true)
      : null;

  const rate = `${(a.gst.rateBps / 100).toFixed(2).replace(/\.00$/, '')}%`;
  const sections: { heading: string; body: string }[] = [];

  sections.push({
    heading: 'Parties',
    body:
      `This agreement is between ${a.school.legalName} (trading as ${a.school.displayName}), ${where}` +
      `${a.school.gstin ? `, GSTIN ${a.school.gstin}` : ''} ("the School"), and ${a.learner.fullName} ` +
      `(learner code ${a.learner.code}, phone ${a.learner.phone}) ("the Learner")` +
      (a.signer.relation === 'guardian'
        ? `, signed on the Learner's behalf by ${a.signer.name}, the Learner's parent or guardian.`
        : '.'),
  });

  const included = a.components
    .map(
      (c) =>
        `${c.label}${c.quantity != null ? `: ${c.quantity}` : ''}${c.durationMinutes ? ` of ${c.durationMinutes} minutes each` : ''}`,
    )
    .join('; ');
  sections.push({
    heading: `Course: ${e.courseName}`,
    body:
      e.pricingModel === 'package'
        ? `Enrollment ${e.code}. The course includes: ${included || 'as agreed with the School'}. ` +
          `Lessons beyond what is included are charged at ${e.extraLessonPricePaise != null ? inr(e.extraLessonPricePaise) : "the School's current rate"} each.`
        : `Enrollment ${e.code}. This is a pay-as-you-go course: each lesson is charged at ${e.extraLessonPricePaise != null ? inr(e.extraLessonPricePaise) : "the School's current rate"} when it is booked or taken.`,
  });

  if (e.pricingModel === 'package') {
    sections.push({
      heading: 'Fees',
      body:
        `Course fee ${inr(e.listPricePaise)}` +
        (e.discountPaise > 0 ? `, less discount ${inr(e.discountPaise)}` : '') +
        `, payable ${inr(e.netPricePaise)}.` +
        (g
          ? a.gst.pricesIncludeGst
            ? ` This amount includes GST at ${rate} (taxable value ${inr(g.taxableValue)}, CGST ${inr(g.cgst)}, SGST ${inr(g.sgst)}).`
            : ` GST is added at ${rate}: total ${inr(g.total)}.`
          : ''),
    });
    if (a.installments.length > 0) {
      sections.push({
        heading: 'Payment schedule',
        body: a.installments
          .map((i, n) => `${n + 1}. ${i.label}: ${inr(i.amountPaise)}, due ${i.dueText}.`)
          .join('\n'),
      });
    }
  }

  sections.push({
    heading: 'Validity',
    body:
      (e.startsOn
        ? `The course starts on ${e.startsOn}. `
        : 'The course starts on the date the School activates the enrollment. ') +
      (e.validityDays
        ? `Lessons must be completed within ${e.validityDays} days of the start date. Unused lessons after that lapse.`
        : 'Lessons stay valid as long as the enrollment stays active.'),
  });

  sections.push({
    heading: 'Attendance and cancellations',
    body:
      "The Learner will attend lessons at the booked time. A lesson cancelled or missed without enough notice, as set out in the School's " +
      'cancellation policy, may count as taken. The School may reschedule a lesson for reasons such as instructor leave, vehicle breakdown or weather, and will not count it against the Learner.',
  });

  sections.push({
    heading: "Learner's declarations",
    body:
      'The Learner confirms that the documents given to the School are genuine; that they are medically fit to drive; ' +
      "that they will follow the instructor's directions and traffic rules; and that the School does not guarantee that a licence will be issued, " +
      'because the licence is issued by the Regional Transport Office on its own tests.',
  });

  sections.push({
    heading: 'Refunds',
    body: "Fees for lessons already taken are not refundable. A refund for unused lessons, if any, follows the School's refund policy and is decided by the School in writing.",
  });

  sections.push({
    heading: 'Personal data',
    body:
      `The Learner agrees that the School keeps their details, documents and lesson records to run the course and to apply for tests and licences on their behalf. ` +
      `${a.school.phone ? `Questions: ${a.school.phone}.` : ''}`.trim(),
  });

  return { title: `Enrollment Agreement (version ${AGREEMENT_TEMPLATE_VERSION})`, sections };
}

/** Same bytes in => same hash out. Keys are written in a fixed order. */
export function contentHash(
  c: Pick<AgreementView, 'title' | 'sections'>,
  parties: { learnerName: string; signerName: string; signerRelation: string },
): string {
  const canonical = JSON.stringify({
    v: AGREEMENT_TEMPLATE_VERSION,
    parties,
    title: c.title,
    sections: c.sections.map((s) => [s.heading, s.body]),
  });
  return createHash('sha256').update(canonical).digest('hex');
}
