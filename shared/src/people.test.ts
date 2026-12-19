import { describe, expect, it } from 'vitest';
import {
  createEnquirySchema,
  ENQUIRY_STATUSES,
  ENQUIRY_TRANSITIONS,
  logActivitySchema,
  publicEnquirySchema,
  updateEnquirySchema,
} from './schemas/enquiries';
import {
  createLearnerSchema,
  LEARNER_TRANSITIONS,
  updateLearnerSchema,
  createAddressSchema,
} from './schemas/learners';
import { ageInYears } from './time';
import { ENUMS } from './enums';
import { stateNameForCode } from './india';
import { documentsComplete, evaluateRequirements, isExpiredOn } from './schemas/documents';

describe('enquiry contracts', () => {
  const quick = { fullName: 'Kiran Joshi', phone: '98765 43210', source: 'phone_call' };

  it('quick capture needs only name, phone and source', () => {
    const e = createEnquirySchema.parse(quick);
    expect(e).toMatchObject({
      phone: '+919876543210',
      preferredInstructorGender: 'any',
      pickupRequired: false,
      assignedTo: null,
      notes: null,
    });
  });

  it('rules that span fields', () => {
    expect(createEnquirySchema.safeParse({ ...quick, pickupRequired: true }).success).toBe(false);
    expect(
      createEnquirySchema.safeParse({ ...quick, pickupRequired: true, pickupAddressText: 'Baner' })
        .success,
    ).toBe(true);
    expect(createEnquirySchema.safeParse({ ...quick, enquirerName: 'Father' }).success).toBe(false);
    expect(
      createEnquirySchema.safeParse({
        ...quick,
        enquirerName: 'Father',
        enquirerRelationship: 'father',
      }).success,
    ).toBe(true);
    expect(createEnquirySchema.safeParse({ ...quick, dateOfBirth: '2999-01-01' }).success).toBe(
      false,
    );
  });

  it('update sends only what changed and cannot touch status or source', () => {
    expect(updateEnquirySchema.parse({ notes: 'x' })).toEqual({ notes: 'x' });
    expect(updateEnquirySchema.safeParse({ status: 'converted' }).success).toBe(false); // nothing valid left
    expect(
      updateEnquirySchema.parse({ notes: 'x', status: 'converted', source: 'walk_in' }),
    ).toEqual({ notes: 'x' });
  });

  it('activities: a note needs text; "status_change" is not a manual activity', () => {
    expect(logActivitySchema.safeParse({ type: 'note' }).success).toBe(false);
    expect(logActivitySchema.safeParse({ type: 'call' }).success).toBe(true);
    expect(logActivitySchema.safeParse({ type: 'status_change' }).success).toBe(false);
    expect(logActivitySchema.safeParse({ type: 'call', status: 'converted' }).success).toBe(false);
  });

  it('the public form is a small subset and has a honeypot', () => {
    expect(
      publicEnquirySchema.safeParse({ fullName: 'Web Visitor', phone: '9876543210' }).success,
    ).toBe(true);
    expect(
      publicEnquirySchema.safeParse({ fullName: 'Bot', phone: '9876543210', website: 'x' }).success,
    ).toBe(false);
    expect(
      publicEnquirySchema.parse({
        fullName: 'V I',
        phone: '9876543210',
        status: 'converted',
        assignedTo: 'x',
      }),
    ).not.toHaveProperty('status');
  });

  it('the pipeline table covers every status; converted is final; lost can only be reopened', () => {
    expect(Object.keys(ENQUIRY_TRANSITIONS).sort()).toEqual([...ENQUIRY_STATUSES].sort());
    expect(ENQUIRY_TRANSITIONS.converted).toEqual([]);
    expect(ENQUIRY_TRANSITIONS.lost).toEqual(['follow_up']);
    for (const [from, tos] of Object.entries(ENQUIRY_TRANSITIONS)) expect(tos).not.toContain(from);
  });
});

describe('learner contracts', () => {
  it('create has defaults; update never resets omitted fields', () => {
    const l = createLearnerSchema.parse({ fullName: 'Sneha K', phone: '9876543210' });
    expect(l).toMatchObject({
      preferredLanguage: 'en',
      preferredInstructorGender: 'any',
      marketingConsent: false,
      dataConsent: false,
      notes: null,
    });
    expect(updateLearnerSchema.parse({ notes: 'n' })).toEqual({ notes: 'n' });
    expect(updateLearnerSchema.safeParse({}).success).toBe(false);
    expect(updateLearnerSchema.safeParse({ dataConsent: false }).success).toBe(false); // consent can be given, not silently withdrawn
  });

  it("addresses: PIN code shape, city/state optional (the school's are used)", () => {
    const a = createAddressSchema.parse({ line1: '12 Baner Road', pincode: '411045' });
    expect(a).toMatchObject({ label: 'home', isDefaultPickup: false });
    expect(a.city).toBeUndefined(); // filled in from the school's profile by the service
    expect(
      createAddressSchema.safeParse({ line1: '12 Baner Road', pincode: '011045' }).success,
    ).toBe(false);
  });

  it('status table: only sensible moves', () => {
    expect(LEARNER_TRANSITIONS.prospect).toEqual(['active', 'inactive']);
    expect(LEARNER_TRANSITIONS.active).not.toContain('prospect');
    expect(Object.keys(LEARNER_TRANSITIONS).sort()).toEqual([...ENUMS.learner_status].sort());
  });
});

describe('small helpers', () => {
  it('age in whole years on a birthday boundary', () => {
    expect(ageInYears('2008-12-19', '2026-12-18')).toBe(17);
    expect(ageInYears('2008-12-19', '2026-12-19')).toBe(18);
    expect(ageInYears('2000-02-29', '2026-02-28')).toBe(25);
  });
  it('GST state names', () => {
    expect(stateNameForCode('27')).toBe('Maharashtra');
    expect(stateNameForCode('99')).toBeUndefined();
  });
});

describe('document requirements', () => {
  const doc = (
    id: string,
    type: string,
    status: string,
    expiresOn: string | null = null,
    reason: string | null = null,
  ) => ({ id, type, status, expiresOn, rejectionReason: reason }) as never;
  const state = (docs: unknown[], key: string) =>
    evaluateRequirements(docs as never, '2026-12-19').find((r) => r.key === key)!;

  it('everything is missing for a new learner and only the optional signature is not required', () => {
    const reqs = evaluateRequirements([], '2026-12-19');
    expect(reqs.map((r) => [r.key, r.state, r.required])).toEqual([
      ['identity_proof', 'missing', true],
      ['address_proof', 'missing', true],
      ['passport_photo', 'missing', true],
      ['signature', 'missing', false],
    ]);
    expect(documentsComplete(reqs)).toBe(false);
  });

  it('an Aadhaar card covers both identity and address (collected once)', () => {
    const docs = [doc('a', 'aadhaar_card', 'verified')];
    expect(state(docs, 'identity_proof')).toMatchObject({ state: 'verified', documentId: 'a' });
    expect(state(docs, 'address_proof')).toMatchObject({ state: 'verified', documentId: 'a' });
    expect(state(docs, 'passport_photo').state).toBe('missing');
  });

  it('the best document wins: verified beats pending beats rejected; a rejection shows its reason only when nothing better exists', () => {
    const rejected = doc('r', 'passport_photo', 'rejected', null, 'Blurry');
    expect(state([rejected], 'passport_photo')).toMatchObject({
      state: 'rejected',
      rejectionReason: 'Blurry',
    });
    expect(
      state([rejected, doc('p', 'passport_photo', 'pending_review')], 'passport_photo'),
    ).toMatchObject({ state: 'pending_review', documentId: 'p', rejectionReason: null });
    expect(
      state(
        [doc('p', 'passport_photo', 'pending_review'), doc('v', 'passport_photo', 'verified')],
        'passport_photo',
      ),
    ).toMatchObject({ state: 'verified', documentId: 'v' });
  });

  it('a document past its expiry date no longer counts', () => {
    expect(state([doc('v', 'passport', 'verified', '2026-12-18')], 'identity_proof').state).toBe(
      'expired',
    );
    expect(state([doc('v', 'passport', 'verified', '2026-12-19')], 'identity_proof').state).toBe(
      'verified',
    ); // valid through its last day
    expect(isExpiredOn('2026-12-18', '2026-12-19')).toBe(true);
  });

  it('complete only when every required item is verified', () => {
    const all = [doc('1', 'aadhaar_card', 'verified'), doc('2', 'passport_photo', 'verified')];
    expect(documentsComplete(evaluateRequirements(all as never, '2026-12-19'))).toBe(true);
    expect(
      documentsComplete(
        evaluateRequirements(
          [
            doc('1', 'aadhaar_card', 'verified'),
            doc('2', 'passport_photo', 'pending_review'),
          ] as never,
          '2026-12-19',
        ),
      ),
    ).toBe(false);
  });
});
