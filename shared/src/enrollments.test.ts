import { describe, expect, it } from 'vitest';
import {
  ENROLLMENT_TRANSITIONS,
  activateEnrollmentSchema,
  createAgreementSchema,
  createEnrollmentSchema,
  signInAppSchema,
  signViaLinkSchema,
  updateEnrollmentSchema,
} from './index';

const UUID = '3f2b8c1e-5d4a-4e7b-9a10-2c6d8e9f0a1b';
const HASH = 'a'.repeat(64);
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('enrollment lifecycle', () => {
  it('only moves along allowed paths; finished enrollments never move again', () => {
    expect(ENROLLMENT_TRANSITIONS.draft).toEqual(['active', 'cancelled']);
    expect(ENROLLMENT_TRANSITIONS.active).toContain('on_hold');
    expect(ENROLLMENT_TRANSITIONS.on_hold).toEqual(['active', 'cancelled']);
    expect(ENROLLMENT_TRANSITIONS.completed).toEqual([]);
    expect(ENROLLMENT_TRANSITIONS.cancelled).toEqual([]);
    expect(ENROLLMENT_TRANSITIONS.draft).not.toContain('on_hold'); // a draft cannot be paused
  });
});

describe('creating an enrollment', () => {
  const ok = { learnerId: UUID, courseId: UUID };

  it('defaults to a 50/50 plan with no discount', () => {
    expect(createEnrollmentSchema.parse(ok)).toMatchObject({
      paymentPlan: 'split_50_50',
      discountPaise: 0,
      startsOn: null,
    });
  });

  it('a discount needs a reason; a custom plan needs instalments; other plans refuse them', () => {
    expect(createEnrollmentSchema.safeParse({ ...ok, discountPaise: 100 }).success).toBe(false);
    expect(
      createEnrollmentSchema.safeParse({ ...ok, discountPaise: 100, discountReason: 'Referral' })
        .success,
    ).toBe(true);
    expect(createEnrollmentSchema.safeParse({ ...ok, paymentPlan: 'custom' }).success).toBe(false);
    const one = [{ label: 'All', amountPaise: 100, trigger: 'on_enrollment' }];
    expect(
      createEnrollmentSchema.safeParse({ ...ok, paymentPlan: 'custom', installments: one }).success,
    ).toBe(true);
    expect(
      createEnrollmentSchema.safeParse({ ...ok, paymentPlan: 'full_upfront', installments: one })
        .success,
    ).toBe(false);
  });

  it('an instalment must be positive and a fixed-date one needs its date', () => {
    const bad = (i: object) =>
      createEnrollmentSchema.safeParse({ ...ok, paymentPlan: 'custom', installments: [i] }).success;
    expect(bad({ label: 'x', amountPaise: 0, trigger: 'on_enrollment' })).toBe(false);
    expect(bad({ label: 'x', amountPaise: 100, trigger: 'fixed_date' })).toBe(false);
    expect(
      bad({ label: 'x', amountPaise: 100, trigger: 'fixed_date', dueDate: '2030-02-30' }),
    ).toBe(false); // no such day
    expect(
      bad({ label: 'x', amountPaise: 100, trigger: 'fixed_date', dueDate: '2030-02-20' }),
    ).toBe(true);
  });

  it('an update changes only what is sent and refuses an empty change', () => {
    expect(updateEnrollmentSchema.parse({ startsOn: '2030-01-01' })).toEqual({
      startsOn: '2030-01-01',
    });
    expect(updateEnrollmentSchema.safeParse({}).success).toBe(false);
  });
});

describe('activating and signing', () => {
  it('activation can skip the form only with the flag; the reason is checked by the service', () => {
    expect(activateEnrollmentSchema.parse({})).toEqual({ skipAgreement: false });
  });

  it('the signer is the learner or one named guardian', () => {
    expect(createAgreementSchema.parse({ signer: { relation: 'self' } })).toMatchObject({
      sendSms: true,
    });
    expect(createAgreementSchema.safeParse({ signer: { relation: 'guardian' } }).success).toBe(
      false,
    );
    expect(
      createAgreementSchema.safeParse({ signer: { relation: 'guardian', guardianId: UUID } })
        .success,
    ).toBe(true);
  });

  it('a signature is a PNG, the terms must be accepted, and the fingerprint must come back', () => {
    const body = { signerName: 'Asha K', signatureImage: PNG, accepted: true, contentHash: HASH };
    expect(signInAppSchema.safeParse(body).success).toBe(true);
    expect(signInAppSchema.safeParse({ ...body, accepted: false }).success).toBe(false);
    expect(
      signInAppSchema.safeParse({ ...body, signatureImage: 'data:image/jpeg;base64,AAAA' }).success,
    ).toBe(false);
    expect(
      signInAppSchema.safeParse({ ...body, signatureImage: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(signInAppSchema.safeParse({ ...body, contentHash: 'short' }).success).toBe(false);
    expect(signInAppSchema.safeParse({ ...body, signerName: 'A' }).success).toBe(false);
    expect(signViaLinkSchema.safeParse({ ...body, code: '12345' }).success).toBe(false);
    expect(signViaLinkSchema.safeParse({ ...body, code: '123456' }).success).toBe(true);
  });

  it('an enormous signature image is refused before it reaches the server logic', () => {
    const huge = `data:image/png;base64,${'A'.repeat(400_000)}`;
    expect(
      signInAppSchema.safeParse({
        signerName: 'Asha K',
        signatureImage: huge,
        accepted: true,
        contentHash: HASH,
      }).success,
    ).toBe(false);
  });
});
