/**
 * Single source of truth for every Postgres enum (PLAN.md §6.3, §6.9).
 *
 *  - `backend/src/db/tools/gen-enums-sql.ts` generates the CREATE TYPE statements of migration 0001 from this file.
 *  - Zod schemas and TS types are derived from it.
 *  - `backend/test/db/enums.drift.test.ts` fails if the database and this file ever disagree.
 *
 * Rule: add values only. Never remove or rename a value in place (needs a data migration).
 * New value => add it here AND write `ALTER TYPE app.<name> ADD VALUE ...` in a new migration.
 */
export const ENUMS = {
  // ── Identity & access ──────────────────────────────────────────────────────
  user_role: ['owner', 'manager', 'office_staff', 'instructor', 'learner', 'guardian'],
  user_status: ['invited', 'active', 'suspended', 'deactivated'],
  tenant_status: ['trialing', 'active', 'past_due', 'suspended', 'cancelled'],
  membership_status: ['invited', 'active', 'suspended', 'removed'],
  gender: ['female', 'male', 'other', 'undisclosed'],
  gender_preference: ['any', 'female', 'male'],
  preferred_language: ['en', 'mr', 'hi'],
  otp_purpose: ['login', 'verify_phone', 'verify_email', 'reset_password', 'signup'],
  token_purpose: ['user_invite', 'agreement_signing', 'report_share'],

  // ── CRM ────────────────────────────────────────────────────────────────────
  enquiry_source: [
    'phone_call',
    'walk_in',
    'whatsapp',
    'website',
    'referral',
    'social_media',
    'existing_learner',
    'other',
  ],
  enquiry_status: [
    'new',
    'contacted',
    'follow_up',
    'trial_scheduled',
    'trial_completed',
    'converted',
    'lost',
  ],
  enquiry_lost_reason: [
    'price',
    'timing',
    'location',
    'chose_competitor',
    'unreachable',
    'not_interested',
    'underage',
    'other',
  ],
  enquiry_activity_type: ['call', 'whatsapp', 'sms', 'email', 'visit', 'note', 'status_change'],
  time_preference: ['early_morning', 'morning', 'afternoon', 'evening', 'flexible'],

  // ── Learners & documents ───────────────────────────────────────────────────
  learner_status: ['prospect', 'active', 'completed', 'inactive'],
  guardian_relationship: ['father', 'mother', 'spouse', 'sibling', 'legal_guardian', 'other'],
  address_label: ['home', 'work', 'college', 'other'],
  document_type: [
    'aadhaar_card',
    'pan_card',
    'passport',
    'voter_id',
    'existing_driving_licence',
    'learner_licence',
    'address_proof',
    'passport_photo',
    'signature',
    'age_proof',
    'medical_certificate',
    'signed_enrollment_form',
    'other',
  ],
  document_status: ['pending_review', 'verified', 'rejected', 'expired'],
  storage_provider: ['local', 's3'],

  // ── Courses & enrollments ──────────────────────────────────────────────────
  vehicle_type: ['car', 'scooter', 'simulator'],
  licence_class: ['mcwog', 'mcwg', 'lmv'],
  course_pricing_model: ['package', 'per_session'],
  course_component_type: [
    'practical_lesson',
    'theory_class',
    'road_signs_class',
    'simulator_session',
    'home_pickup',
    'licence_assistance',
    'rto_test_booking',
    'test_day_vehicle',
  ],
  enrollment_status: ['draft', 'active', 'on_hold', 'completed', 'cancelled'],
  payment_plan: ['full_upfront', 'split_50_50', 'custom'],
  agreement_status: ['pending', 'signed', 'voided'],
  signer_relation: ['self', 'guardian'],

  // ── Instructors ────────────────────────────────────────────────────────────
  employment_type: ['full_time', 'part_time', 'contract'],
  instructor_status: ['active', 'inactive'],
  leave_type: ['sick', 'casual', 'planned', 'emergency', 'other'],
  leave_status: ['pending', 'approved', 'rejected', 'cancelled'],

  // ── Fleet ──────────────────────────────────────────────────────────────────
  transmission_type: ['manual', 'automatic'],
  fuel_type: ['petrol', 'diesel', 'cng', 'electric', 'hybrid', 'none'],
  vehicle_status: ['active', 'in_maintenance', 'out_of_service', 'retired'],
  vehicle_document_type: [
    'registration_certificate',
    'insurance',
    'puc_certificate',
    'fitness_certificate',
    'road_tax',
    'permit',
  ],
  service_type: [
    'periodic_service',
    'repair',
    'breakdown_repair',
    'tyre_replacement',
    'battery_replacement',
    'inspection',
    'other',
  ],
  service_status: ['scheduled', 'in_progress', 'completed', 'cancelled'],
  fuel_unit: ['litre', 'kg', 'kwh'],
  incident_type: ['breakdown', 'accident', 'damage', 'theft', 'other'],
  incident_severity: ['low', 'medium', 'high', 'critical'],
  incident_status: ['reported', 'acknowledged', 'in_progress', 'resolved', 'closed'],
  traffic_offence_type: [
    'red_light_violation',
    'over_speeding',
    'no_parking',
    'wrong_side_driving',
    'no_helmet',
    'no_seatbelt',
    'mobile_phone_use',
    'lane_violation',
    'other',
  ],
  fine_status: ['received', 'driver_identified', 'paid', 'recovered', 'disputed', 'waived'],
  fine_liability: ['undetermined', 'school', 'instructor', 'learner'],
  vehicle_usage_purpose: ['lesson', 'rto_test', 'service_trip', 'fuel_trip', 'transfer', 'other'],

  // ── Scheduling ─────────────────────────────────────────────────────────────
  lesson_type: ['trial', 'practical', 'simulator', 'refresher', 'test_day'],
  lesson_status: [
    'scheduled',
    'in_progress',
    'completed',
    'cancelled',
    'late_cancelled',
    'no_show',
  ],
  lesson_billing_status: ['included', 'billable', 'invoiced', 'waived', 'complimentary'],
  booking_channel: ['learner_app', 'guardian_app', 'staff_portal', 'system'],
  cancellation_actor: ['learner', 'guardian', 'staff', 'instructor', 'system'],
  cancellation_reason: [
    'learner_request',
    'learner_unwell',
    'instructor_unavailable',
    'vehicle_unavailable',
    'weather',
    'emergency',
    'other',
  ],
  lesson_event_type: [
    'created',
    'rescheduled',
    'instructor_changed',
    'vehicle_changed',
    'cancelled',
    'started',
    'completed',
    'marked_no_show',
    'consumption_waived',
    'reminder_sent',
  ],
  class_type: ['theory', 'road_signs'],
  class_session_status: ['scheduled', 'completed', 'cancelled'],
  attendance_status: ['registered', 'attended', 'absent', 'excused'],
  reservation_source: [
    'lesson',
    'class_session',
    'instructor_leave',
    'vehicle_service',
    'vehicle_incident',
  ],
  disruption_type: [
    'instructor_absence',
    'vehicle_breakdown',
    'vehicle_maintenance',
    'weather',
    'other',
  ],
  disruption_status: ['open', 'resolving', 'resolved'],
  impact_resolution: [
    'pending',
    'instructor_reassigned',
    'vehicle_reassigned',
    'rescheduled',
    'cancelled',
  ],

  // ── Progress & assessments ─────────────────────────────────────────────────
  skill_category: [
    'vehicle_control',
    'manoeuvres',
    'road_awareness',
    'rules_and_signals',
    'safety',
  ],
  // ordered: later = better
  skill_level: ['not_started', 'introduced', 'needs_practice', 'competent', 'test_ready'],
  question_category: [
    'road_signs',
    'traffic_rules',
    'road_safety',
    'vehicle_basics',
    'first_aid_emergency',
  ],
  practice_mode: ['mock_ll_test', 'category_practice'],
  practice_attempt_status: ['in_progress', 'submitted', 'expired'],

  // ── Licensing ──────────────────────────────────────────────────────────────
  licence_kind: ['learner_licence', 'driving_licence'],
  licence_status: ['active', 'expired', 'superseded', 'revoked'],
  licence_source: ['obtained_via_school', 'external'],
  licence_stage: [
    'documents_pending',
    'documents_verified',
    'll_applied',
    'll_test_scheduled',
    'll_test_failed',
    'll_issued',
    'dl_test_booked',
    'dl_test_failed',
    'dl_test_passed',
    'dl_issued',
    'll_expired',
    'withdrawn',
  ],
  rto_test_type: ['ll_online_test', 'dl_driving_test'],
  rto_test_result: ['scheduled', 'passed', 'failed', 'absent', 'cancelled'],

  // ── Billing ────────────────────────────────────────────────────────────────
  invoice_status: ['draft', 'issued', 'partially_paid', 'paid', 'void'],
  invoice_line_type: [
    'course_fee',
    'extra_lesson',
    'refresher_lesson',
    'trial_lesson',
    'licence_service_fee',
    'government_fee',
    'fine_recovery',
    'other',
  ],
  tax_treatment: ['taxable', 'exempt', 'pure_agent'],
  payment_method: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'online_gateway'],
  payment_status: ['pending', 'completed', 'failed', 'refunded', 'partially_refunded'],
  installment_trigger: ['on_enrollment', 'before_ll_test', 'before_dl_test', 'fixed_date'],
  installment_status: ['upcoming', 'due', 'paid', 'overdue', 'waived'],

  // ── Payroll ────────────────────────────────────────────────────────────────
  payroll_period_status: ['draft', 'finalized', 'paid'],
  payroll_line_type: [
    'lesson',
    'class_session',
    'test_day_duty',
    'bonus',
    'deduction',
    'fine_recovery',
  ],

  // ── Notifications ──────────────────────────────────────────────────────────
  notification_channel: ['in_app', 'push', 'sms', 'whatsapp', 'email'],
  notification_status: ['queued', 'sent', 'delivered', 'failed', 'read'],
  notification_type: [
    'enquiry_follow_up_due',
    'trial_lesson_booked',
    'enrollment_confirmed',
    'agreement_signature_requested',
    'lesson_booked',
    'lesson_rescheduled',
    'lesson_cancelled',
    'lesson_reassigned',
    'lesson_reminder',
    'lesson_report_published',
    'instructor_daily_schedule',
    'leave_request_submitted',
    'leave_request_decided',
    'vehicle_breakdown_reported',
    'vehicle_document_expiring',
    'vehicle_service_due',
    'traffic_fine_recorded',
    'll_expiring',
    'dl_test_eligible',
    'rto_test_reminder',
    'rto_test_result',
    'invoice_issued',
    'payment_due',
    'payment_overdue',
    'payment_received',
    'review_request',
    'course_offer',
    'tenant_status_changed',
  ],

  // ── Reports & audit ────────────────────────────────────────────────────────
  report_type: [
    'owner_dashboard',
    'revenue',
    'dues',
    'fleet_costs',
    'pass_rates',
    'enquiry_conversion',
    'instructor_hours',
  ],
  audit_action: [
    'create',
    'update',
    'delete',
    'status_change',
    'login',
    'logout',
    'export',
    'share',
    'view_sensitive',
  ],
} as const satisfies Record<string, readonly [string, ...string[]]>;

export type EnumName = keyof typeof ENUMS;
export type EnumValue<N extends EnumName> = (typeof ENUMS)[N][number];

/** Mutable tuple for z.enum(...) etc. */
export function enumValues<N extends EnumName>(name: N): (typeof ENUMS)[N] {
  return ENUMS[name];
}

// Frequently used named types
export type UserRole = EnumValue<'user_role'>;
export type TenantStatus = EnumValue<'tenant_status'>;
export type MembershipStatus = EnumValue<'membership_status'>;
export type VehicleType = EnumValue<'vehicle_type'>;
export type LessonType = EnumValue<'lesson_type'>;
export type LessonStatus = EnumValue<'lesson_status'>;
export type LicenceStage = EnumValue<'licence_stage'>;
export type PaymentMethod = EnumValue<'payment_method'>;
export type NotificationType = EnumValue<'notification_type'>;
export type OtpPurpose = EnumValue<'otp_purpose'>;

export const USER_ROLES = ENUMS.user_role;
