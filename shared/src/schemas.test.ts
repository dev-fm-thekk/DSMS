import { describe, expect, it } from 'vitest';
import { createCourseSchema, updateCourseSchema } from './schemas/courses';
import { defaultInvoicePrefix, signupSchema, updateTenantProfileSchema } from './schemas/tenants';
import { updateSettingsSchema } from './schemas/settings';

const course = {
  code: 'geared_bike',
  name: 'Geared Bike',
  vehicleType: 'scooter',
  pricingModel: 'package',
  pricePaise: 500_000,
  extraLessonPricePaise: 40_000,
  lessonDurationMinutes: 30,
  components: [{ type: 'practical_lesson', quantity: 12, durationMinutes: 30 }],
};

describe('course contracts', () => {
  it('create fills in sensible defaults and upper-cases the code', () => {
    const c = createCourseSchema.parse(course);
    expect(c).toMatchObject({
      code: 'GEARED_BIKE',
      isActive: true,
      minAgeYears: 18,
      sortOrder: 0,
      requiresDrivingLicence: false,
      validityDays: null,
    });
  });

  it('update never invents values: only the fields that were sent come out', () => {
    expect(updateCourseSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
    expect(updateCourseSchema.safeParse({}).success).toBe(false);
    expect(updateCourseSchema.safeParse({ code: 'NEW' }).success).toBe(false); // the code cannot be changed: it is dropped, leaving nothing
    expect(updateCourseSchema.parse({ name: 'A1', code: 'NEW' })).toEqual({ name: 'A1' });
  });

  it('a package must carry an extra-lesson price; a per-session course need not', () => {
    expect(createCourseSchema.safeParse({ ...course, extraLessonPricePaise: null }).success).toBe(
      false,
    );
    expect(
      createCourseSchema.safeParse({
        ...course,
        pricingModel: 'per_session',
        extraLessonPricePaise: null,
        components: [],
      }).success,
    ).toBe(true);
  });

  it('sessions need a quantity and duration; a component appears once; durations are the allowed ones', () => {
    expect(
      createCourseSchema.safeParse({
        ...course,
        components: [{ type: 'theory_class', quantity: null, durationMinutes: 60 }],
      }).success,
    ).toBe(false);
    const dup = { type: 'home_pickup', quantity: null, durationMinutes: null };
    expect(createCourseSchema.safeParse({ ...course, components: [dup, dup] }).success).toBe(false);
    expect(createCourseSchema.safeParse({ ...course, lessonDurationMinutes: 50 }).success).toBe(
      false,
    );
    expect(createCourseSchema.safeParse({ ...course, lessonDurationMinutes: 45 }).success).toBe(
      true,
    );
  });
});

describe('signup and profile contracts', () => {
  const signup = {
    phone: '98765 43210',
    code: '123456',
    owner: { fullName: 'Nikhil Rao' },
    school: { name: 'Rao Driving Academy', slug: 'rao-driving', address: '12 MG Road' },
  };

  it('normalises the phone, defaults the state to Maharashtra, lower-cases the address', () => {
    const s = signupSchema.parse({ ...signup, school: { ...signup.school, slug: 'Rao-Driving' } });
    expect(s.phone).toBe('+919876543210');
    expect(s.school).toMatchObject({ stateCode: '27', slug: 'rao-driving' });
  });

  it('rejects reserved addresses, short passwords and a filled honeypot', () => {
    expect(
      signupSchema.safeParse({ ...signup, school: { ...signup.school, slug: 'platform' } }).success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({
        ...signup,
        owner: { fullName: 'N R', email: 'a@b.co', password: 'short' },
      }).success,
    ).toBe(false);
    expect(signupSchema.safeParse({ ...signup, website: 'http://spam' }).success).toBe(false);
  });

  it('profile edits: GSTIN shape, colour, timezone and prefix are checked; empty edits refused', () => {
    expect(updateTenantProfileSchema.safeParse({ gstin: '27aabcr1234a1z5' }).data).toEqual({
      gstin: '27AABCR1234A1Z5',
    });
    expect(updateTenantProfileSchema.safeParse({ gstin: 'bad' }).success).toBe(false);
    expect(updateTenantProfileSchema.safeParse({ brandColour: 'blue' }).success).toBe(false);
    expect(updateTenantProfileSchema.safeParse({ timezone: 'Mars/Olympus' }).success).toBe(false);
    expect(updateTenantProfileSchema.safeParse({ timezone: 'Asia/Kolkata' }).success).toBe(true);
    expect(updateTenantProfileSchema.safeParse({ invoicePrefix: 'fg' }).data).toEqual({
      invoicePrefix: 'FG',
    });
    expect(updateTenantProfileSchema.safeParse({ invoicePrefix: 'F' }).success).toBe(false);
    expect(updateTenantProfileSchema.safeParse({}).success).toBe(false);
  });

  it('invoice prefix is the initials of the school name', () => {
    expect(defaultInvoicePrefix('FirstGear Driving School', 'firstgear')).toBe('FDS');
    expect(defaultInvoicePrefix('Roadstar', 'roadstar')).toBe('ROA');
    expect(defaultInvoicePrefix('Pune Safe-Drive Academy Ltd Extra', 'x')).toBe('PSDA');
  });

  it('settings patch needs at least one value', () => {
    expect(updateSettingsSchema.safeParse({ values: {} }).success).toBe(false);
    expect(
      updateSettingsSchema.safeParse({ values: { 'booking.slot_step_minutes': 30 } }).success,
    ).toBe(true);
  });
});
