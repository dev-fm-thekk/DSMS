import type { ENUMS } from '@dsms/shared';

type VehicleType = (typeof ENUMS.vehicle_type)[number];
type LicenceClass = (typeof ENUMS.licence_class)[number];
type ComponentType = (typeof ENUMS.course_component_type)[number];

export interface CourseTemplate {
  code: string;
  name: string;
  description: string;
  vehicleType: Exclude<VehicleType, 'simulator'>;
  licenceClass: LicenceClass | null;
  pricingModel: 'package' | 'per_session';
  pricePaise: number;
  extraLessonPricePaise: number | null;
  lessonDurationMinutes: 30 | 45 | 60 | 90;
  validityDays: number | null;
  requiresDrivingLicence: boolean;
  sortOrder: number;
  components: { type: ComponentType; quantity: number | null; durationMinutes: number | null }[];
}

/**
 * Starter courses every new school receives (editable afterwards). They are FirstGear's real courses from the
 * problem statement; prices include GST. Theory/simulator numbers are defaults pending confirmation (PLAN.md Q6, Q7).
 */
export const STARTER_COURSES: CourseTemplate[] = [
  {
    code: 'TWO_WHEELER',
    name: 'Two-Wheeler',
    description: '10 riding lessons of 30 minutes on a scooter and a road signs class.',
    vehicleType: 'scooter',
    licenceClass: 'mcwog',
    pricingModel: 'package',
    pricePaise: 350_000,
    extraLessonPricePaise: 45_000,
    lessonDurationMinutes: 30,
    validityDays: 90,
    requiresDrivingLicence: false,
    sortOrder: 1,
    components: [
      { type: 'practical_lesson', quantity: 10, durationMinutes: 30 },
      { type: 'road_signs_class', quantity: 1, durationMinutes: 60 },
    ],
  },
  {
    code: 'CAR_LEARNER',
    name: 'Car Learner',
    description:
      '20 driving lessons of 45 minutes in a dual-control car, with pick-up from home, theory classes and 4 simulator sessions.',
    vehicleType: 'car',
    licenceClass: 'lmv',
    pricingModel: 'package',
    pricePaise: 750_000,
    extraLessonPricePaise: 45_000,
    lessonDurationMinutes: 45,
    validityDays: 120,
    requiresDrivingLicence: false,
    sortOrder: 2,
    components: [
      { type: 'practical_lesson', quantity: 20, durationMinutes: 45 },
      { type: 'theory_class', quantity: 4, durationMinutes: 60 },
      { type: 'simulator_session', quantity: 4, durationMinutes: 30 },
      { type: 'home_pickup', quantity: null, durationMinutes: null },
    ],
  },
  {
    code: 'CAR_LICENCE',
    name: 'Car + Licence',
    description:
      'Everything in Car Learner, plus help with licence forms, an RTO test booking and the school car on test day.',
    vehicleType: 'car',
    licenceClass: 'lmv',
    pricingModel: 'package',
    pricePaise: 1_050_000,
    extraLessonPricePaise: 45_000,
    lessonDurationMinutes: 45,
    validityDays: 180,
    requiresDrivingLicence: false,
    sortOrder: 3,
    components: [
      { type: 'practical_lesson', quantity: 20, durationMinutes: 45 },
      { type: 'theory_class', quantity: 4, durationMinutes: 60 },
      { type: 'simulator_session', quantity: 4, durationMinutes: 30 },
      { type: 'home_pickup', quantity: null, durationMinutes: null },
      { type: 'licence_assistance', quantity: null, durationMinutes: null },
      { type: 'rto_test_booking', quantity: null, durationMinutes: null },
      { type: 'test_day_vehicle', quantity: null, durationMinutes: null },
    ],
  },
  {
    code: 'REFRESHER',
    name: 'Refresher',
    description:
      'A one-hour lesson for licence holders who want their confidence back. Charged per lesson.',
    vehicleType: 'car',
    licenceClass: null,
    pricingModel: 'per_session',
    pricePaise: 70_000,
    extraLessonPricePaise: null,
    lessonDurationMinutes: 60,
    validityDays: null,
    requiresDrivingLicence: true,
    sortOrder: 4,
    components: [],
  },
];

export const STARTER_SHIFTS = [
  { code: 'MORNING', name: 'Morning', start: '06:00', end: '13:00' },
  { code: 'EVENING', name: 'Evening', start: '13:00', end: '20:00' },
] as const;
