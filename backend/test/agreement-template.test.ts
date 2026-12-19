import { describe, expect, it } from 'vitest';
import {
  AGREEMENT_TEMPLATE_VERSION,
  buildAgreement,
  contentHash,
  inr,
  type AgreementInput,
} from '@/modules/enrollments/agreement-template';
import { renderAgreementPdf } from '@/integrations/pdf/agreement';

const input = (over: Partial<AgreementInput['enrollment']> = {}): AgreementInput => ({
  school: {
    legalName: 'Test Driving Pvt Ltd',
    displayName: 'Test Driving',
    address: '1 Main Road',
    city: 'Pune',
    pincode: '411001',
    gstin: null,
    phone: '+919800000000',
  },
  learner: { code: 'L-1', fullName: 'Asha Kulkarni', phone: '+919811111111' },
  signer: { relation: 'self', name: 'Asha Kulkarni' },
  enrollment: {
    code: 'E-1',
    courseName: 'Car Licence',
    pricingModel: 'package',
    listPricePaise: 1_050_000,
    discountPaise: 0,
    netPricePaise: 1_050_000,
    extraLessonPricePaise: 45_000,
    startsOn: null,
    validityDays: 120,
    ...over,
  },
  gst: { rateBps: 1800, pricesIncludeGst: true },
  components: [{ label: 'Practical driving lessons', quantity: 20, durationMinutes: 45 }],
  installments: [
    { label: 'First half', amountPaise: 525_000, dueText: 'on enrollment' },
    { label: 'Balance', amountPaise: 525_000, dueText: 'before the driving test' },
  ],
});
const parties = {
  learnerName: 'Asha Kulkarni',
  signerName: 'Asha Kulkarni',
  signerRelation: 'self',
};

describe('rupee formatting in agreements', () => {
  it('groups digits the Indian way and always shows paise', () => {
    expect(inr(350_000)).toBe('Rs. 3,500.00');
    expect(inr(1_050_000)).toBe('Rs. 10,500.00');
    expect(inr(12_345_678_90)).toBe('Rs. 1,23,45,678.90');
    expect(inr(5)).toBe('Rs. 0.05');
    expect(inr(0)).toBe('Rs. 0.00');
  });
});

describe('the agreement text', () => {
  it('states the price, the GST that is included, the schedule and the validity', () => {
    const a = buildAgreement(input());
    const text = a.sections.map((s) => `${s.heading}\n${s.body}`).join('\n');
    expect(text).toContain('Rs. 10,500.00');
    expect(text).toContain('includes GST at 18%');
    expect(text).toMatch(/taxable value Rs\. 8,898\.31/);
    expect(text).toContain('1. First half: Rs. 5,250.00, due on enrollment.');
    expect(text).toContain('2. Balance: Rs. 5,250.00, due before the driving test.');
    expect(text).toContain('within 120 days of the start date');
    expect(text).toContain('Rs. 450.00');
  });

  it('shows a discount, and says GST is added when prices are exclusive', () => {
    const a = buildAgreement({
      ...input({ discountPaise: 50_000, netPricePaise: 1_000_000 }),
      gst: { rateBps: 1800, pricesIncludeGst: false },
    });
    const fees = a.sections.find((s) => s.heading === 'Fees')!.body;
    expect(fees).toContain('less discount Rs. 500.00');
    expect(fees).toContain('GST is added at 18%');
    expect(fees).toContain('total Rs. 11,800.00');
  });

  it('a pay-as-you-go course has no fee or schedule section, only the per-lesson price', () => {
    const a = buildAgreement({
      ...input({
        pricingModel: 'per_session',
        listPricePaise: 0,
        netPricePaise: 0,
        extraLessonPricePaise: 70_000,
      }),
      installments: [],
    });
    expect(a.sections.map((s) => s.heading)).not.toContain('Fees');
    expect(a.sections.map((s) => s.heading)).not.toContain('Payment schedule');
    expect(a.sections[1]!.body).toContain('Rs. 700.00');
  });

  it('mentions the guardian when they sign for the learner', () => {
    const a = buildAgreement({
      ...input(),
      signer: { relation: 'guardian', name: 'Ravi Kulkarni' },
    });
    expect(a.sections[0]!.body).toContain("signed on the Learner's behalf by Ravi Kulkarni");
  });
});

describe('the fingerprint', () => {
  it('is the same for the same text and changes with any difference', () => {
    const a = buildAgreement(input());
    const h = contentHash(a, parties);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(contentHash(buildAgreement(input()), parties)).toBe(h);
    expect(
      contentHash(buildAgreement(input({ discountPaise: 1, netPricePaise: 1_049_999 })), parties),
    ).not.toBe(h);
    expect(contentHash(a, { ...parties, signerName: 'Someone Else' })).not.toBe(h);
    expect(AGREEMENT_TEMPLATE_VERSION).toBe('1.0');
  });
});

describe('the signed PDF', () => {
  it('renders a real PDF even if the signature image is unreadable', async () => {
    const a = buildAgreement(input());
    const pdf = await renderAgreementPdf({
      schoolName: 'Test Driving Pvt Ltd',
      schoolAddress: '1 Main Road, Pune',
      title: a.title,
      sections: a.sections,
      signature: {
        image: Buffer.from('not a png'),
        signerName: 'Asha Kulkarni',
        relation: 'self',
        learnerName: 'Asha Kulkarni',
        signedAtText: '2030-01-01 10:00 (Asia/Kolkata)',
        method: 'Signed in person.',
      },
      contentHash: contentHash(a, parties),
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1500);
  });
});
