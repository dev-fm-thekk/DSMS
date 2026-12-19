import {
  pgTable,
  pgSchema,
  uniqueIndex,
  foreignKey,
  pgPolicy,
  check,
  uuid,
  text,
  varchar,
  timestamp,
  index,
  unique,
  bigint,
  char,
  inet,
  smallint,
  jsonb,
  integer,
  date,
  time,
  boolean,
  numeric,
  type AnyPgColumn,
  bigserial,
  primaryKey,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const app = pgSchema('app');
export const addressLabelInApp = app.enum('address_label', ['home', 'work', 'college', 'other']);
export const agreementStatusInApp = app.enum('agreement_status', ['pending', 'signed', 'voided']);
export const attendanceStatusInApp = app.enum('attendance_status', [
  'registered',
  'attended',
  'absent',
  'excused',
]);
export const auditActionInApp = app.enum('audit_action', [
  'create',
  'update',
  'delete',
  'status_change',
  'login',
  'logout',
  'export',
  'share',
  'view_sensitive',
]);
export const bookingChannelInApp = app.enum('booking_channel', [
  'learner_app',
  'guardian_app',
  'staff_portal',
  'system',
]);
export const cancellationActorInApp = app.enum('cancellation_actor', [
  'learner',
  'guardian',
  'staff',
  'instructor',
  'system',
]);
export const cancellationReasonInApp = app.enum('cancellation_reason', [
  'learner_request',
  'learner_unwell',
  'instructor_unavailable',
  'vehicle_unavailable',
  'weather',
  'emergency',
  'other',
]);
export const classSessionStatusInApp = app.enum('class_session_status', [
  'scheduled',
  'completed',
  'cancelled',
]);
export const classTypeInApp = app.enum('class_type', ['theory', 'road_signs']);
export const courseComponentTypeInApp = app.enum('course_component_type', [
  'practical_lesson',
  'theory_class',
  'road_signs_class',
  'simulator_session',
  'home_pickup',
  'licence_assistance',
  'rto_test_booking',
  'test_day_vehicle',
]);
export const coursePricingModelInApp = app.enum('course_pricing_model', ['package', 'per_session']);
export const disruptionStatusInApp = app.enum('disruption_status', [
  'open',
  'resolving',
  'resolved',
]);
export const disruptionTypeInApp = app.enum('disruption_type', [
  'instructor_absence',
  'vehicle_breakdown',
  'vehicle_maintenance',
  'weather',
  'other',
]);
export const documentStatusInApp = app.enum('document_status', [
  'pending_review',
  'verified',
  'rejected',
  'expired',
]);
export const documentTypeInApp = app.enum('document_type', [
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
]);
export const employmentTypeInApp = app.enum('employment_type', [
  'full_time',
  'part_time',
  'contract',
]);
export const enquiryActivityTypeInApp = app.enum('enquiry_activity_type', [
  'call',
  'whatsapp',
  'sms',
  'email',
  'visit',
  'note',
  'status_change',
]);
export const enquiryLostReasonInApp = app.enum('enquiry_lost_reason', [
  'price',
  'timing',
  'location',
  'chose_competitor',
  'unreachable',
  'not_interested',
  'underage',
  'other',
]);
export const enquirySourceInApp = app.enum('enquiry_source', [
  'phone_call',
  'walk_in',
  'whatsapp',
  'website',
  'referral',
  'social_media',
  'existing_learner',
  'other',
]);
export const enquiryStatusInApp = app.enum('enquiry_status', [
  'new',
  'contacted',
  'follow_up',
  'trial_scheduled',
  'trial_completed',
  'converted',
  'lost',
]);
export const enrollmentStatusInApp = app.enum('enrollment_status', [
  'draft',
  'active',
  'on_hold',
  'completed',
  'cancelled',
]);
export const fineLiabilityInApp = app.enum('fine_liability', [
  'undetermined',
  'school',
  'instructor',
  'learner',
]);
export const fineStatusInApp = app.enum('fine_status', [
  'received',
  'driver_identified',
  'paid',
  'recovered',
  'disputed',
  'waived',
]);
export const fuelTypeInApp = app.enum('fuel_type', [
  'petrol',
  'diesel',
  'cng',
  'electric',
  'hybrid',
  'none',
]);
export const fuelUnitInApp = app.enum('fuel_unit', ['litre', 'kg', 'kwh']);
export const genderInApp = app.enum('gender', ['female', 'male', 'other', 'undisclosed']);
export const genderPreferenceInApp = app.enum('gender_preference', ['any', 'female', 'male']);
export const guardianRelationshipInApp = app.enum('guardian_relationship', [
  'father',
  'mother',
  'spouse',
  'sibling',
  'legal_guardian',
  'other',
]);
export const impactResolutionInApp = app.enum('impact_resolution', [
  'pending',
  'instructor_reassigned',
  'vehicle_reassigned',
  'rescheduled',
  'cancelled',
]);
export const incidentSeverityInApp = app.enum('incident_severity', [
  'low',
  'medium',
  'high',
  'critical',
]);
export const incidentStatusInApp = app.enum('incident_status', [
  'reported',
  'acknowledged',
  'in_progress',
  'resolved',
  'closed',
]);
export const incidentTypeInApp = app.enum('incident_type', [
  'breakdown',
  'accident',
  'damage',
  'theft',
  'other',
]);
export const installmentStatusInApp = app.enum('installment_status', [
  'upcoming',
  'due',
  'paid',
  'overdue',
  'waived',
]);
export const installmentTriggerInApp = app.enum('installment_trigger', [
  'on_enrollment',
  'before_ll_test',
  'before_dl_test',
  'fixed_date',
]);
export const instructorStatusInApp = app.enum('instructor_status', ['active', 'inactive']);
export const invoiceLineTypeInApp = app.enum('invoice_line_type', [
  'course_fee',
  'extra_lesson',
  'refresher_lesson',
  'trial_lesson',
  'licence_service_fee',
  'government_fee',
  'fine_recovery',
  'other',
]);
export const invoiceStatusInApp = app.enum('invoice_status', [
  'draft',
  'issued',
  'partially_paid',
  'paid',
  'void',
]);
export const learnerStatusInApp = app.enum('learner_status', [
  'prospect',
  'active',
  'completed',
  'inactive',
]);
export const leaveStatusInApp = app.enum('leave_status', [
  'pending',
  'approved',
  'rejected',
  'cancelled',
]);
export const leaveTypeInApp = app.enum('leave_type', [
  'sick',
  'casual',
  'planned',
  'emergency',
  'other',
]);
export const lessonBillingStatusInApp = app.enum('lesson_billing_status', [
  'included',
  'billable',
  'invoiced',
  'waived',
  'complimentary',
]);
export const lessonEventTypeInApp = app.enum('lesson_event_type', [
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
]);
export const lessonStatusInApp = app.enum('lesson_status', [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
  'late_cancelled',
  'no_show',
]);
export const lessonTypeInApp = app.enum('lesson_type', [
  'trial',
  'practical',
  'simulator',
  'refresher',
  'test_day',
]);
export const licenceClassInApp = app.enum('licence_class', ['mcwog', 'mcwg', 'lmv']);
export const licenceKindInApp = app.enum('licence_kind', ['learner_licence', 'driving_licence']);
export const licenceSourceInApp = app.enum('licence_source', ['obtained_via_school', 'external']);
export const licenceStageInApp = app.enum('licence_stage', [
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
]);
export const licenceStatusInApp = app.enum('licence_status', [
  'active',
  'expired',
  'superseded',
  'revoked',
]);
export const membershipStatusInApp = app.enum('membership_status', [
  'invited',
  'active',
  'suspended',
  'removed',
]);
export const notificationChannelInApp = app.enum('notification_channel', [
  'in_app',
  'push',
  'sms',
  'whatsapp',
  'email',
]);
export const notificationStatusInApp = app.enum('notification_status', [
  'queued',
  'sent',
  'delivered',
  'failed',
  'read',
]);
export const notificationTypeInApp = app.enum('notification_type', [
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
]);
export const otpPurposeInApp = app.enum('otp_purpose', [
  'login',
  'verify_phone',
  'verify_email',
  'reset_password',
  'signup',
]);
export const paymentMethodInApp = app.enum('payment_method', [
  'cash',
  'card',
  'upi',
  'bank_transfer',
  'cheque',
  'online_gateway',
]);
export const paymentPlanInApp = app.enum('payment_plan', ['full_upfront', 'split_50_50', 'custom']);
export const paymentStatusInApp = app.enum('payment_status', [
  'pending',
  'completed',
  'failed',
  'refunded',
  'partially_refunded',
]);
export const payrollLineTypeInApp = app.enum('payroll_line_type', [
  'lesson',
  'class_session',
  'test_day_duty',
  'bonus',
  'deduction',
  'fine_recovery',
]);
export const payrollPeriodStatusInApp = app.enum('payroll_period_status', [
  'draft',
  'finalized',
  'paid',
]);
export const practiceAttemptStatusInApp = app.enum('practice_attempt_status', [
  'in_progress',
  'submitted',
  'expired',
]);
export const practiceModeInApp = app.enum('practice_mode', ['mock_ll_test', 'category_practice']);
export const preferredLanguageInApp = app.enum('preferred_language', ['en', 'mr', 'hi']);
export const questionCategoryInApp = app.enum('question_category', [
  'road_signs',
  'traffic_rules',
  'road_safety',
  'vehicle_basics',
  'first_aid_emergency',
]);
export const reportTypeInApp = app.enum('report_type', [
  'owner_dashboard',
  'revenue',
  'dues',
  'fleet_costs',
  'pass_rates',
  'enquiry_conversion',
  'instructor_hours',
]);
export const reservationSourceInApp = app.enum('reservation_source', [
  'lesson',
  'class_session',
  'instructor_leave',
  'vehicle_service',
  'vehicle_incident',
]);
export const rtoTestResultInApp = app.enum('rto_test_result', [
  'scheduled',
  'passed',
  'failed',
  'absent',
  'cancelled',
]);
export const rtoTestTypeInApp = app.enum('rto_test_type', ['ll_online_test', 'dl_driving_test']);
export const serviceStatusInApp = app.enum('service_status', [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
]);
export const serviceTypeInApp = app.enum('service_type', [
  'periodic_service',
  'repair',
  'breakdown_repair',
  'tyre_replacement',
  'battery_replacement',
  'inspection',
  'other',
]);
export const signerRelationInApp = app.enum('signer_relation', ['self', 'guardian']);
export const skillCategoryInApp = app.enum('skill_category', [
  'vehicle_control',
  'manoeuvres',
  'road_awareness',
  'rules_and_signals',
  'safety',
]);
export const skillLevelInApp = app.enum('skill_level', [
  'not_started',
  'introduced',
  'needs_practice',
  'competent',
  'test_ready',
]);
export const storageProviderInApp = app.enum('storage_provider', ['local', 's3']);
export const taxTreatmentInApp = app.enum('tax_treatment', ['taxable', 'exempt', 'pure_agent']);
export const tenantStatusInApp = app.enum('tenant_status', [
  'trialing',
  'active',
  'past_due',
  'suspended',
  'cancelled',
]);
export const timePreferenceInApp = app.enum('time_preference', [
  'early_morning',
  'morning',
  'afternoon',
  'evening',
  'flexible',
]);
export const tokenPurposeInApp = app.enum('token_purpose', [
  'user_invite',
  'agreement_signing',
  'report_share',
]);
export const trafficOffenceTypeInApp = app.enum('traffic_offence_type', [
  'red_light_violation',
  'over_speeding',
  'no_parking',
  'wrong_side_driving',
  'no_helmet',
  'no_seatbelt',
  'mobile_phone_use',
  'lane_violation',
  'other',
]);
export const transmissionTypeInApp = app.enum('transmission_type', ['manual', 'automatic']);
export const userRoleInApp = app.enum('user_role', [
  'owner',
  'manager',
  'office_staff',
  'instructor',
  'learner',
  'guardian',
]);
export const userStatusInApp = app.enum('user_status', [
  'invited',
  'active',
  'suspended',
  'deactivated',
]);
export const vehicleDocumentTypeInApp = app.enum('vehicle_document_type', [
  'registration_certificate',
  'insurance',
  'puc_certificate',
  'fitness_certificate',
  'road_tax',
  'permit',
]);
export const vehicleStatusInApp = app.enum('vehicle_status', [
  'active',
  'in_maintenance',
  'out_of_service',
  'retired',
]);
export const vehicleTypeInApp = app.enum('vehicle_type', ['car', 'scooter', 'simulator']);
export const vehicleUsagePurposeInApp = app.enum('vehicle_usage_purpose', [
  'lesson',
  'rto_test',
  'service_trip',
  'fuel_trip',
  'transfer',
  'other',
]);

export const usersInApp = app.table(
  'users',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    fullName: text('full_name').notNull(),
    // TODO: failed to parse database type 'citext'
    email: unknown('email'),
    phone: varchar({ length: 16 }),
    passwordHash: text('password_hash'),
    status: userStatusInApp().default('invited').notNull(),
    gender: genderInApp(),
    preferredLanguage: preferredLanguageInApp('preferred_language').default('en').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true, mode: 'string' }),
    phoneVerifiedAt: timestamp('phone_verified_at', { withTimezone: true, mode: 'string' }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    uniqueIndex('users_email_uq')
      .using('btree', table.email.asc().nullsLast().op('citext_ops'))
      .where(sql`((deleted_at IS NULL) AND (email IS NOT NULL))`),
    uniqueIndex('users_phone_uq')
      .using('btree', table.phone.asc().nullsLast().op('text_ops'))
      .where(sql`((deleted_at IS NULL) AND (phone IS NOT NULL))`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [table.id],
      name: 'users_created_by_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [table.id],
      name: 'users_updated_by_fkey',
    }),
    pgPolicy('members_of_current_tenant', {
      as: 'permissive',
      for: 'select',
      to: ['app_runtime'],
      using: sql`(EXISTS ( SELECT 1
   FROM tenant_memberships m
  WHERE ((m.user_id = users.id) AND (m.tenant_id = current_tenant_id()) AND (m.status <> 'removed'::membership_status))))`,
    }),
    check('users_check', sql`(email IS NOT NULL) OR (phone IS NOT NULL)`),
    check(
      'users_full_name_check',
      sql`(length(btrim(full_name)) >= 2) AND (length(btrim(full_name)) <= 120)`,
    ),
    check('users_phone_check', sql`(phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text`),
  ],
);

export const filesInApp = app.table(
  'files',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    provider: storageProviderInApp().notNull(),
    bucket: text().notNull(),
    objectKey: text('object_key').notNull(),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    checksumSha256: char('checksum_sha256', { length: 64 }).notNull(),
    uploadedBy: uuid('uploaded_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('files_uploaded_by_fk_idx').using(
      'btree',
      table.uploadedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'files_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.uploadedBy],
      foreignColumns: [usersInApp.id],
      name: 'files_uploaded_by_fkey',
    }),
    unique('files_provider_bucket_object_key_key').on(
      table.tenantId,
      table.provider,
      table.bucket,
      table.objectKey,
    ),
    unique('files_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'files_mime_type_check',
      sql`mime_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text, 'application/pdf'::text])`,
    ),
    check('files_size_bytes_check', sql`(size_bytes >= 1) AND (size_bytes <= 10485760)`),
  ],
);

export const authSessionsInApp = app.table(
  'auth_sessions',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    familyId: uuid('family_id').notNull(),
    userAgent: text('user_agent'),
    ip: inet(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    rotatedAt: timestamp('rotated_at', { withTimezone: true, mode: 'string' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
    revokeReason: text('revoke_reason'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('auth_sessions_user_active_idx')
      .using('btree', table.userId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(revoked_at IS NULL)`),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'auth_sessions_user_id_fkey',
    }).onDelete('cascade'),
    unique('auth_sessions_refresh_token_hash_key').on(table.refreshTokenHash),
  ],
);

export const otpChallengesInApp = app.table(
  'otp_challenges',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    destination: text().notNull(),
    purpose: otpPurposeInApp().notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: smallint().default(0).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'string' }),
    ip: inet(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('otp_challenges_lookup_idx').using(
      'btree',
      table.destination.asc().nullsLast().op('text_ops'),
      table.purpose.asc().nullsLast().op('enum_ops'),
      table.createdAt.desc().nullsFirst().op('enum_ops'),
    ),
    check('otp_challenges_attempts_check', sql`(attempts >= 0) AND (attempts <= 5)`),
  ],
);

export const accessTokensInApp = app.table(
  'access_tokens',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    purpose: tokenPurposeInApp().notNull(),
    tokenHash: text('token_hash').notNull(),
    subjectId: uuid('subject_id').notNull(),
    payload: jsonb().default({}).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    maxUses: integer('max_uses'),
    useCount: integer('use_count').default(0).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'string' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'access_tokens_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'access_tokens_tenant_id_fkey',
    }),
    unique('access_tokens_token_hash_key').on(table.tenantId, table.tokenHash),
    unique('access_tokens_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('access_tokens_max_uses_check', sql`max_uses > 0`),
  ],
);

export const tenantProfileInApp = app.table(
  'tenant_profile',
  {
    tenantId: uuid('tenant_id').primaryKey().notNull(),
    legalName: text('legal_name').notNull(),
    displayName: text('display_name').notNull(),
    gstin: varchar({ length: 15 }),
    stateCode: char('state_code', { length: 2 }).notNull(),
    address: text().notNull(),
    city: text(),
    pincode: char({ length: 6 }),
    phone: varchar({ length: 16 }),
    // TODO: failed to parse database type 'citext'
    email: unknown('email'),
    timezone: text().default('Asia/Kolkata').notNull(),
    brandColour: char('brand_colour', { length: 7 }),
    logoFileId: uuid('logo_file_id'),
    invoicePrefix: varchar('invoice_prefix', { length: 8 }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('tenant_profile_logo_file_id_fk_idx').using(
      'btree',
      table.logoFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.logoFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'tenant_profile_logo_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'tenant_profile_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'tenant_profile_updated_by_fkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('tenant_profile_brand_colour_check', sql`brand_colour ~ '^#[0-9A-Fa-f]{6}$'::text`),
    check(
      'tenant_profile_gstin_check',
      sql`(gstin)::text ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'::text`,
    ),
  ],
);

export const instructorsInApp = app.table(
  'instructors',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    employeeCode: varchar('employee_code', { length: 20 }).notNull(),
    gender: genderInApp().notNull(),
    drivingLicenceNumber: varchar('driving_licence_number', { length: 20 }).notNull(),
    drivingLicenceExpiresOn: date('driving_licence_expires_on').notNull(),
    instructorCertificateNo: varchar('instructor_certificate_no', { length: 30 }),
    employmentType: employmentTypeInApp('employment_type').default('full_time').notNull(),
    status: instructorStatusInApp().default('active').notNull(),
    joinedOn: date('joined_on').notNull(),
    leftOn: date('left_on'),
    bio: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'instructors_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'instructors_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructors_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'instructors_user_id_fkey',
    }),
    unique('instructors_user_id_key').on(table.tenantId, table.userId),
    unique('instructors_employee_code_key').on(table.tenantId, table.employeeCode),
    unique('instructors_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('instructors_check', sql`(left_on IS NULL) OR (left_on >= joined_on)`),
  ],
);

export const instructorPayRatesInApp = app.table(
  'instructor_pay_rates',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    instructorId: uuid('instructor_id').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    hourlyRatePaise: bigint('hourly_rate_paise', { mode: 'number' }).notNull(),
    effectiveFrom: date('effective_from').notNull(),
    effectiveTo: date('effective_to'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('instructor_pay_rates_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_pay_rates_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'instructor_pay_rates_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'instructor_pay_rates_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_pay_rates_updated_by_fkey',
    }),
    unique('instructor_pay_rates_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'instructor_pay_rates_check',
      sql`(effective_to IS NULL) OR (effective_to >= effective_from)`,
    ),
    check('instructor_pay_rates_hourly_rate_paise_check', sql`hourly_rate_paise > 0`),
  ],
);

export const shiftTemplatesInApp = app.table(
  'shift_templates',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 20 }).notNull(),
    name: text().notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'shift_templates_tenant_id_fkey',
    }),
    unique('shift_templates_code_key').on(table.tenantId, table.code),
    unique('shift_templates_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('shift_templates_check', sql`end_time > start_time`),
  ],
);

export const instructorShiftAssignmentsInApp = app.table(
  'instructor_shift_assignments',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    instructorId: uuid('instructor_id').notNull(),
    shiftTemplateId: uuid('shift_template_id').notNull(),
    weekday: smallint().notNull(),
    effectiveFrom: date('effective_from').notNull(),
    effectiveTo: date('effective_to'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('instructor_shift_assignments_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    index('instructor_shift_assignments_shift_template_id_fk_idx').using(
      'btree',
      table.shiftTemplateId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_shift_assignments_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'instructor_shift_assignments_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.shiftTemplateId],
      foreignColumns: [shiftTemplatesInApp.tenantId, shiftTemplatesInApp.id],
      name: 'instructor_shift_assignments_shift_template_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'instructor_shift_assignments_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_shift_assignments_updated_by_fkey',
    }),
    unique('instructor_shift_assignments_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'instructor_shift_assignments_check',
      sql`(effective_to IS NULL) OR (effective_to >= effective_from)`,
    ),
    check('instructor_shift_assignments_weekday_check', sql`(weekday >= 1) AND (weekday <= 7)`),
  ],
);

export const vehicleDocumentsInApp = app.table(
  'vehicle_documents',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    documentType: vehicleDocumentTypeInApp('document_type').notNull(),
    documentNumber: varchar('document_number', { length: 50 }),
    issuer: text(),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    costPaise: bigint('cost_paise', { mode: 'number' }),
    fileId: uuid('file_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('vehicle_documents_expiry_idx').using(
      'btree',
      table.expiresOn.asc().nullsLast().op('date_ops'),
    ),
    index('vehicle_documents_file_id_fk_idx').using(
      'btree',
      table.fileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_documents_vehicle_type_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
      table.documentType.asc().nullsLast().op('uuid_ops'),
      table.expiresOn.desc().nullsFirst().op('date_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_documents_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.fileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'vehicle_documents_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'vehicle_documents_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_documents_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'vehicle_documents_vehicle_id_fkey',
    }),
    unique('vehicle_documents_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'vehicle_documents_check',
      sql`(expires_on IS NULL) OR (issued_on IS NULL) OR (expires_on > issued_on)`,
    ),
    check('vehicle_documents_cost_paise_check', sql`cost_paise >= 0`),
  ],
);

export const vehicleIncidentsInApp = app.table(
  'vehicle_incidents',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    incidentType: incidentTypeInApp('incident_type').notNull(),
    severity: incidentSeverityInApp().default('medium').notNull(),
    status: incidentStatusInApp().default('reported').notNull(),
    reportedBy: uuid('reported_by').notNull(),
    reportedAt: timestamp('reported_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    lessonId: uuid('lesson_id'),
    locationText: text('location_text'),
    latitude: numeric({ precision: 9, scale: 6 }),
    longitude: numeric({ precision: 9, scale: 6 }),
    description: text().notNull(),
    expectedBackAt: timestamp('expected_back_at', { withTimezone: true, mode: 'string' }),
    acknowledgedBy: uuid('acknowledged_by'),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true, mode: 'string' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'string' }),
    resolutionNotes: text('resolution_notes'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('vehicle_incidents_acknowledged_by_fk_idx').using(
      'btree',
      table.acknowledgedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_incidents_lesson_id_fk_idx').using(
      'btree',
      table.lessonId.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_incidents_reported_by_fk_idx').using(
      'btree',
      table.reportedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_incidents_vehicle_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
      table.reportedAt.desc().nullsFirst().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.acknowledgedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_incidents_acknowledged_by_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_incidents_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'vehicle_incidents_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.reportedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_incidents_reported_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'vehicle_incidents_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_incidents_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'vehicle_incidents_vehicle_id_fkey',
    }),
    unique('vehicle_incidents_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('vehicle_incidents_check', sql`(resolved_at IS NULL) OR (resolved_at >= reported_at)`),
    check(
      'vehicle_incidents_latitude_check',
      sql`(latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric)`,
    ),
    check(
      'vehicle_incidents_longitude_check',
      sql`(longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric)`,
    ),
  ],
);

export const vehicleServiceRecordsInApp = app.table(
  'vehicle_service_records',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    serviceType: serviceTypeInApp('service_type').notNull(),
    status: serviceStatusInApp().default('scheduled').notNull(),
    incidentId: uuid('incident_id'),
    scheduledFor: date('scheduled_for'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }),
    odometerKm: integer('odometer_km'),
    vendorName: text('vendor_name'),
    description: text(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    costPaise: bigint('cost_paise', { mode: 'number' }).default(0).notNull(),
    billFileId: uuid('bill_file_id'),
    nextDueOn: date('next_due_on'),
    nextDueOdometerKm: integer('next_due_odometer_km'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('vehicle_service_due_idx')
      .using('btree', table.nextDueOn.asc().nullsLast().op('date_ops'))
      .where(sql`(status = 'completed'::service_status)`),
    index('vehicle_service_records_bill_file_id_fk_idx').using(
      'btree',
      table.billFileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_service_records_incident_id_fk_idx').using(
      'btree',
      table.incidentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_service_records_vehicle_id_fk_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.billFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'vehicle_service_records_bill_file_id_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_service_records_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.incidentId],
      foreignColumns: [vehicleIncidentsInApp.tenantId, vehicleIncidentsInApp.id],
      name: 'vehicle_service_records_incident_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'vehicle_service_records_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_service_records_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'vehicle_service_records_vehicle_id_fkey',
    }),
    unique('vehicle_service_records_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'vehicle_service_records_check',
      sql`(completed_at IS NULL) OR (started_at IS NULL) OR (completed_at >= started_at)`,
    ),
    check(
      'vehicle_service_records_check1',
      sql`(status <> 'completed'::service_status) OR (completed_at IS NOT NULL)`,
    ),
    check('vehicle_service_records_cost_paise_check', sql`cost_paise >= 0`),
    check('vehicle_service_records_next_due_odometer_km_check', sql`next_due_odometer_km >= 0`),
    check('vehicle_service_records_odometer_km_check', sql`odometer_km >= 0`),
  ],
);

export const fuelLogsInApp = app.table(
  'fuel_logs',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    filledAt: timestamp('filled_at', { withTimezone: true, mode: 'string' }).notNull(),
    quantity: numeric({ precision: 8, scale: 2 }).notNull(),
    unit: fuelUnitInApp().default('litre').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    costPaise: bigint('cost_paise', { mode: 'number' }).notNull(),
    odometerKm: integer('odometer_km').notNull(),
    paymentMethod: paymentMethodInApp('payment_method'),
    filledBy: uuid('filled_by').notNull(),
    receiptFileId: uuid('receipt_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('fuel_logs_filled_by_fk_idx').using(
      'btree',
      table.filledBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('fuel_logs_receipt_file_id_fk_idx').using(
      'btree',
      table.receiptFileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('fuel_logs_vehicle_time_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('timestamptz_ops'),
      table.filledAt.desc().nullsFirst().op('timestamptz_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'fuel_logs_created_by_fkey',
    }),
    foreignKey({
      columns: [table.filledBy],
      foreignColumns: [usersInApp.id],
      name: 'fuel_logs_filled_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.receiptFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'fuel_logs_receipt_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'fuel_logs_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'fuel_logs_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'fuel_logs_vehicle_id_fkey',
    }),
    unique('fuel_logs_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('fuel_logs_cost_paise_check', sql`cost_paise > 0`),
    check('fuel_logs_odometer_km_check', sql`odometer_km >= 0`),
    check('fuel_logs_quantity_check', sql`quantity > (0)::numeric`),
  ],
);

export const instructorLeavesInApp = app.table(
  'instructor_leaves',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    instructorId: uuid('instructor_id').notNull(),
    leaveType: leaveTypeInApp('leave_type').notNull(),
    status: leaveStatusInApp().default('pending').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'string' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'string' }).notNull(),
    reason: text(),
    requestedBy: uuid('requested_by').notNull(),
    decidedBy: uuid('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('instructor_leaves_decided_by_fk_idx').using(
      'btree',
      table.decidedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('instructor_leaves_instructor_time_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
      table.startsAt.asc().nullsLast().op('timestamptz_ops'),
    ),
    index('instructor_leaves_requested_by_fk_idx').using(
      'btree',
      table.requestedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_leaves_created_by_fkey',
    }),
    foreignKey({
      columns: [table.decidedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_leaves_decided_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'instructor_leaves_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.requestedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_leaves_requested_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'instructor_leaves_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'instructor_leaves_updated_by_fkey',
    }),
    unique('instructor_leaves_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('instructor_leaves_check', sql`ends_at > starts_at`),
    check(
      'instructor_leaves_check1',
      sql`(status = ANY (ARRAY['approved'::leave_status, 'rejected'::leave_status])) = (decided_at IS NOT NULL)`,
    ),
  ],
);

export const vehiclesInApp = app.table(
  'vehicles',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    displayName: varchar('display_name', { length: 30 }).notNull(),
    vehicleType: vehicleTypeInApp('vehicle_type').notNull(),
    registrationNumber: varchar('registration_number', { length: 12 }),
    make: text(),
    model: text(),
    manufactureYear: smallint('manufacture_year'),
    colour: text(),
    fuelType: fuelTypeInApp('fuel_type').notNull(),
    transmission: transmissionTypeInApp(),
    isDualControl: boolean('is_dual_control').default(false).notNull(),
    status: vehicleStatusInApp().default('active').notNull(),
    odometerKm: integer('odometer_km').default(0).notNull(),
    purchasedOn: date('purchased_on'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    purchasePricePaise: bigint('purchase_price_paise', { mode: 'number' }),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    uniqueIndex('vehicles_registration_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.registrationNumber.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`((deleted_at IS NULL) AND (registration_number IS NOT NULL))`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicles_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'vehicles_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicles_updated_by_fkey',
    }),
    unique('vehicles_display_name_key').on(table.tenantId, table.displayName),
    unique('vehicles_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'vehicles_check',
      sql`(vehicle_type = 'simulator'::vehicle_type) OR (registration_number IS NOT NULL)`,
    ),
    check('vehicles_check1', sql`(vehicle_type <> 'car'::vehicle_type) OR is_dual_control`),
    check(
      'vehicles_manufacture_year_check',
      sql`(manufacture_year >= 1990) AND (manufacture_year <= 2100)`,
    ),
    check('vehicles_odometer_km_check', sql`odometer_km >= 0`),
    check('vehicles_purchase_price_paise_check', sql`purchase_price_paise >= 0`),
    check(
      'vehicles_registration_number_check',
      sql`(registration_number)::text ~ '^[A-Z0-9]{6,12}$'::text`,
    ),
  ],
);

export const enquiryActivitiesInApp = app.table(
  'enquiry_activities',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    enquiryId: uuid('enquiry_id').notNull(),
    activityType: enquiryActivityTypeInApp('activity_type').notNull(),
    notes: text(),
    fromStatus: enquiryStatusInApp('from_status'),
    toStatus: enquiryStatusInApp('to_status'),
    nextFollowUpAt: timestamp('next_follow_up_at', { withTimezone: true, mode: 'string' }),
    performedBy: uuid('performed_by').notNull(),
    performedAt: timestamp('performed_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('enquiry_activities_enquiry_idx').using(
      'btree',
      table.enquiryId.asc().nullsLast().op('uuid_ops'),
      table.performedAt.desc().nullsFirst().op('uuid_ops'),
    ),
    index('enquiry_activities_performed_by_fk_idx').using(
      'btree',
      table.performedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.enquiryId],
      foreignColumns: [enquiriesInApp.tenantId, enquiriesInApp.id],
      name: 'enquiry_activities_enquiry_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.performedBy],
      foreignColumns: [usersInApp.id],
      name: 'enquiry_activities_performed_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enquiry_activities_tenant_id_fkey',
    }),
    unique('enquiry_activities_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const enquiriesInApp = app.table(
  'enquiries',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 24 }),
    fullName: text('full_name').notNull(),
    phone: varchar({ length: 16 }).notNull(),
    altPhone: varchar('alt_phone', { length: 16 }),
    // TODO: failed to parse database type 'citext'
    email: unknown('email'),
    source: enquirySourceInApp().notNull(),
    status: enquiryStatusInApp().default('new').notNull(),
    interestedCourseId: uuid('interested_course_id'),
    vehicleTypeInterest: vehicleTypeInApp('vehicle_type_interest'),
    hasLearnerLicence: boolean('has_learner_licence'),
    hasDrivingLicence: boolean('has_driving_licence'),
    dateOfBirth: date('date_of_birth'),
    preferredTime: timePreferenceInApp('preferred_time'),
    preferredInstructorGender: genderPreferenceInApp('preferred_instructor_gender')
      .default('any')
      .notNull(),
    pickupRequired: boolean('pickup_required').default(false).notNull(),
    pickupAddressText: text('pickup_address_text'),
    pickupLatitude: numeric('pickup_latitude', { precision: 9, scale: 6 }),
    pickupLongitude: numeric('pickup_longitude', { precision: 9, scale: 6 }),
    enquirerName: text('enquirer_name'),
    enquirerRelationship: guardianRelationshipInApp('enquirer_relationship'),
    assignedTo: uuid('assigned_to'),
    nextFollowUpAt: timestamp('next_follow_up_at', { withTimezone: true, mode: 'string' }),
    lostReason: enquiryLostReasonInApp('lost_reason'),
    lostNotes: text('lost_notes'),
    learnerId: uuid('learner_id'),
    convertedAt: timestamp('converted_at', { withTimezone: true, mode: 'string' }),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('enquiries_assigned_to_fk_idx').using(
      'btree',
      table.assignedTo.asc().nullsLast().op('uuid_ops'),
    ),
    index('enquiries_interested_course_id_fk_idx').using(
      'btree',
      table.interestedCourseId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enquiries_learner_id_fk_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enquiries_name_trgm').using('gin', table.fullName.asc().nullsLast().op('gin_trgm_ops')),
    index('enquiries_phone_trgm').using('gin', table.phone.asc().nullsLast().op('gin_trgm_ops')),
    index('enquiries_status_followup_idx').using(
      'btree',
      table.status.asc().nullsLast().op('enum_ops'),
      table.nextFollowUpAt.asc().nullsLast().op('enum_ops'),
    ),
    foreignKey({
      columns: [table.assignedTo],
      foreignColumns: [usersInApp.id],
      name: 'enquiries_assigned_to_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'enquiries_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.interestedCourseId],
      foreignColumns: [coursesInApp.tenantId, coursesInApp.id],
      name: 'enquiries_interested_course_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'enquiries_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enquiries_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'enquiries_updated_by_fkey',
    }),
    unique('enquiries_tenant_id_id_key').on(table.tenantId, table.id),
    unique('enquiries_code_key').on(table.tenantId, table.code),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('enquiries_check', sql`(status = 'lost'::enquiry_status) = (lost_reason IS NOT NULL)`),
    check(
      'enquiries_check1',
      sql`(status = 'converted'::enquiry_status) = (converted_at IS NOT NULL)`,
    ),
    check('enquiries_code_present', sql`code IS NOT NULL`),
    check('enquiries_phone_check', sql`(phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text`),
    check(
      'enquiries_vehicle_type_interest_check',
      sql`vehicle_type_interest <> 'simulator'::vehicle_type`,
    ),
  ],
);

export const learnersInApp = app.table(
  'learners',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 24 }),
    userId: uuid('user_id'),
    fullName: text('full_name').notNull(),
    dateOfBirth: date('date_of_birth'),
    gender: genderInApp(),
    phone: varchar({ length: 16 }).notNull(),
    altPhone: varchar('alt_phone', { length: 16 }),
    // TODO: failed to parse database type 'citext'
    email: unknown('email'),
    preferredLanguage: preferredLanguageInApp('preferred_language').default('en').notNull(),
    preferredInstructorGender: genderPreferenceInApp('preferred_instructor_gender')
      .default('any')
      .notNull(),
    preferredTransmission: transmissionTypeInApp('preferred_transmission'),
    emergencyContactName: text('emergency_contact_name'),
    emergencyContactPhone: varchar('emergency_contact_phone', { length: 16 }),
    status: learnerStatusInApp().default('prospect').notNull(),
    sourceEnquiryId: uuid('source_enquiry_id'),
    dataConsentAt: timestamp('data_consent_at', { withTimezone: true, mode: 'string' }),
    marketingConsent: boolean('marketing_consent').default(false).notNull(),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('learners_name_trgm')
      .using('gin', table.fullName.asc().nullsLast().op('gin_trgm_ops'))
      .where(sql`(deleted_at IS NULL)`),
    index('learners_phone_trgm')
      .using('gin', table.phone.asc().nullsLast().op('gin_trgm_ops'))
      .where(sql`(deleted_at IS NULL)`),
    index('learners_source_enquiry_id_fk_idx').using(
      'btree',
      table.sourceEnquiryId.asc().nullsLast().op('uuid_ops'),
    ),
    index('learners_status_idx')
      .using('btree', table.status.asc().nullsLast().op('enum_ops'))
      .where(sql`(deleted_at IS NULL)`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'learners_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.sourceEnquiryId],
      foreignColumns: [enquiriesInApp.tenantId, enquiriesInApp.id],
      name: 'learners_source_enquiry_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'learners_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'learners_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'learners_user_id_fkey',
    }),
    unique('learners_user_id_key').on(table.tenantId, table.userId),
    unique('learners_tenant_id_id_key').on(table.tenantId, table.id),
    unique('learners_code_key').on(table.tenantId, table.code),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('learners_code_present', sql`code IS NOT NULL`),
    check('learners_phone_check', sql`(phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text`),
  ],
);

export const vehicleUsageLogsInApp = app.table(
  'vehicle_usage_logs',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    driverUserId: uuid('driver_user_id').notNull(),
    purpose: vehicleUsagePurposeInApp().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'string' }),
    startOdometerKm: integer('start_odometer_km'),
    endOdometerKm: integer('end_odometer_km'),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('vehicle_usage_logs_driver_user_id_fk_idx').using(
      'btree',
      table.driverUserId.asc().nullsLast().op('uuid_ops'),
    ),
    index('vehicle_usage_logs_vehicle_id_fk_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_usage_logs_created_by_fkey',
    }),
    foreignKey({
      columns: [table.driverUserId],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_usage_logs_driver_user_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'vehicle_usage_logs_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'vehicle_usage_logs_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'vehicle_usage_logs_vehicle_id_fkey',
    }),
    unique('vehicle_usage_logs_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('vehicle_usage_logs_check', sql`(ended_at IS NULL) OR (ended_at > started_at)`),
    check('vehicle_usage_logs_check1', sql`end_odometer_km >= start_odometer_km`),
    check('vehicle_usage_logs_start_odometer_km_check', sql`start_odometer_km >= 0`),
  ],
);

export const trafficFinesInApp = app.table(
  'traffic_fines',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    challanNumber: varchar('challan_number', { length: 40 }).notNull(),
    offenceType: trafficOffenceTypeInApp('offence_type').notNull(),
    offenceAt: timestamp('offence_at', { withTimezone: true, mode: 'string' }).notNull(),
    locationText: text('location_text'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    dueOn: date('due_on'),
    status: fineStatusInApp().default('received').notNull(),
    liability: fineLiabilityInApp().default('undetermined').notNull(),
    lessonId: uuid('lesson_id'),
    usageLogId: uuid('usage_log_id'),
    attributedInstructorId: uuid('attributed_instructor_id'),
    attributedLearnerId: uuid('attributed_learner_id'),
    attributedUserId: uuid('attributed_user_id'),
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'string' }),
    recoveryInvoiceLineId: uuid('recovery_invoice_line_id'),
    evidenceFileId: uuid('evidence_file_id'),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('traffic_fines_attributed_instructor_id_fk_idx').using(
      'btree',
      table.attributedInstructorId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_attributed_learner_id_fk_idx').using(
      'btree',
      table.attributedLearnerId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_attributed_user_id_fk_idx').using(
      'btree',
      table.attributedUserId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_evidence_file_id_fk_idx').using(
      'btree',
      table.evidenceFileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_lesson_id_fk_idx').using(
      'btree',
      table.lessonId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_recovery_invoice_line_id_fk_idx').using(
      'btree',
      table.recoveryInvoiceLineId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_usage_log_id_fk_idx').using(
      'btree',
      table.usageLogId.asc().nullsLast().op('uuid_ops'),
    ),
    index('traffic_fines_vehicle_time_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('timestamptz_ops'),
      table.offenceAt.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.attributedInstructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'traffic_fines_attributed_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.attributedLearnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'traffic_fines_attributed_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.attributedUserId],
      foreignColumns: [usersInApp.id],
      name: 'traffic_fines_attributed_user_id_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'traffic_fines_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.evidenceFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'traffic_fines_evidence_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'traffic_fines_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.recoveryInvoiceLineId],
      foreignColumns: [invoiceLinesInApp.tenantId, invoiceLinesInApp.id],
      name: 'traffic_fines_recovery_invoice_line_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'traffic_fines_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'traffic_fines_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.usageLogId],
      foreignColumns: [vehicleUsageLogsInApp.tenantId, vehicleUsageLogsInApp.id],
      name: 'traffic_fines_usage_log_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'traffic_fines_vehicle_id_fkey',
    }),
    unique('traffic_fines_challan_number_key').on(table.tenantId, table.challanNumber),
    unique('traffic_fines_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('traffic_fines_amount_paise_check', sql`amount_paise > 0`),
    check('traffic_fines_check', sql`(status <> 'paid'::fine_status) OR (paid_at IS NOT NULL)`),
  ],
);

export const learnerAddressesInApp = app.table(
  'learner_addresses',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    label: addressLabelInApp().default('home').notNull(),
    line1: text().notNull(),
    line2: text(),
    landmark: text(),
    locality: text(),
    city: text().default('Pune').notNull(),
    state: text().default('Maharashtra').notNull(),
    pincode: char({ length: 6 }).notNull(),
    latitude: numeric({ precision: 9, scale: 6 }),
    longitude: numeric({ precision: 9, scale: 6 }),
    isDefaultPickup: boolean('is_default_pickup').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    uniqueIndex('learner_addresses_one_default_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.learnerId.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`is_default_pickup`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'learner_addresses_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'learner_addresses_learner_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'learner_addresses_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'learner_addresses_updated_by_fkey',
    }),
    unique('learner_addresses_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('learner_addresses_pincode_check', sql`pincode ~ '^[1-9][0-9]{5}$'::text`),
  ],
);

export const guardiansInApp = app.table(
  'guardians',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id'),
    fullName: text('full_name').notNull(),
    phone: varchar({ length: 16 }).notNull(),
    // TODO: failed to parse database type 'citext'
    email: unknown('email'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    uniqueIndex('guardians_phone_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('text_ops'),
        table.phone.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(deleted_at IS NULL)`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'guardians_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'guardians_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'guardians_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'guardians_user_id_fkey',
    }),
    unique('guardians_user_id_key').on(table.tenantId, table.userId),
    unique('guardians_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('guardians_phone_check', sql`(phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text`),
  ],
);

export const learnerDocumentsInApp = app.table(
  'learner_documents',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    documentType: documentTypeInApp('document_type').notNull(),
    fileId: uuid('file_id').notNull(),
    documentNumberMasked: varchar('document_number_masked', { length: 20 }),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    status: documentStatusInApp().default('pending_review').notNull(),
    verifiedBy: uuid('verified_by'),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'string' }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('learner_documents_file_id_fk_idx').using(
      'btree',
      table.fileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('learner_documents_learner_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
      table.documentType.asc().nullsLast().op('uuid_ops'),
    ),
    index('learner_documents_verified_by_fk_idx').using(
      'btree',
      table.verifiedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'learner_documents_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.fileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'learner_documents_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'learner_documents_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'learner_documents_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'learner_documents_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.verifiedBy],
      foreignColumns: [usersInApp.id],
      name: 'learner_documents_verified_by_fkey',
    }),
    unique('learner_documents_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'learner_documents_check',
      sql`(status = 'rejected'::document_status) = (rejection_reason IS NOT NULL)`,
    ),
    check(
      'learner_documents_check1',
      sql`(status <> 'verified'::document_status) OR (verified_at IS NOT NULL)`,
    ),
  ],
);

export const coursesInApp = app.table(
  'courses',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 30 }).notNull(),
    name: text().notNull(),
    description: text(),
    vehicleType: vehicleTypeInApp('vehicle_type').notNull(),
    licenceClass: licenceClassInApp('licence_class'),
    pricingModel: coursePricingModelInApp('pricing_model').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    pricePaise: bigint('price_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    extraLessonPricePaise: bigint('extra_lesson_price_paise', { mode: 'number' }),
    lessonDurationMinutes: smallint('lesson_duration_minutes').notNull(),
    validityDays: smallint('validity_days'),
    minAgeYears: smallint('min_age_years').default(18).notNull(),
    requiresDrivingLicence: boolean('requires_driving_licence').default(false).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: smallint('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'courses_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'courses_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'courses_updated_by_fkey',
    }),
    unique('courses_code_key').on(table.tenantId, table.code),
    unique('courses_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'courses_check',
      sql`(pricing_model = 'per_session'::course_pricing_model) OR (extra_lesson_price_paise IS NOT NULL)`,
    ),
    check('courses_extra_lesson_price_paise_check', sql`extra_lesson_price_paise >= 0`),
    check(
      'courses_lesson_duration_minutes_check',
      sql`lesson_duration_minutes = ANY (ARRAY[30, 45, 60, 90])`,
    ),
    check('courses_min_age_years_check', sql`(min_age_years >= 16) AND (min_age_years <= 21)`),
    check('courses_price_paise_check', sql`price_paise >= 0`),
    check('courses_validity_days_check', sql`validity_days > 0`),
    check('courses_vehicle_type_check', sql`vehicle_type <> 'simulator'::vehicle_type`),
  ],
);

export const coursePriceHistoryInApp = app.table(
  'course_price_history',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    courseId: uuid('course_id').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    pricePaise: bigint('price_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    extraLessonPricePaise: bigint('extra_lesson_price_paise', { mode: 'number' }),
    pricesIncludeGst: boolean('prices_include_gst').notNull(),
    effectiveFrom: timestamp('effective_from', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    changeReason: text('change_reason'),
    changedBy: uuid('changed_by').notNull(),
  },
  (table) => [
    index('course_price_history_changed_by_fk_idx').using(
      'btree',
      table.changedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.changedBy],
      foreignColumns: [usersInApp.id],
      name: 'course_price_history_changed_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.courseId],
      foreignColumns: [coursesInApp.tenantId, coursesInApp.id],
      name: 'course_price_history_course_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'course_price_history_tenant_id_fkey',
    }),
    unique('course_price_history_course_id_effective_from_key').on(
      table.tenantId,
      table.courseId,
      table.effectiveFrom,
    ),
    unique('course_price_history_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'course_price_history_extra_lesson_price_paise_check',
      sql`extra_lesson_price_paise >= 0`,
    ),
    check('course_price_history_price_paise_check', sql`price_paise >= 0`),
  ],
);

export const enrollmentEntitlementsInApp = app.table(
  'enrollment_entitlements',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    enrollmentId: uuid('enrollment_id').notNull(),
    componentType: courseComponentTypeInApp('component_type').notNull(),
    quantityTotal: smallint('quantity_total'),
    durationMinutes: smallint('duration_minutes'),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'enrollment_entitlements_enrollment_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enrollment_entitlements_tenant_id_fkey',
    }),
    unique('enrollment_entitlements_enrollment_id_component_type_key').on(
      table.tenantId,
      table.enrollmentId,
      table.componentType,
    ),
    unique('enrollment_entitlements_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('enrollment_entitlements_quantity_total_check', sql`quantity_total >= 0`),
  ],
);

export const enrollmentAgreementsInApp = app.table(
  'enrollment_agreements',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    enrollmentId: uuid('enrollment_id').notNull(),
    templateVersion: varchar('template_version', { length: 20 }).notNull(),
    contentSha256: char('content_sha256', { length: 64 }).notNull(),
    status: agreementStatusInApp().default('pending').notNull(),
    signerName: text('signer_name'),
    signerRelation: signerRelationInApp('signer_relation'),
    guardianId: uuid('guardian_id'),
    signatureFileId: uuid('signature_file_id'),
    signedPdfFileId: uuid('signed_pdf_file_id'),
    signedAt: timestamp('signed_at', { withTimezone: true, mode: 'string' }),
    signerIp: inet('signer_ip'),
    signerUserAgent: text('signer_user_agent'),
    otpVerified: boolean('otp_verified').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('enrollment_agreements_guardian_id_fk_idx').using(
      'btree',
      table.guardianId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollment_agreements_signature_file_id_fk_idx').using(
      'btree',
      table.signatureFileId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollment_agreements_signed_pdf_file_id_fk_idx').using(
      'btree',
      table.signedPdfFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollment_agreements_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'enrollment_agreements_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.guardianId],
      foreignColumns: [guardiansInApp.tenantId, guardiansInApp.id],
      name: 'enrollment_agreements_guardian_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.signatureFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'enrollment_agreements_signature_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.signedPdfFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'enrollment_agreements_signed_pdf_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enrollment_agreements_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollment_agreements_updated_by_fkey',
    }),
    unique('enrollment_agreements_enrollment_id_key').on(table.tenantId, table.enrollmentId),
    unique('enrollment_agreements_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'enrollment_agreements_check',
      sql`(status <> 'signed'::agreement_status) OR ((signed_at IS NOT NULL) AND (signature_file_id IS NOT NULL) AND (signer_name IS NOT NULL))`,
    ),
    check(
      'enrollment_agreements_check1',
      sql`(signer_relation IS DISTINCT FROM 'guardian'::signer_relation) OR (guardian_id IS NOT NULL)`,
    ),
  ],
);

export const enrollmentInstallmentsInApp = app.table(
  'enrollment_installments',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    enrollmentId: uuid('enrollment_id').notNull(),
    sequenceNo: smallint('sequence_no').notNull(),
    label: text().notNull(),
    dueTrigger: installmentTriggerInApp('due_trigger').notNull(),
    dueDate: date('due_date'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    status: installmentStatusInApp().default('upcoming').notNull(),
    invoiceId: uuid('invoice_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('enrollment_installments_invoice_id_fk_idx').using(
      'btree',
      table.invoiceId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollment_installments_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'enrollment_installments_enrollment_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.invoiceId],
      foreignColumns: [invoicesInApp.tenantId, invoicesInApp.id],
      name: 'enrollment_installments_invoice_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enrollment_installments_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollment_installments_updated_by_fkey',
    }),
    unique('enrollment_installments_enrollment_id_sequence_no_key').on(
      table.tenantId,
      table.enrollmentId,
      table.sequenceNo,
    ),
    unique('enrollment_installments_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('enrollment_installments_amount_paise_check', sql`amount_paise > 0`),
    check(
      'enrollment_installments_check',
      sql`(due_trigger <> 'fixed_date'::installment_trigger) OR (due_date IS NOT NULL)`,
    ),
    check('enrollment_installments_sequence_no_check', sql`sequence_no > 0`),
  ],
);

export const lessonsInApp = app.table(
  'lessons',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    lessonType: lessonTypeInApp('lesson_type').notNull(),
    status: lessonStatusInApp().default('scheduled').notNull(),
    learnerId: uuid('learner_id').notNull(),
    enrollmentId: uuid('enrollment_id'),
    enquiryId: uuid('enquiry_id'),
    rtoTestId: uuid('rto_test_id'),
    instructorId: uuid('instructor_id').notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'string' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'string' }).notNull(),
    // TODO: failed to parse database type 'tstzrange'
    during: unknown('during').generatedAlwaysAs(sql`tstzrange(starts_at, ends_at, '[)'::text)`),
    pickupRequired: boolean('pickup_required').default(false).notNull(),
    pickupAddressId: uuid('pickup_address_id'),
    billingStatus: lessonBillingStatusInApp('billing_status').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    unitPricePaise: bigint('unit_price_paise', { mode: 'number' }),
    consumptionWaived: boolean('consumption_waived').default(false).notNull(),
    bookingChannel: bookingChannelInApp('booking_channel').notNull(),
    bookedBy: uuid('booked_by'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true, mode: 'string' }),
    cancelledBy: uuid('cancelled_by'),
    cancellationActor: cancellationActorInApp('cancellation_actor'),
    cancellationReason: cancellationReasonInApp('cancellation_reason'),
    cancellationNote: text('cancellation_note'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }),
    startOdometerKm: integer('start_odometer_km'),
    endOdometerKm: integer('end_odometer_km'),
    version: integer().default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('lessons_booked_by_fk_idx').using(
      'btree',
      table.bookedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_cancelled_by_fk_idx').using(
      'btree',
      table.cancelledBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_enquiry_id_fk_idx').using(
      'btree',
      table.enquiryId.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_enrollment_idx')
      .using('btree', table.enrollmentId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(enrollment_id IS NOT NULL)`),
    index('lessons_instructor_time_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
      table.startsAt.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_learner_time_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('timestamptz_ops'),
      table.startsAt.asc().nullsLast().op('timestamptz_ops'),
    ),
    index('lessons_pickup_address_id_fk_idx').using(
      'btree',
      table.pickupAddressId.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_rto_test_id_fk_idx').using(
      'btree',
      table.rtoTestId.asc().nullsLast().op('uuid_ops'),
    ),
    index('lessons_upcoming_idx')
      .using('btree', table.startsAt.asc().nullsLast().op('timestamptz_ops'))
      .where(sql`(status = 'scheduled'::lesson_status)`),
    index('lessons_vehicle_during_gist').using(
      'gist',
      table.vehicleId.asc().nullsLast().op('range_ops'),
      table.during.asc().nullsLast().op('range_ops'),
    ),
    index('lessons_vehicle_time_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
      table.startsAt.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.bookedBy],
      foreignColumns: [usersInApp.id],
      name: 'lessons_booked_by_fkey',
    }),
    foreignKey({
      columns: [table.cancelledBy],
      foreignColumns: [usersInApp.id],
      name: 'lessons_cancelled_by_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'lessons_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enquiryId],
      foreignColumns: [enquiriesInApp.tenantId, enquiriesInApp.id],
      name: 'lessons_enquiry_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'lessons_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'lessons_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'lessons_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.pickupAddressId],
      foreignColumns: [learnerAddressesInApp.tenantId, learnerAddressesInApp.id],
      name: 'lessons_pickup_address_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.rtoTestId],
      foreignColumns: [rtoTestsInApp.tenantId, rtoTestsInApp.id],
      name: 'lessons_rto_test_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'lessons_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'lessons_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'lessons_vehicle_id_fkey',
    }),
    unique('lessons_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'lessons_check',
      sql`(ends_at > starts_at) AND ((ends_at - starts_at) <= '03:00:00'::interval)`,
    ),
    check('lessons_check1', sql`(lesson_type = 'trial'::lesson_type) = (enrollment_id IS NULL)`),
    check(
      'lessons_check2',
      sql`(lesson_type = 'test_day'::lesson_type) = (rto_test_id IS NOT NULL)`,
    ),
    check('lessons_check3', sql`(NOT pickup_required) OR (pickup_address_id IS NOT NULL)`),
    check(
      'lessons_check4',
      sql`(status = ANY (ARRAY['cancelled'::lesson_status, 'late_cancelled'::lesson_status])) = ((cancelled_at IS NOT NULL) AND (cancellation_actor IS NOT NULL))`,
    ),
    check(
      'lessons_check5',
      sql`(status <> 'late_cancelled'::lesson_status) OR (cancellation_actor = ANY (ARRAY['learner'::cancellation_actor, 'guardian'::cancellation_actor]))`,
    ),
    check(
      'lessons_check6',
      sql`(status <> 'completed'::lesson_status) OR (completed_at IS NOT NULL)`,
    ),
    check(
      'lessons_check7',
      sql`(billing_status <> 'billable'::lesson_billing_status) OR (unit_price_paise IS NOT NULL)`,
    ),
    check(
      'lessons_check8',
      sql`(end_odometer_km IS NULL) OR (end_odometer_km >= start_odometer_km)`,
    ),
    check('lessons_start_odometer_km_check', sql`start_odometer_km >= 0`),
    check('lessons_unit_price_paise_check', sql`unit_price_paise >= 0`),
  ],
);

export const enrollmentsInApp = app.table(
  'enrollments',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 24 }),
    learnerId: uuid('learner_id').notNull(),
    courseId: uuid('course_id').notNull(),
    status: enrollmentStatusInApp().default('draft').notNull(),
    sourceEnquiryId: uuid('source_enquiry_id'),
    trialLessonId: uuid('trial_lesson_id'),
    primaryInstructorId: uuid('primary_instructor_id'),
    primaryVehicleId: uuid('primary_vehicle_id'),
    pickupAddressId: uuid('pickup_address_id'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    listPricePaise: bigint('list_price_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    discountPaise: bigint('discount_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    netPricePaise: bigint('net_price_paise', { mode: 'number' }).generatedAlwaysAs(
      sql`(list_price_paise - discount_paise)`,
    ),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    extraLessonPricePaise: bigint('extra_lesson_price_paise', { mode: 'number' }),
    discountReason: text('discount_reason'),
    paymentPlan: paymentPlanInApp('payment_plan').default('split_50_50').notNull(),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true, mode: 'string' }),
    startsOn: date('starts_on'),
    validUntil: date('valid_until'),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'string' }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true, mode: 'string' }),
    cancellationReason: text('cancellation_reason'),
    version: integer().default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('enrollments_course_id_fk_idx').using(
      'btree',
      table.courseId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollments_learner_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    uniqueIndex('enrollments_one_open_per_course_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.learnerId.asc().nullsLast().op('uuid_ops'),
        table.courseId.asc().nullsLast().op('uuid_ops'),
      )
      .where(
        sql`(status = ANY (ARRAY['draft'::enrollment_status, 'active'::enrollment_status, 'on_hold'::enrollment_status]))`,
      ),
    index('enrollments_pickup_address_id_fk_idx').using(
      'btree',
      table.pickupAddressId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollments_primary_instructor_id_fk_idx').using(
      'btree',
      table.primaryInstructorId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollments_primary_vehicle_id_fk_idx').using(
      'btree',
      table.primaryVehicleId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollments_source_enquiry_id_fk_idx').using(
      'btree',
      table.sourceEnquiryId.asc().nullsLast().op('uuid_ops'),
    ),
    index('enrollments_trial_lesson_id_fk_idx').using(
      'btree',
      table.trialLessonId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.courseId],
      foreignColumns: [coursesInApp.tenantId, coursesInApp.id],
      name: 'enrollments_course_id_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollments_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'enrollments_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.pickupAddressId],
      foreignColumns: [learnerAddressesInApp.tenantId, learnerAddressesInApp.id],
      name: 'enrollments_pickup_address_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.primaryInstructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'enrollments_primary_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.primaryVehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'enrollments_primary_vehicle_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.sourceEnquiryId],
      foreignColumns: [enquiriesInApp.tenantId, enquiriesInApp.id],
      name: 'enrollments_source_enquiry_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'enrollments_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.trialLessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'enrollments_trial_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'enrollments_updated_by_fkey',
    }),
    unique('enrollments_tenant_id_id_key').on(table.tenantId, table.id),
    unique('enrollments_code_key').on(table.tenantId, table.code),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('enrollments_check', sql`discount_paise <= list_price_paise`),
    check('enrollments_check1', sql`(discount_paise = 0) OR (discount_reason IS NOT NULL)`),
    check(
      'enrollments_check2',
      sql`(status = 'draft'::enrollment_status) OR (enrolled_at IS NOT NULL)`,
    ),
    check(
      'enrollments_check3',
      sql`(status = 'cancelled'::enrollment_status) = (cancelled_at IS NOT NULL)`,
    ),
    check('enrollments_code_present', sql`code IS NOT NULL`),
    check('enrollments_discount_paise_check', sql`discount_paise >= 0`),
    check('enrollments_extra_lesson_price_paise_check', sql`extra_lesson_price_paise >= 0`),
    check('enrollments_list_price_paise_check', sql`list_price_paise >= 0`),
  ],
);

export const courseComponentsInApp = app.table(
  'course_components',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    courseId: uuid('course_id').notNull(),
    componentType: courseComponentTypeInApp('component_type').notNull(),
    quantity: smallint(),
    durationMinutes: smallint('duration_minutes'),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId, table.courseId],
      foreignColumns: [coursesInApp.tenantId, coursesInApp.id],
      name: 'course_components_course_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'course_components_tenant_id_fkey',
    }),
    unique('course_components_course_id_component_type_key').on(
      table.tenantId,
      table.courseId,
      table.componentType,
    ),
    unique('course_components_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('course_components_duration_minutes_check', sql`duration_minutes > 0`),
    check('course_components_quantity_check', sql`quantity > 0`),
  ],
);

export const resourceReservationsInApp = app.table(
  'resource_reservations',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    instructorId: uuid('instructor_id'),
    vehicleId: uuid('vehicle_id'),
    learnerId: uuid('learner_id'),
    // TODO: failed to parse database type 'tstzrange'
    during: unknown('during').notNull(),
    source: reservationSourceInApp().notNull(),
    lessonId: uuid('lesson_id'),
    classSessionId: uuid('class_session_id'),
    instructorLeaveId: uuid('instructor_leave_id'),
    vehicleServiceId: uuid('vehicle_service_id'),
    vehicleIncidentId: uuid('vehicle_incident_id'),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('resource_reservations_class_session_id_fk_idx').using(
      'btree',
      table.classSessionId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_during_gist')
      .using('gist', table.during.asc().nullsLast().op('range_ops'))
      .where(sql`is_active`),
    index('resource_reservations_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_instructor_leave_id_fk_idx').using(
      'btree',
      table.instructorLeaveId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_learner_id_fk_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_lesson_idx')
      .using('btree', table.lessonId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(lesson_id IS NOT NULL)`),
    index('resource_reservations_vehicle_id_fk_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_vehicle_incident_id_fk_idx').using(
      'btree',
      table.vehicleIncidentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('resource_reservations_vehicle_service_id_fk_idx').using(
      'btree',
      table.vehicleServiceId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.classSessionId],
      foreignColumns: [classSessionsInApp.tenantId, classSessionsInApp.id],
      name: 'resource_reservations_class_session_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'resource_reservations_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorLeaveId],
      foreignColumns: [instructorLeavesInApp.tenantId, instructorLeavesInApp.id],
      name: 'resource_reservations_instructor_leave_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'resource_reservations_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'resource_reservations_lesson_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'resource_reservations_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'resource_reservations_vehicle_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleIncidentId],
      foreignColumns: [vehicleIncidentsInApp.tenantId, vehicleIncidentsInApp.id],
      name: 'resource_reservations_vehicle_incident_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.vehicleServiceId],
      foreignColumns: [vehicleServiceRecordsInApp.tenantId, vehicleServiceRecordsInApp.id],
      name: 'resource_reservations_vehicle_service_id_fkey',
    }).onDelete('cascade'),
    unique('resource_reservations_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'resource_reservations_check',
      sql`num_nonnulls(instructor_id, vehicle_id, learner_id) = 1`,
    ),
    check(
      'resource_reservations_check1',
      sql`num_nonnulls(lesson_id, class_session_id, instructor_leave_id, vehicle_service_id, vehicle_incident_id) = 1`,
    ),
    check(
      'resource_reservations_check2',
      sql`(source = 'lesson'::reservation_source) = (lesson_id IS NOT NULL)`,
    ),
    check(
      'resource_reservations_check3',
      sql`(source = 'class_session'::reservation_source) = (class_session_id IS NOT NULL)`,
    ),
    check(
      'resource_reservations_check4',
      sql`(source = 'instructor_leave'::reservation_source) = (instructor_leave_id IS NOT NULL)`,
    ),
    check(
      'resource_reservations_check5',
      sql`(source = 'vehicle_service'::reservation_source) = (vehicle_service_id IS NOT NULL)`,
    ),
    check(
      'resource_reservations_check6',
      sql`(source = 'vehicle_incident'::reservation_source) = (vehicle_incident_id IS NOT NULL)`,
    ),
    check(
      'resource_reservations_check7',
      sql`(NOT upper_inf(during)) OR (source = ANY (ARRAY['instructor_leave'::reservation_source, 'vehicle_service'::reservation_source, 'vehicle_incident'::reservation_source]))`,
    ),
    check(
      'resource_reservations_during_check',
      sql`(NOT isempty(during)) AND (NOT lower_inf(during))`,
    ),
  ],
);

export const lessonEventsInApp = app.table(
  'lesson_events',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    lessonId: uuid('lesson_id').notNull(),
    eventType: lessonEventTypeInApp('event_type').notNull(),
    actorUserId: uuid('actor_user_id'),
    fromValue: jsonb('from_value'),
    toValue: jsonb('to_value'),
    reason: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('lesson_events_actor_user_id_fk_idx').using(
      'btree',
      table.actorUserId.asc().nullsLast().op('uuid_ops'),
    ),
    index('lesson_events_lesson_idx').using(
      'btree',
      table.lessonId.asc().nullsLast().op('uuid_ops'),
      table.createdAt.asc().nullsLast().op('timestamptz_ops'),
    ),
    foreignKey({
      columns: [table.actorUserId],
      foreignColumns: [usersInApp.id],
      name: 'lesson_events_actor_user_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'lesson_events_lesson_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'lesson_events_tenant_id_fkey',
    }),
    unique('lesson_events_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const classSessionsInApp = app.table(
  'class_sessions',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    classType: classTypeInApp('class_type').notNull(),
    title: text().notNull(),
    instructorId: uuid('instructor_id').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'string' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'string' }).notNull(),
    capacity: smallint().notNull(),
    location: text(),
    status: classSessionStatusInApp().default('scheduled').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('class_sessions_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'class_sessions_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'class_sessions_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'class_sessions_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'class_sessions_updated_by_fkey',
    }),
    unique('class_sessions_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('class_sessions_capacity_check', sql`(capacity >= 1) AND (capacity <= 60)`),
    check('class_sessions_check', sql`ends_at > starts_at`),
  ],
);

export const disruptionsInApp = app.table(
  'disruptions',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    disruptionType: disruptionTypeInApp('disruption_type').notNull(),
    status: disruptionStatusInApp().default('open').notNull(),
    instructorLeaveId: uuid('instructor_leave_id'),
    vehicleIncidentId: uuid('vehicle_incident_id'),
    // TODO: failed to parse database type 'tstzrange'
    windowRange: unknown('window_range').notNull(),
    summary: text(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('disruptions_instructor_leave_id_fk_idx').using(
      'btree',
      table.instructorLeaveId.asc().nullsLast().op('uuid_ops'),
    ),
    index('disruptions_vehicle_incident_id_fk_idx').using(
      'btree',
      table.vehicleIncidentId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'disruptions_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorLeaveId],
      foreignColumns: [instructorLeavesInApp.tenantId, instructorLeavesInApp.id],
      name: 'disruptions_instructor_leave_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'disruptions_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'disruptions_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleIncidentId],
      foreignColumns: [vehicleIncidentsInApp.tenantId, vehicleIncidentsInApp.id],
      name: 'disruptions_vehicle_incident_id_fkey',
    }),
    unique('disruptions_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('disruptions_check', sql`num_nonnulls(instructor_leave_id, vehicle_incident_id) <= 1`),
  ],
);

export const skillsInApp = app.table(
  'skills',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tenantId: uuid('tenant_id'),
    code: varchar({ length: 40 }).notNull(),
    name: text().notNull(),
    category: skillCategoryInApp().notNull(),
    vehicleType: vehicleTypeInApp('vehicle_type').notNull(),
    isCoreForTest: boolean('is_core_for_test').default(false).notNull(),
    sortOrder: smallint('sort_order').default(0).notNull(),
    description: text(),
    isActive: boolean('is_active').default(true).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'skills_tenant_id_fkey',
    }),
    unique('skills_code_key').on(table.code),
    pgPolicy('library_write', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    pgPolicy('library_read', { as: 'permissive', for: 'select', to: ['public'] }),
  ],
);

export const lessonReportsInApp = app.table(
  'lesson_reports',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    lessonId: uuid('lesson_id').notNull(),
    instructorId: uuid('instructor_id').notNull(),
    clientGeneratedId: uuid('client_generated_id').notNull(),
    summary: text(),
    overallRating: smallint('overall_rating').notNull(),
    learnerConfidence: smallint('learner_confidence'),
    focusNextLesson: text('focus_next_lesson'),
    recommendsTestReadiness: boolean('recommends_test_readiness').default(false).notNull(),
    visibleToLearner: boolean('visible_to_learner').default(true).notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('lesson_reports_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'lesson_reports_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'lesson_reports_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'lesson_reports_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'lesson_reports_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'lesson_reports_updated_by_fkey',
    }),
    unique('lesson_reports_lesson_id_key').on(table.tenantId, table.lessonId),
    unique('lesson_reports_client_generated_id_key').on(table.tenantId, table.clientGeneratedId),
    unique('lesson_reports_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'lesson_reports_learner_confidence_check',
      sql`(learner_confidence >= 1) AND (learner_confidence <= 5)`,
    ),
    check(
      'lesson_reports_overall_rating_check',
      sql`(overall_rating >= 1) AND (overall_rating <= 5)`,
    ),
  ],
);

export const questionsInApp = app.table(
  'questions',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tenantId: uuid('tenant_id'),
    category: questionCategoryInApp().notNull(),
    language: preferredLanguageInApp().default('en').notNull(),
    questionText: text('question_text').notNull(),
    imageFileId: uuid('image_file_id'),
    explanation: text(),
    difficulty: smallint().default(2).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('questions_image_file_id_fk_idx').using(
      'btree',
      table.imageFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'questions_created_by_fkey',
    }),
    foreignKey({
      columns: [table.imageFileId],
      foreignColumns: [filesInApp.id],
      name: 'questions_image_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'questions_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'questions_updated_by_fkey',
    }),
    pgPolicy('library_write', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    pgPolicy('library_read', { as: 'permissive', for: 'select', to: ['public'] }),
    check('questions_difficulty_check', sql`(difficulty >= 1) AND (difficulty <= 3)`),
  ],
);

export const questionOptionsInApp = app.table(
  'question_options',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tenantId: uuid('tenant_id'),
    questionId: uuid('question_id').notNull(),
    optionText: text('option_text').notNull(),
    isCorrect: boolean('is_correct').default(false).notNull(),
    sortOrder: smallint('sort_order').default(0).notNull(),
  },
  (table) => [
    uniqueIndex('question_options_one_correct_uq')
      .using('btree', table.questionId.asc().nullsLast().op('uuid_ops'))
      .where(sql`is_correct`),
    foreignKey({
      columns: [table.questionId],
      foreignColumns: [questionsInApp.id],
      name: 'question_options_question_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'question_options_tenant_id_fkey',
    }),
    pgPolicy('library_write', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    pgPolicy('library_read', { as: 'permissive', for: 'select', to: ['public'] }),
  ],
);

export const practiceAttemptsInApp = app.table(
  'practice_attempts',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    mode: practiceModeInApp().notNull(),
    category: questionCategoryInApp(),
    questionCount: smallint('question_count').notNull(),
    passMark: smallint('pass_mark'),
    status: practiceAttemptStatusInApp().default('in_progress').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'string' }),
    score: smallint(),
    passed: boolean(),
  },
  (table) => [
    index('practice_attempts_learner_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('timestamptz_ops'),
      table.startedAt.desc().nullsFirst().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'practice_attempts_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'practice_attempts_tenant_id_fkey',
    }),
    unique('practice_attempts_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('practice_attempts_check', sql`(pass_mark >= 1) AND (pass_mark <= question_count)`),
    check('practice_attempts_check1', sql`(score >= 0) AND (score <= question_count)`),
    check(
      'practice_attempts_check2',
      sql`(mode <> 'category_practice'::practice_mode) OR (category IS NOT NULL)`,
    ),
    check(
      'practice_attempts_check3',
      sql`(status = 'submitted'::practice_attempt_status) = ((submitted_at IS NOT NULL) AND (score IS NOT NULL))`,
    ),
    check('practice_attempts_question_count_check', sql`question_count > 0`),
  ],
);

export const licencesInApp = app.table(
  'licences',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    kind: licenceKindInApp().notNull(),
    // TODO: failed to parse database type 'licence_class[]'
    classes: unknown('classes').array().notNull(),
    licenceNumber: varchar('licence_number', { length: 30 }).notNull(),
    issuedOn: date('issued_on').notNull(),
    expiresOn: date('expires_on').notNull(),
    issuingRto: text('issuing_rto'),
    status: licenceStatusInApp().default('active').notNull(),
    source: licenceSourceInApp().notNull(),
    fileId: uuid('file_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('licences_expiry_active_idx')
      .using('btree', table.expiresOn.asc().nullsLast().op('date_ops'))
      .where(sql`(status = 'active'::licence_status)`),
    index('licences_file_id_fk_idx').using('btree', table.fileId.asc().nullsLast().op('uuid_ops')),
    index('licences_learner_id_fk_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'licences_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.fileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'licences_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'licences_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'licences_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'licences_updated_by_fkey',
    }),
    unique('licences_kind_licence_number_key').on(table.tenantId, table.kind, table.licenceNumber),
    unique('licences_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('licences_check', sql`expires_on > issued_on`),
    check('licences_classes_check', sql`cardinality(classes) > 0`),
  ],
);

export const licenceJourneysInApp = app.table(
  'licence_journeys',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    enrollmentId: uuid('enrollment_id'),
    licenceClass: licenceClassInApp('licence_class').notNull(),
    stage: licenceStageInApp().default('documents_pending').notNull(),
    llApplicationNumber: varchar('ll_application_number', { length: 40 }),
    dlApplicationNumber: varchar('dl_application_number', { length: 40 }),
    learnerLicenceId: uuid('learner_licence_id'),
    drivingLicenceId: uuid('driving_licence_id'),
    assignedStaffId: uuid('assigned_staff_id'),
    stageChangedAt: timestamp('stage_changed_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('licence_journeys_assigned_staff_id_fk_idx').using(
      'btree',
      table.assignedStaffId.asc().nullsLast().op('uuid_ops'),
    ),
    index('licence_journeys_driving_licence_id_fk_idx').using(
      'btree',
      table.drivingLicenceId.asc().nullsLast().op('uuid_ops'),
    ),
    index('licence_journeys_enrollment_id_fk_idx').using(
      'btree',
      table.enrollmentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('licence_journeys_learner_licence_id_fk_idx').using(
      'btree',
      table.learnerLicenceId.asc().nullsLast().op('uuid_ops'),
    ),
    uniqueIndex('licence_journeys_open_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('enum_ops'),
        table.learnerId.asc().nullsLast().op('uuid_ops'),
        table.licenceClass.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(stage <> ALL (ARRAY['dl_issued'::licence_stage, 'withdrawn'::licence_stage]))`),
    index('licence_journeys_stage_idx').using(
      'btree',
      table.stage.asc().nullsLast().op('enum_ops'),
    ),
    foreignKey({
      columns: [table.assignedStaffId],
      foreignColumns: [usersInApp.id],
      name: 'licence_journeys_assigned_staff_id_fkey',
    }),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'licence_journeys_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.drivingLicenceId],
      foreignColumns: [licencesInApp.tenantId, licencesInApp.id],
      name: 'licence_journeys_driving_licence_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'licence_journeys_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'licence_journeys_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerLicenceId],
      foreignColumns: [licencesInApp.tenantId, licencesInApp.id],
      name: 'licence_journeys_learner_licence_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'licence_journeys_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'licence_journeys_updated_by_fkey',
    }),
    unique('licence_journeys_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'licence_journeys_check',
      sql`(stage <> ALL (ARRAY['ll_issued'::licence_stage, 'dl_test_booked'::licence_stage, 'dl_test_failed'::licence_stage, 'dl_test_passed'::licence_stage, 'dl_issued'::licence_stage])) OR (learner_licence_id IS NOT NULL)`,
    ),
    check(
      'licence_journeys_check1',
      sql`(stage <> 'dl_issued'::licence_stage) OR (driving_licence_id IS NOT NULL)`,
    ),
  ],
);

export const licenceJourneyEventsInApp = app.table(
  'licence_journey_events',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    journeyId: uuid('journey_id').notNull(),
    fromStage: licenceStageInApp('from_stage'),
    toStage: licenceStageInApp('to_stage').notNull(),
    note: text(),
    changedBy: uuid('changed_by'),
    changedAt: timestamp('changed_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('licence_journey_events_changed_by_fk_idx').using(
      'btree',
      table.changedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('licence_journey_events_journey_id_fk_idx').using(
      'btree',
      table.journeyId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.changedBy],
      foreignColumns: [usersInApp.id],
      name: 'licence_journey_events_changed_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.journeyId],
      foreignColumns: [licenceJourneysInApp.tenantId, licenceJourneysInApp.id],
      name: 'licence_journey_events_journey_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'licence_journey_events_tenant_id_fkey',
    }),
    unique('licence_journey_events_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const rtoTestsInApp = app.table(
  'rto_tests',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    journeyId: uuid('journey_id').notNull(),
    testType: rtoTestTypeInApp('test_type').notNull(),
    attemptNumber: smallint('attempt_number').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true, mode: 'string' }).notNull(),
    rtoOffice: text('rto_office').default('RTO Pune').notNull(),
    slotReference: varchar('slot_reference', { length: 40 }),
    vehicleId: uuid('vehicle_id'),
    result: rtoTestResultInApp().default('scheduled').notNull(),
    resultRecordedAt: timestamp('result_recorded_at', { withTimezone: true, mode: 'string' }),
    remarks: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('rto_tests_scheduled_idx')
      .using('btree', table.scheduledAt.asc().nullsLast().op('timestamptz_ops'))
      .where(sql`(result = 'scheduled'::rto_test_result)`),
    index('rto_tests_vehicle_id_fk_idx').using(
      'btree',
      table.vehicleId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'rto_tests_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.journeyId],
      foreignColumns: [licenceJourneysInApp.tenantId, licenceJourneysInApp.id],
      name: 'rto_tests_journey_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'rto_tests_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'rto_tests_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.vehicleId],
      foreignColumns: [vehiclesInApp.tenantId, vehiclesInApp.id],
      name: 'rto_tests_vehicle_id_fkey',
    }),
    unique('rto_tests_journey_id_test_type_attempt_number_key').on(
      table.tenantId,
      table.journeyId,
      table.testType,
      table.attemptNumber,
    ),
    unique('rto_tests_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('rto_tests_attempt_number_check', sql`attempt_number >= 1`),
    check(
      'rto_tests_check',
      sql`(result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result, 'absent'::rto_test_result])) = (result_recorded_at IS NOT NULL)`,
    ),
    check(
      'rto_tests_check1',
      sql`(test_type <> 'dl_driving_test'::rto_test_type) OR (vehicle_id IS NOT NULL)`,
    ),
  ],
);

export const invoicesInApp = app.table(
  'invoices',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    invoiceNumber: varchar('invoice_number', { length: 30 }),
    financialYear: char('financial_year', { length: 7 }),
    learnerId: uuid('learner_id').notNull(),
    enrollmentId: uuid('enrollment_id'),
    status: invoiceStatusInApp().default('draft').notNull(),
    billToName: text('bill_to_name').notNull(),
    billToPhone: varchar('bill_to_phone', { length: 16 }),
    billToAddress: text('bill_to_address'),
    billToGstin: varchar('bill_to_gstin', { length: 15 }),
    placeOfSupplyState: char('place_of_supply_state', { length: 2 }).notNull(),
    issueDate: date('issue_date'),
    dueDate: date('due_date'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    taxableValuePaise: bigint('taxable_value_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    cgstPaise: bigint('cgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sgstPaise: bigint('sgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    igstPaise: bigint('igst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    nonTaxablePaise: bigint('non_taxable_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    roundOffPaise: bigint('round_off_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    totalPaise: bigint('total_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaidPaise: bigint('amount_paid_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    balancePaise: bigint('balance_paise', { mode: 'number' }).generatedAlwaysAs(
      sql`(total_paise - amount_paid_paise)`,
    ),
    pdfFileId: uuid('pdf_file_id'),
    notes: text(),
    issuedAt: timestamp('issued_at', { withTimezone: true, mode: 'string' }),
    issuedBy: uuid('issued_by'),
    voidedAt: timestamp('voided_at', { withTimezone: true, mode: 'string' }),
    voidReason: text('void_reason'),
    version: integer().default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('invoices_enrollment_id_fk_idx').using(
      'btree',
      table.enrollmentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('invoices_issued_by_fk_idx').using(
      'btree',
      table.issuedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('invoices_learner_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
      table.issueDate.desc().nullsFirst().op('uuid_ops'),
    ),
    index('invoices_outstanding_idx')
      .using('btree', table.dueDate.asc().nullsLast().op('date_ops'))
      .where(
        sql`(status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status]))`,
      ),
    index('invoices_pdf_file_id_fk_idx').using(
      'btree',
      table.pdfFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'invoices_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'invoices_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.issuedBy],
      foreignColumns: [usersInApp.id],
      name: 'invoices_issued_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'invoices_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.pdfFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'invoices_pdf_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'invoices_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'invoices_updated_by_fkey',
    }),
    unique('invoices_tenant_id_id_key').on(table.tenantId, table.id),
    unique('invoices_invoice_number_key').on(table.tenantId, table.invoiceNumber),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('invoices_amount_paid_paise_check', sql`amount_paid_paise >= 0`),
    check('invoices_cgst_paise_check', sql`cgst_paise >= 0`),
    check(
      'invoices_check',
      sql`total_paise = (((((taxable_value_paise + cgst_paise) + sgst_paise) + igst_paise) + non_taxable_paise) + round_off_paise)`,
    ),
    check('invoices_check1', sql`amount_paid_paise <= total_paise`),
    check(
      'invoices_check2',
      sql`(status = 'draft'::invoice_status) OR ((invoice_number IS NOT NULL) AND (issue_date IS NOT NULL) AND (issued_at IS NOT NULL))`,
    ),
    check('invoices_check3', sql`(status = 'void'::invoice_status) = (voided_at IS NOT NULL)`),
    check('invoices_check4', sql`(igst_paise = 0) OR ((cgst_paise = 0) AND (sgst_paise = 0))`),
    check('invoices_igst_paise_check', sql`igst_paise >= 0`),
    check('invoices_non_taxable_paise_check', sql`non_taxable_paise >= 0`),
    check(
      'invoices_round_off_paise_check',
      sql`(round_off_paise >= '-99'::integer) AND (round_off_paise <= 99)`,
    ),
    check('invoices_sgst_paise_check', sql`sgst_paise >= 0`),
    check('invoices_taxable_value_paise_check', sql`taxable_value_paise >= 0`),
    check('invoices_total_paise_check', sql`total_paise >= 0`),
  ],
);

export const paymentAllocationsInApp = app.table(
  'payment_allocations',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    paymentId: uuid('payment_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
  },
  (table) => [
    index('payment_allocations_invoice_id_fk_idx').using(
      'btree',
      table.invoiceId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'payment_allocations_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.invoiceId],
      foreignColumns: [invoicesInApp.tenantId, invoicesInApp.id],
      name: 'payment_allocations_invoice_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.paymentId],
      foreignColumns: [paymentsInApp.tenantId, paymentsInApp.id],
      name: 'payment_allocations_payment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'payment_allocations_tenant_id_fkey',
    }),
    unique('payment_allocations_payment_id_invoice_id_key').on(
      table.tenantId,
      table.paymentId,
      table.invoiceId,
    ),
    unique('payment_allocations_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('payment_allocations_amount_paise_check', sql`amount_paise > 0`),
  ],
);

export const creditNotesInApp = app.table(
  'credit_notes',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    creditNoteNumber: varchar('credit_note_number', { length: 30 }).notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    reason: text().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    taxableValuePaise: bigint('taxable_value_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    cgstPaise: bigint('cgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sgstPaise: bigint('sgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    igstPaise: bigint('igst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    nonTaxablePaise: bigint('non_taxable_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    totalPaise: bigint('total_paise', { mode: 'number' }).notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
    issuedBy: uuid('issued_by'),
    pdfFileId: uuid('pdf_file_id'),
  },
  (table) => [
    index('credit_notes_invoice_id_fk_idx').using(
      'btree',
      table.invoiceId.asc().nullsLast().op('uuid_ops'),
    ),
    index('credit_notes_issued_by_fk_idx').using(
      'btree',
      table.issuedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('credit_notes_pdf_file_id_fk_idx').using(
      'btree',
      table.pdfFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.invoiceId],
      foreignColumns: [invoicesInApp.tenantId, invoicesInApp.id],
      name: 'credit_notes_invoice_id_fkey',
    }),
    foreignKey({
      columns: [table.issuedBy],
      foreignColumns: [usersInApp.id],
      name: 'credit_notes_issued_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.pdfFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'credit_notes_pdf_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'credit_notes_tenant_id_fkey',
    }),
    unique('credit_notes_credit_note_number_key').on(table.tenantId, table.creditNoteNumber),
    unique('credit_notes_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('credit_notes_taxable_value_paise_check', sql`taxable_value_paise >= 0`),
    check('credit_notes_total_paise_check', sql`total_paise > 0`),
  ],
);

export const refundsInApp = app.table(
  'refunds',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    paymentId: uuid('payment_id').notNull(),
    creditNoteId: uuid('credit_note_id'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    method: paymentMethodInApp().notNull(),
    reference: varchar({ length: 80 }),
    reason: text().notNull(),
    refundedAt: timestamp('refunded_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    processedBy: uuid('processed_by'),
  },
  (table) => [
    index('refunds_credit_note_id_fk_idx').using(
      'btree',
      table.creditNoteId.asc().nullsLast().op('uuid_ops'),
    ),
    index('refunds_payment_id_fk_idx').using(
      'btree',
      table.paymentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('refunds_processed_by_fk_idx').using(
      'btree',
      table.processedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.creditNoteId],
      foreignColumns: [creditNotesInApp.tenantId, creditNotesInApp.id],
      name: 'refunds_credit_note_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.paymentId],
      foreignColumns: [paymentsInApp.tenantId, paymentsInApp.id],
      name: 'refunds_payment_id_fkey',
    }),
    foreignKey({
      columns: [table.processedBy],
      foreignColumns: [usersInApp.id],
      name: 'refunds_processed_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'refunds_tenant_id_fkey',
    }),
    unique('refunds_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('refunds_amount_paise_check', sql`amount_paise > 0`),
  ],
);

export const payrollPeriodsInApp = app.table(
  'payroll_periods',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    status: payrollPeriodStatusInApp().default('draft').notNull(),
    finalizedAt: timestamp('finalized_at', { withTimezone: true, mode: 'string' }),
    finalizedBy: uuid('finalized_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('payroll_periods_finalized_by_fk_idx').using(
      'btree',
      table.finalizedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'payroll_periods_created_by_fkey',
    }),
    foreignKey({
      columns: [table.finalizedBy],
      foreignColumns: [usersInApp.id],
      name: 'payroll_periods_finalized_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'payroll_periods_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'payroll_periods_updated_by_fkey',
    }),
    unique('payroll_periods_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('payroll_periods_check', sql`period_end >= period_start`),
  ],
);

export const invoiceLinesInApp = app.table(
  'invoice_lines',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    lineType: invoiceLineTypeInApp('line_type').notNull(),
    description: text().notNull(),
    sacCode: varchar('sac_code', { length: 8 }),
    quantity: numeric({ precision: 10, scale: 2 }).default('1').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    unitPricePaise: bigint('unit_price_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    discountPaise: bigint('discount_paise', { mode: 'number' }).default(0).notNull(),
    taxTreatment: taxTreatmentInApp('tax_treatment').notNull(),
    gstRateBps: integer('gst_rate_bps').default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    taxableValuePaise: bigint('taxable_value_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    cgstPaise: bigint('cgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sgstPaise: bigint('sgst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    igstPaise: bigint('igst_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    lineTotalPaise: bigint('line_total_paise', { mode: 'number' }).notNull(),
    enrollmentId: uuid('enrollment_id'),
    lessonId: uuid('lesson_id'),
    licenceJourneyId: uuid('licence_journey_id'),
    trafficFineId: uuid('traffic_fine_id'),
    sortOrder: smallint('sort_order').default(0).notNull(),
  },
  (table) => [
    index('invoice_lines_enrollment_id_fk_idx').using(
      'btree',
      table.enrollmentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('invoice_lines_invoice_id_fk_idx').using(
      'btree',
      table.invoiceId.asc().nullsLast().op('uuid_ops'),
    ),
    uniqueIndex('invoice_lines_lesson_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.lessonId.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(lesson_id IS NOT NULL)`),
    index('invoice_lines_licence_journey_id_fk_idx').using(
      'btree',
      table.licenceJourneyId.asc().nullsLast().op('uuid_ops'),
    ),
    index('invoice_lines_traffic_fine_id_fk_idx').using(
      'btree',
      table.trafficFineId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'invoice_lines_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.invoiceId],
      foreignColumns: [invoicesInApp.tenantId, invoicesInApp.id],
      name: 'invoice_lines_invoice_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'invoice_lines_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.licenceJourneyId],
      foreignColumns: [licenceJourneysInApp.tenantId, licenceJourneysInApp.id],
      name: 'invoice_lines_licence_journey_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'invoice_lines_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.trafficFineId],
      foreignColumns: [trafficFinesInApp.tenantId, trafficFinesInApp.id],
      name: 'invoice_lines_traffic_fine_id_fkey',
    }),
    unique('invoice_lines_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'invoice_lines_check',
      sql`(tax_treatment = 'taxable'::tax_treatment) OR ((gst_rate_bps = 0) AND (cgst_paise = 0) AND (sgst_paise = 0) AND (igst_paise = 0))`,
    ),
    check(
      'invoice_lines_check1',
      sql`(line_type <> 'government_fee'::invoice_line_type) OR (tax_treatment = 'pure_agent'::tax_treatment)`,
    ),
    check(
      'invoice_lines_check2',
      sql`line_total_paise = (((taxable_value_paise + cgst_paise) + sgst_paise) + igst_paise)`,
    ),
    check('invoice_lines_discount_paise_check', sql`discount_paise >= 0`),
    check(
      'invoice_lines_gst_rate_bps_check',
      sql`gst_rate_bps = ANY (ARRAY[0, 500, 1200, 1800, 2800])`,
    ),
    check('invoice_lines_line_total_paise_check', sql`line_total_paise >= 0`),
    check('invoice_lines_quantity_check', sql`quantity > (0)::numeric`),
    check('invoice_lines_taxable_value_paise_check', sql`taxable_value_paise >= 0`),
    check('invoice_lines_unit_price_paise_check', sql`unit_price_paise >= 0`),
  ],
);

export const paymentsInApp = app.table(
  'payments',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    receiptNumber: varchar('receipt_number', { length: 30 }).notNull(),
    learnerId: uuid('learner_id').notNull(),
    payerName: text('payer_name').notNull(),
    payerGuardianId: uuid('payer_guardian_id'),
    method: paymentMethodInApp().notNull(),
    status: paymentStatusInApp().default('completed').notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    refundedPaise: bigint('refunded_paise', { mode: 'number' }).default(0).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    reference: varchar({ length: 80 }),
    gatewayPaymentId: varchar('gateway_payment_id', { length: 80 }),
    receivedBy: uuid('received_by'),
    idempotencyKey: varchar('idempotency_key', { length: 80 }),
    notes: text(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('payments_learner_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
      table.receivedAt.desc().nullsFirst().op('uuid_ops'),
    ),
    index('payments_payer_guardian_id_fk_idx').using(
      'btree',
      table.payerGuardianId.asc().nullsLast().op('uuid_ops'),
    ),
    index('payments_received_by_fk_idx').using(
      'btree',
      table.receivedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('payments_received_idx').using(
      'btree',
      table.receivedAt.asc().nullsLast().op('timestamptz_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'payments_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'payments_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.payerGuardianId],
      foreignColumns: [guardiansInApp.tenantId, guardiansInApp.id],
      name: 'payments_payer_guardian_id_fkey',
    }),
    foreignKey({
      columns: [table.receivedBy],
      foreignColumns: [usersInApp.id],
      name: 'payments_received_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'payments_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'payments_updated_by_fkey',
    }),
    unique('payments_gateway_payment_id_key').on(table.tenantId, table.gatewayPaymentId),
    unique('payments_idempotency_key_key').on(table.tenantId, table.idempotencyKey),
    unique('payments_tenant_id_id_key').on(table.tenantId, table.id),
    unique('payments_receipt_number_key').on(table.tenantId, table.receiptNumber),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('payments_amount_paise_check', sql`amount_paise > 0`),
    check('payments_check', sql`refunded_paise <= amount_paise`),
    check(
      'payments_check1',
      sql`(method <> 'upi'::payment_method) OR (status <> 'completed'::payment_status) OR (reference IS NOT NULL)`,
    ),
    check('payments_refunded_paise_check', sql`refunded_paise >= 0`),
  ],
);

export const payrollEntriesInApp = app.table(
  'payroll_entries',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    periodId: uuid('period_id').notNull(),
    instructorId: uuid('instructor_id').notNull(),
    minutesTaught: integer('minutes_taught').default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    grossPaise: bigint('gross_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    adjustmentsPaise: bigint('adjustments_paise', { mode: 'number' }).default(0).notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    netPaise: bigint('net_paise', { mode: 'number' }).generatedAlwaysAs(
      sql`(gross_paise + adjustments_paise)`,
    ),
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'string' }),
    paymentReference: varchar('payment_reference', { length: 80 }),
    payslipFileId: uuid('payslip_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('payroll_entries_instructor_id_fk_idx').using(
      'btree',
      table.instructorId.asc().nullsLast().op('uuid_ops'),
    ),
    index('payroll_entries_payslip_file_id_fk_idx').using(
      'btree',
      table.payslipFileId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'payroll_entries_created_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'payroll_entries_instructor_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.payslipFileId],
      foreignColumns: [filesInApp.tenantId, filesInApp.id],
      name: 'payroll_entries_payslip_file_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.periodId],
      foreignColumns: [payrollPeriodsInApp.tenantId, payrollPeriodsInApp.id],
      name: 'payroll_entries_period_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'payroll_entries_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'payroll_entries_updated_by_fkey',
    }),
    unique('payroll_entries_period_id_instructor_id_key').on(
      table.tenantId,
      table.periodId,
      table.instructorId,
    ),
    unique('payroll_entries_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('payroll_entries_minutes_taught_check', sql`minutes_taught >= 0`),
  ],
);

export const payrollEntryLinesInApp = app.table(
  'payroll_entry_lines',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    entryId: uuid('entry_id').notNull(),
    lineType: payrollLineTypeInApp('line_type').notNull(),
    lessonId: uuid('lesson_id'),
    classSessionId: uuid('class_session_id'),
    minutes: integer(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    ratePerHourPaise: bigint('rate_per_hour_paise', { mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    description: text().notNull(),
  },
  (table) => [
    index('payroll_entry_lines_entry_id_fk_idx').using(
      'btree',
      table.entryId.asc().nullsLast().op('uuid_ops'),
    ),
    uniqueIndex('payroll_lines_class_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.classSessionId.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(class_session_id IS NOT NULL)`),
    uniqueIndex('payroll_lines_lesson_uq')
      .using(
        'btree',
        table.tenantId.asc().nullsLast().op('uuid_ops'),
        table.lessonId.asc().nullsLast().op('uuid_ops'),
      )
      .where(sql`(lesson_id IS NOT NULL)`),
    foreignKey({
      columns: [table.tenantId, table.classSessionId],
      foreignColumns: [classSessionsInApp.tenantId, classSessionsInApp.id],
      name: 'payroll_entry_lines_class_session_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.entryId],
      foreignColumns: [payrollEntriesInApp.tenantId, payrollEntriesInApp.id],
      name: 'payroll_entry_lines_entry_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'payroll_entry_lines_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'payroll_entry_lines_tenant_id_fkey',
    }),
    unique('payroll_entry_lines_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'payroll_entry_lines_check',
      sql`(line_type <> 'lesson'::payroll_line_type) OR (lesson_id IS NOT NULL)`,
    ),
    check(
      'payroll_entry_lines_check1',
      sql`(line_type <> 'class_session'::payroll_line_type) OR (class_session_id IS NOT NULL)`,
    ),
    check('payroll_entry_lines_minutes_check', sql`minutes >= 0`),
    check('payroll_entry_lines_rate_per_hour_paise_check', sql`rate_per_hour_paise >= 0`),
  ],
);

export const notificationsInApp = app.table(
  'notifications',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id'),
    recipientPhone: varchar('recipient_phone', { length: 16 }),
    channel: notificationChannelInApp().notNull(),
    type: notificationTypeInApp().notNull(),
    title: text().notNull(),
    body: text().notNull(),
    data: jsonb().default({}).notNull(),
    status: notificationStatusInApp().default('queued').notNull(),
    dedupeKey: varchar('dedupe_key', { length: 120 }),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'string' }),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'string' }),
    providerMessageId: varchar('provider_message_id', { length: 120 }),
    failureReason: text('failure_reason'),
    attempts: smallint().default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('notifications_inbox_idx')
      .using(
        'btree',
        table.userId.asc().nullsLast().op('timestamptz_ops'),
        table.createdAt.desc().nullsFirst().op('uuid_ops'),
      )
      .where(sql`(channel = 'in_app'::notification_channel)`),
    index('notifications_unread_idx')
      .using('btree', table.userId.asc().nullsLast().op('uuid_ops'))
      .where(sql`((channel = 'in_app'::notification_channel) AND (read_at IS NULL))`),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'notifications_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'notifications_user_id_fkey',
    }),
    unique('notifications_dedupe_key_key').on(table.tenantId, table.dedupeKey),
    unique('notifications_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('notifications_check', sql`(user_id IS NOT NULL) OR (recipient_phone IS NOT NULL)`),
  ],
);

export const pushSubscriptionsInApp = app.table(
  'push_subscriptions',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    endpoint: text().notNull(),
    p256Dh: text().notNull(),
    auth: text().notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('push_subscriptions_user_id_fk_idx').using(
      'btree',
      table.userId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'push_subscriptions_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'push_subscriptions_user_id_fkey',
    }).onDelete('cascade'),
    unique('push_subscriptions_endpoint_key').on(table.tenantId, table.endpoint),
    unique('push_subscriptions_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const reviewsInApp = app.table(
  'reviews',
  {
    tenantId: uuid('tenant_id').notNull(),
    id: uuid().defaultRandom().primaryKey().notNull(),
    learnerId: uuid('learner_id').notNull(),
    enrollmentId: uuid('enrollment_id').notNull(),
    rating: smallint(),
    comment: text(),
    isPublic: boolean('is_public').default(false).notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('reviews_learner_id_fk_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'reviews_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'reviews_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'reviews_tenant_id_fkey',
    }),
    unique('reviews_tenant_id_id_key').on(table.tenantId, table.id),
    unique('reviews_enrollment_id_key').on(table.tenantId, table.enrollmentId),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('reviews_check', sql`(submitted_at IS NULL) = (rating IS NULL)`),
    check('reviews_rating_check', sql`(rating >= 1) AND (rating <= 5)`),
  ],
);

export const outboxEventsInApp = app.table(
  'outbox_events',
  {
    id: bigserial({ mode: 'bigint' }).primaryKey().notNull(),
    tenantId: uuid('tenant_id').notNull(),
    eventType: varchar('event_type', { length: 80 }).notNull(),
    aggregateId: uuid('aggregate_id').notNull(),
    payload: jsonb().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true, mode: 'string' }),
    attempts: smallint().default(0).notNull(),
    lastError: text('last_error'),
  },
  (table) => [
    index('outbox_unprocessed_idx')
      .using('btree', table.id.asc().nullsLast().op('int8_ops'))
      .where(sql`(processed_at IS NULL)`),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'outbox_events_tenant_id_fkey',
    }),
    unique('outbox_events_tenant_id_id_key').on(table.id, table.tenantId),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const auditLogsInApp = app.table(
  'audit_logs',
  {
    id: bigserial({ mode: 'bigint' }).primaryKey().notNull(),
    tenantId: uuid('tenant_id'),
    actorUserId: uuid('actor_user_id'),
    action: auditActionInApp().notNull(),
    entityType: varchar('entity_type', { length: 60 }).notNull(),
    entityId: uuid('entity_id'),
    changes: jsonb(),
    requestId: varchar('request_id', { length: 40 }),
    ip: inet(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('audit_logs_actor_idx').using(
      'btree',
      table.actorUserId.asc().nullsLast().op('timestamptz_ops'),
      table.createdAt.desc().nullsFirst().op('uuid_ops'),
    ),
    index('audit_logs_entity_idx').using(
      'btree',
      table.entityType.asc().nullsLast().op('timestamptz_ops'),
      table.entityId.asc().nullsLast().op('timestamptz_ops'),
      table.createdAt.desc().nullsFirst().op('text_ops'),
    ),
    foreignKey({
      columns: [table.actorUserId],
      foreignColumns: [usersInApp.id],
      name: 'audit_logs_actor_user_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'audit_logs_tenant_id_fkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const platformAdminsInApp = app.table(
  'platform_admins',
  {
    userId: uuid('user_id').primaryKey().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
  },
  (table) => [
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'platform_admins_created_by_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'platform_admins_user_id_fkey',
    }),
  ],
);

export const tenantsInApp = app.table(
  'tenants',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    slug: varchar({ length: 30 }).notNull(),
    name: text().notNull(),
    status: tenantStatusInApp().default('trialing').notNull(),
    planId: uuid('plan_id').notNull(),
    planOverrides: jsonb('plan_overrides').default({}).notNull(),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true, mode: 'string' }),
    suspendedAt: timestamp('suspended_at', { withTimezone: true, mode: 'string' }),
    suspendedReason: text('suspended_reason'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true, mode: 'string' }),
    country: char({ length: 2 }).default('IN').notNull(),
    createdByUserId: uuid('created_by_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('tenants_created_by_user_id_fk_idx').using(
      'btree',
      table.createdByUserId.asc().nullsLast().op('uuid_ops'),
    ),
    index('tenants_plan_id_fk_idx').using('btree', table.planId.asc().nullsLast().op('uuid_ops')),
    foreignKey({
      columns: [table.createdByUserId],
      foreignColumns: [usersInApp.id],
      name: 'tenants_created_by_user_id_fkey',
    }),
    foreignKey({
      columns: [table.planId],
      foreignColumns: [plansInApp.id],
      name: 'tenants_plan_id_fkey',
    }),
    unique('tenants_slug_key').on(table.slug),
    pgPolicy('own_tenant', {
      as: 'permissive',
      for: 'select',
      to: ['app_runtime'],
      using: sql`(id = current_tenant_id())`,
    }),
    check(
      'tenants_check',
      sql`(status <> 'suspended'::tenant_status) OR (suspended_at IS NOT NULL)`,
    ),
    check(
      'tenants_check1',
      sql`(status <> 'cancelled'::tenant_status) OR (cancelled_at IS NOT NULL)`,
    ),
    check(
      'tenants_check2',
      sql`(status <> 'trialing'::tenant_status) OR (trial_ends_at IS NOT NULL)`,
    ),
    check('tenants_name_check', sql`(length(btrim(name)) >= 2) AND (length(btrim(name)) <= 120)`),
    check(
      'tenants_slug_check',
      sql`((slug)::text ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'::text) AND ((slug)::text <> ALL ((ARRAY['api'::character varying, 't'::character varying, 'platform'::character varying, 'admin'::character varying, 'auth'::character varying, 'login'::character varying, 'signup'::character varying, 'app'::character varying, 'www'::character varying, 'static'::character varying, 'assets'::character varying, 'docs'::character varying, 'health'::character varying, 'public'::character varying])::text[]))`,
    ),
  ],
);

export const plansInApp = app.table(
  'plans',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    code: varchar({ length: 30 }).notNull(),
    name: text().notNull(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    monthlyPricePaise: bigint('monthly_price_paise', { mode: 'number' }),
    maxVehicles: integer('max_vehicles'),
    maxInstructors: integer('max_instructors'),
    maxActiveLearners: integer('max_active_learners'),
    features: jsonb().default({}).notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    sortOrder: smallint('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique('plans_code_key').on(table.code),
    check('plans_max_active_learners_check', sql`max_active_learners > 0`),
    check('plans_max_instructors_check', sql`max_instructors > 0`),
    check('plans_max_vehicles_check', sql`max_vehicles > 0`),
    check('plans_monthly_price_paise_check', sql`monthly_price_paise >= 0`),
  ],
);

export const schemaMigrationsInApp = app.table('schema_migrations', {
  id: text().primaryKey().notNull(),
  checksum: text().notNull(),
  appliedAt: timestamp('applied_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const instructorVehicleQualificationsInApp = app.table(
  'instructor_vehicle_qualifications',
  {
    tenantId: uuid('tenant_id').notNull(),
    instructorId: uuid('instructor_id').notNull(),
    vehicleType: vehicleTypeInApp('vehicle_type').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId, table.instructorId],
      foreignColumns: [instructorsInApp.tenantId, instructorsInApp.id],
      name: 'instructor_vehicle_qualifications_instructor_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'instructor_vehicle_qualifications_tenant_id_fkey',
    }),
    primaryKey({
      columns: [table.instructorId, table.vehicleType],
      name: 'instructor_vehicle_qualifications_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const documentSequencesInApp = app.table(
  'document_sequences',
  {
    tenantId: uuid('tenant_id').notNull(),
    series: varchar({ length: 10 }).notNull(),
    financialYear: char('financial_year', { length: 7 }).notNull(),
    lastValue: integer('last_value').default(0).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'document_sequences_tenant_id_fkey',
    }),
    primaryKey({
      columns: [table.tenantId, table.series, table.financialYear],
      name: 'document_sequences_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const membershipRolesInApp = app.table(
  'membership_roles',
  {
    tenantId: uuid('tenant_id').notNull(),
    userId: uuid('user_id').notNull(),
    role: userRoleInApp().notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    grantedBy: uuid('granted_by'),
  },
  (table) => [
    index('membership_roles_granted_by_fk_idx').using(
      'btree',
      table.grantedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.grantedBy],
      foreignColumns: [usersInApp.id],
      name: 'membership_roles_granted_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.userId],
      foreignColumns: [tenantMembershipsInApp.tenantId, tenantMembershipsInApp.userId],
      name: 'membership_roles_tenant_id_user_id_fkey',
    }).onDelete('cascade'),
    primaryKey({
      columns: [table.tenantId, table.userId, table.role],
      name: 'membership_roles_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const lessonSkillAssessmentsInApp = app.table(
  'lesson_skill_assessments',
  {
    tenantId: uuid('tenant_id').notNull(),
    lessonReportId: uuid('lesson_report_id').notNull(),
    skillId: uuid('skill_id').notNull(),
    level: skillLevelInApp().notNull(),
    notes: text(),
  },
  (table) => [
    index('lesson_skill_assessments_skill_id_fk_idx').using(
      'btree',
      table.skillId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.lessonReportId],
      foreignColumns: [lessonReportsInApp.tenantId, lessonReportsInApp.id],
      name: 'lesson_skill_assessments_lesson_report_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.skillId],
      foreignColumns: [skillsInApp.id],
      name: 'lesson_skill_assessments_skill_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'lesson_skill_assessments_tenant_id_fkey',
    }),
    primaryKey({
      columns: [table.lessonReportId, table.skillId],
      name: 'lesson_skill_assessments_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const notificationPreferencesInApp = app.table(
  'notification_preferences',
  {
    tenantId: uuid('tenant_id').notNull(),
    userId: uuid('user_id').notNull(),
    type: notificationTypeInApp().notNull(),
    channel: notificationChannelInApp().notNull(),
    enabled: boolean().default(true).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'notification_preferences_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'notification_preferences_user_id_fkey',
    }).onDelete('cascade'),
    primaryKey({
      columns: [table.userId, table.type, table.channel],
      name: 'notification_preferences_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const settingsInApp = app.table(
  'settings',
  {
    tenantId: uuid('tenant_id').notNull(),
    key: text().notNull(),
    value: jsonb().notNull(),
    description: text(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'settings_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'settings_updated_by_fkey',
    }),
    primaryKey({ columns: [table.tenantId, table.key], name: 'settings_pkey' }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check('settings_key_check', sql`key ~ '^[a-z_]+(\.[a-z_]+)+$'::text`),
  ],
);

export const classAttendancesInApp = app.table(
  'class_attendances',
  {
    tenantId: uuid('tenant_id').notNull(),
    classSessionId: uuid('class_session_id').notNull(),
    learnerId: uuid('learner_id').notNull(),
    enrollmentId: uuid('enrollment_id').notNull(),
    status: attendanceStatusInApp().default('registered').notNull(),
    markedBy: uuid('marked_by'),
    markedAt: timestamp('marked_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('class_attendances_enrollment_id_fk_idx').using(
      'btree',
      table.enrollmentId.asc().nullsLast().op('uuid_ops'),
    ),
    index('class_attendances_learner_id_fk_idx').using(
      'btree',
      table.learnerId.asc().nullsLast().op('uuid_ops'),
    ),
    index('class_attendances_marked_by_fk_idx').using(
      'btree',
      table.markedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.classSessionId],
      foreignColumns: [classSessionsInApp.tenantId, classSessionsInApp.id],
      name: 'class_attendances_class_session_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.enrollmentId],
      foreignColumns: [enrollmentsInApp.tenantId, enrollmentsInApp.id],
      name: 'class_attendances_enrollment_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'class_attendances_learner_id_fkey',
    }),
    foreignKey({
      columns: [table.markedBy],
      foreignColumns: [usersInApp.id],
      name: 'class_attendances_marked_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'class_attendances_tenant_id_fkey',
    }),
    primaryKey({
      columns: [table.classSessionId, table.learnerId],
      name: 'class_attendances_pkey',
    }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const practiceAttemptAnswersInApp = app.table(
  'practice_attempt_answers',
  {
    tenantId: uuid('tenant_id').notNull(),
    attemptId: uuid('attempt_id').notNull(),
    questionId: uuid('question_id').notNull(),
    position: smallint().notNull(),
    selectedOptionId: uuid('selected_option_id'),
    isCorrect: boolean('is_correct'),
    answeredAt: timestamp('answered_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('practice_attempt_answers_question_id_fk_idx').using(
      'btree',
      table.questionId.asc().nullsLast().op('uuid_ops'),
    ),
    index('practice_attempt_answers_selected_option_id_fk_idx').using(
      'btree',
      table.selectedOptionId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.attemptId],
      foreignColumns: [practiceAttemptsInApp.tenantId, practiceAttemptsInApp.id],
      name: 'practice_attempt_answers_attempt_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.questionId],
      foreignColumns: [questionsInApp.id],
      name: 'practice_attempt_answers_question_id_fkey',
    }),
    foreignKey({
      columns: [table.selectedOptionId],
      foreignColumns: [questionOptionsInApp.id],
      name: 'practice_attempt_answers_selected_option_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'practice_attempt_answers_tenant_id_fkey',
    }),
    primaryKey({
      columns: [table.attemptId, table.questionId],
      name: 'practice_attempt_answers_pkey',
    }),
    unique('practice_attempt_answers_attempt_id_position_key').on(
      table.tenantId,
      table.attemptId,
      table.position,
    ),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const learnerGuardiansInApp = app.table(
  'learner_guardians',
  {
    tenantId: uuid('tenant_id').notNull(),
    learnerId: uuid('learner_id').notNull(),
    guardianId: uuid('guardian_id').notNull(),
    relationship: guardianRelationshipInApp().notNull(),
    isPrimaryContact: boolean('is_primary_contact').default(false).notNull(),
    isPayer: boolean('is_payer').default(false).notNull(),
    canViewProgress: boolean('can_view_progress').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('learner_guardians_guardian_id_fk_idx').using(
      'btree',
      table.guardianId.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.guardianId],
      foreignColumns: [guardiansInApp.tenantId, guardiansInApp.id],
      name: 'learner_guardians_guardian_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.learnerId],
      foreignColumns: [learnersInApp.tenantId, learnersInApp.id],
      name: 'learner_guardians_learner_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'learner_guardians_tenant_id_fkey',
    }),
    primaryKey({ columns: [table.learnerId, table.guardianId], name: 'learner_guardians_pkey' }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const disruptionImpactsInApp = app.table(
  'disruption_impacts',
  {
    tenantId: uuid('tenant_id').notNull(),
    disruptionId: uuid('disruption_id').notNull(),
    lessonId: uuid('lesson_id').notNull(),
    resolution: impactResolutionInApp().default('pending').notNull(),
    suggestion: jsonb(),
    learnerNotifiedAt: timestamp('learner_notified_at', { withTimezone: true, mode: 'string' }),
    resolvedBy: uuid('resolved_by'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    index('disruption_impacts_lesson_id_fk_idx').using(
      'btree',
      table.lessonId.asc().nullsLast().op('uuid_ops'),
    ),
    index('disruption_impacts_resolved_by_fk_idx').using(
      'btree',
      table.resolvedBy.asc().nullsLast().op('uuid_ops'),
    ),
    foreignKey({
      columns: [table.tenantId, table.disruptionId],
      foreignColumns: [disruptionsInApp.tenantId, disruptionsInApp.id],
      name: 'disruption_impacts_disruption_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tenantId, table.lessonId],
      foreignColumns: [lessonsInApp.tenantId, lessonsInApp.id],
      name: 'disruption_impacts_lesson_id_fkey',
    }),
    foreignKey({
      columns: [table.resolvedBy],
      foreignColumns: [usersInApp.id],
      name: 'disruption_impacts_resolved_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'disruption_impacts_tenant_id_fkey',
    }),
    primaryKey({ columns: [table.disruptionId, table.lessonId], name: 'disruption_impacts_pkey' }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);

export const tenantMembershipsInApp = app.table(
  'tenant_memberships',
  {
    tenantId: uuid('tenant_id').notNull(),
    userId: uuid('user_id').notNull(),
    status: membershipStatusInApp().default('invited').notNull(),
    invitedBy: uuid('invited_by'),
    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'string' }),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (table) => [
    index('tenant_memberships_invited_by_fk_idx').using(
      'btree',
      table.invitedBy.asc().nullsLast().op('uuid_ops'),
    ),
    index('tenant_memberships_user_idx')
      .using('btree', table.userId.asc().nullsLast().op('uuid_ops'))
      .where(sql`(status = 'active'::membership_status)`),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [usersInApp.id],
      name: 'tenant_memberships_created_by_fkey',
    }),
    foreignKey({
      columns: [table.invitedBy],
      foreignColumns: [usersInApp.id],
      name: 'tenant_memberships_invited_by_fkey',
    }),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'tenant_memberships_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [usersInApp.id],
      name: 'tenant_memberships_updated_by_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'tenant_memberships_user_id_fkey',
    }).onDelete('cascade'),
    primaryKey({ columns: [table.tenantId, table.userId], name: 'tenant_memberships_pkey' }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
    check(
      'tenant_memberships_check',
      sql`(status <> 'active'::membership_status) OR (joined_at IS NOT NULL)`,
    ),
  ],
);

export const idempotencyKeysInApp = app.table(
  'idempotency_keys',
  {
    tenantId: uuid('tenant_id').notNull(),
    key: varchar({ length: 80 }).notNull(),
    userId: uuid('user_id').notNull(),
    method: varchar({ length: 8 }).notNull(),
    path: text().notNull(),
    requestSha256: char('request_sha256', { length: 64 }).notNull(),
    responseStatus: smallint('response_status'),
    responseBody: jsonb('response_body'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenantsInApp.id],
      name: 'idempotency_keys_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [usersInApp.id],
      name: 'idempotency_keys_user_id_fkey',
    }),
    primaryKey({ columns: [table.key, table.userId], name: 'idempotency_keys_pkey' }),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = current_tenant_id())`,
      withCheck: sql`(tenant_id = current_tenant_id())`,
    }),
  ],
);
export const vEnrollmentUsageInApp = app
  .view('v_enrollment_usage', {
    tenantId: uuid('tenant_id'),
    enrollmentId: uuid('enrollment_id'),
    componentType: courseComponentTypeInApp('component_type'),
    quantityTotal: smallint('quantity_total'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    consumed: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    booked: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    remaining: bigint({ mode: 'number' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total, count(l.id) FILTER (WHERE (l.status = ANY (ARRAY['completed'::lesson_status, 'late_cancelled'::lesson_status, 'no_show'::lesson_status])) AND NOT l.consumption_waived) AS consumed, count(l.id) FILTER (WHERE l.status = ANY (ARRAY['scheduled'::lesson_status, 'in_progress'::lesson_status])) AS booked, ee.quantity_total - count(l.id) FILTER (WHERE (l.status = ANY (ARRAY['completed'::lesson_status, 'late_cancelled'::lesson_status, 'no_show'::lesson_status])) AND NOT l.consumption_waived) - count(l.id) FILTER (WHERE l.status = ANY (ARRAY['scheduled'::lesson_status, 'in_progress'::lesson_status])) AS remaining FROM enrollment_entitlements ee LEFT JOIN lessons l ON l.enrollment_id = ee.enrollment_id AND l.tenant_id = ee.tenant_id AND l.billing_status = 'included'::lesson_billing_status AND (ee.component_type = 'practical_lesson'::course_component_type AND l.lesson_type = 'practical'::lesson_type OR ee.component_type = 'simulator_session'::course_component_type AND l.lesson_type = 'simulator'::lesson_type) WHERE ee.component_type = ANY (ARRAY['practical_lesson'::course_component_type, 'simulator_session'::course_component_type]) GROUP BY ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total`,
  );

export const vLearnerSkillProgressInApp = app
  .view('v_learner_skill_progress', {
    tenantId: uuid('tenant_id'),
    learnerId: uuid('learner_id'),
    skillId: uuid('skill_id'),
    level: skillLevelInApp(),
    instructorId: uuid('instructor_id'),
    assessedAt: timestamp('assessed_at', { withTimezone: true, mode: 'string' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT DISTINCT ON (l.learner_id, a.skill_id) l.tenant_id, l.learner_id, a.skill_id, a.level, r.instructor_id, r.submitted_at AS assessed_at FROM lesson_skill_assessments a JOIN lesson_reports r ON r.id = a.lesson_report_id AND r.tenant_id = a.tenant_id JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id ORDER BY l.learner_id, a.skill_id, r.submitted_at DESC`,
  );

export const vLearnerBalancesInApp = app
  .view('v_learner_balances', {
    tenantId: uuid('tenant_id'),
    learnerId: uuid('learner_id'),
    invoicedPaise: numeric('invoiced_paise'),
    paidPaise: numeric('paid_paise'),
    outstandingPaise: numeric('outstanding_paise'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT tenant_id, learner_id, COALESCE(sum(total_paise) FILTER (WHERE status <> 'void'::invoice_status AND status <> 'draft'::invoice_status), 0::numeric) AS invoiced_paise, COALESCE(sum(amount_paid_paise) FILTER (WHERE status <> 'void'::invoice_status AND status <> 'draft'::invoice_status), 0::numeric) AS paid_paise, COALESCE(sum(balance_paise) FILTER (WHERE status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status])), 0::numeric) AS outstanding_paise FROM invoices i GROUP BY tenant_id, learner_id`,
  );

export const vDuesAgeingInApp = app
  .view('v_dues_ageing', {
    tenantId: uuid('tenant_id'),
    invoiceId: uuid('invoice_id'),
    learnerId: uuid('learner_id'),
    invoiceNumber: varchar('invoice_number', { length: 30 }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    totalPaise: bigint('total_paise', { mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    balancePaise: bigint('balance_paise', { mode: 'number' }),
    dueDate: date('due_date'),
    daysOverdue: integer('days_overdue'),
    bucket: text(),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT tenant_id, id AS invoice_id, learner_id, invoice_number, total_paise, balance_paise, COALESCE(due_date, issue_date) AS due_date, GREATEST((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date), 0) AS days_overdue, CASE WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 0 THEN 'not_due'::text WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 30 THEN '0_30'::text WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 60 THEN '31_60'::text ELSE '60_plus'::text END AS bucket FROM invoices i WHERE (status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status])) AND balance_paise > 0`,
  );

export const vLicencePipelineInApp = app
  .view('v_licence_pipeline', {
    tenantId: uuid('tenant_id'),
    journeyId: uuid('journey_id'),
    learnerId: uuid('learner_id'),
    licenceClass: licenceClassInApp('licence_class'),
    stage: licenceStageInApp(),
    stageChangedAt: timestamp('stage_changed_at', { withTimezone: true, mode: 'string' }),
    llNumber: varchar('ll_number', { length: 30 }),
    llIssuedOn: date('ll_issued_on'),
    llExpiresOn: date('ll_expires_on'),
    dlEligibleFrom: date('dl_eligible_from'),
    llDaysLeft: integer('ll_days_left'),
    nextTestAt: timestamp('next_test_at', { withTimezone: true, mode: 'string' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT j.tenant_id, j.id AS journey_id, j.learner_id, j.licence_class, j.stage, j.stage_changed_at, ll.licence_number AS ll_number, ll.issued_on AS ll_issued_on, ll.expires_on AS ll_expires_on, ll.issued_on + setting_int(j.tenant_id, 'licence.ll_to_dl_min_days'::text, 30) AS dl_eligible_from, ll.expires_on - (now() AT TIME ZONE tenant_timezone(j.tenant_id))::date AS ll_days_left, nt.next_test_at FROM licence_journeys j LEFT JOIN licences ll ON ll.id = j.learner_licence_id AND ll.tenant_id = j.tenant_id LEFT JOIN LATERAL ( SELECT min(t.scheduled_at) AS next_test_at FROM rto_tests t WHERE t.journey_id = j.id AND t.tenant_id = j.tenant_id AND t.result = 'scheduled'::rto_test_result) nt ON true WHERE j.stage <> ALL (ARRAY['dl_issued'::licence_stage, 'withdrawn'::licence_stage])`,
  );

export const vExpiringItemsInApp = app
  .view('v_expiring_items', {
    tenantId: uuid('tenant_id'),
    itemType: text('item_type'),
    entityId: uuid('entity_id'),
    label: varchar(),
    expiresOn: date('expires_on'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT l.tenant_id, 'learner_licence'::text AS item_type, l.learner_id AS entity_id, l.licence_number AS label, l.expires_on FROM licences l WHERE l.kind = 'learner_licence'::licence_kind AND l.status = 'active'::licence_status UNION ALL SELECT d.tenant_id, 'vehicle_'::text || d.document_type::text AS item_type, d.vehicle_id AS entity_id, v.display_name AS label, d.expires_on FROM ( SELECT DISTINCT ON (vd.vehicle_id, vd.document_type) vd.tenant_id, vd.id, vd.vehicle_id, vd.document_type, vd.document_number, vd.issuer, vd.issued_on, vd.expires_on, vd.cost_paise, vd.file_id, vd.created_at, vd.updated_at, vd.created_by, vd.updated_by FROM vehicle_documents vd WHERE vd.expires_on IS NOT NULL ORDER BY vd.vehicle_id, vd.document_type, vd.expires_on DESC) d JOIN vehicles v ON v.id = d.vehicle_id AND v.tenant_id = d.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status UNION ALL SELECT s.tenant_id, 'vehicle_service_due'::text AS item_type, s.vehicle_id AS entity_id, v.display_name AS label, s.next_due_on AS expires_on FROM ( SELECT DISTINCT ON (sr.vehicle_id) sr.tenant_id, sr.id, sr.vehicle_id, sr.service_type, sr.status, sr.incident_id, sr.scheduled_for, sr.started_at, sr.completed_at, sr.odometer_km, sr.vendor_name, sr.description, sr.cost_paise, sr.bill_file_id, sr.next_due_on, sr.next_due_odometer_km, sr.created_at, sr.updated_at, sr.created_by, sr.updated_by FROM vehicle_service_records sr WHERE sr.status = 'completed'::service_status AND sr.next_due_on IS NOT NULL ORDER BY sr.vehicle_id, sr.completed_at DESC NULLS LAST) s JOIN vehicles v ON v.id = s.vehicle_id AND v.tenant_id = s.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status UNION ALL SELECT i.tenant_id, 'instructor_licence'::text AS item_type, i.id AS entity_id, i.employee_code AS label, i.driving_licence_expires_on AS expires_on FROM instructors i WHERE i.deleted_at IS NULL AND i.status = 'active'::instructor_status`,
  );

export const vVehicleCostsMonthlyInApp = app
  .view('v_vehicle_costs_monthly', {
    tenantId: uuid('tenant_id'),
    vehicleId: uuid('vehicle_id'),
    month: date(),
    fuelPaise: numeric('fuel_paise'),
    servicePaise: numeric('service_paise'),
    documentPaise: numeric('document_paise'),
    finePaise: numeric('fine_paise'),
    totalPaise: numeric('total_paise'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    kmDriven: bigint('km_driven', { mode: 'number' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`WITH costs AS ( SELECT f.tenant_id, f.vehicle_id, date_trunc('month'::text, (f.filled_at AT TIME ZONE tenant_timezone(f.tenant_id)))::date AS month, f.cost_paise AS fuel_paise, 0::bigint AS service_paise, 0::bigint AS document_paise, 0::bigint AS fine_paise FROM fuel_logs f UNION ALL SELECT s.tenant_id, s.vehicle_id, date_trunc('month'::text, (COALESCE(s.completed_at, s.started_at, s.scheduled_for::timestamp with time zone) AT TIME ZONE tenant_timezone(s.tenant_id)))::date AS date_trunc, 0, s.cost_paise, 0, 0 FROM vehicle_service_records s WHERE s.status = 'completed'::service_status UNION ALL SELECT d.tenant_id, d.vehicle_id, date_trunc('month'::text, d.issued_on::timestamp with time zone)::date AS date_trunc, 0, 0, COALESCE(d.cost_paise, 0::bigint) AS "coalesce", 0 FROM vehicle_documents d WHERE d.issued_on IS NOT NULL UNION ALL SELECT t.tenant_id, t.vehicle_id, date_trunc('month'::text, (t.offence_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date AS date_trunc, 0, 0, 0, t.amount_paise FROM traffic_fines t WHERE t.liability = 'school'::fine_liability ), km AS ( SELECT l.tenant_id, l.vehicle_id, date_trunc('month'::text, (l.starts_at AT TIME ZONE tenant_timezone(l.tenant_id)))::date AS month, COALESCE(sum(l.end_odometer_km - l.start_odometer_km), 0::bigint) AS km_driven FROM lessons l WHERE l.status = 'completed'::lesson_status AND l.end_odometer_km IS NOT NULL AND l.start_odometer_km IS NOT NULL GROUP BY l.tenant_id, l.vehicle_id, (date_trunc('month'::text, (l.starts_at AT TIME ZONE tenant_timezone(l.tenant_id)))::date) ) SELECT c.tenant_id, c.vehicle_id, c.month, sum(c.fuel_paise) AS fuel_paise, sum(c.service_paise) AS service_paise, sum(c.document_paise) AS document_paise, sum(c.fine_paise) AS fine_paise, sum(c.fuel_paise + c.service_paise + c.document_paise + c.fine_paise) AS total_paise, COALESCE(max(k.km_driven), 0::bigint) AS km_driven FROM costs c LEFT JOIN km k ON k.tenant_id = c.tenant_id AND k.vehicle_id = c.vehicle_id AND k.month = c.month GROUP BY c.tenant_id, c.vehicle_id, c.month`,
  );

export const vVehicleBreakdownsInApp = app
  .view('v_vehicle_breakdowns', {
    tenantId: uuid('tenant_id'),
    vehicleId: uuid('vehicle_id'),
    displayName: varchar('display_name', { length: 30 }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    breakdowns90D: bigint('breakdowns_90d', { mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    breakdowns30D: bigint('breakdowns_30d', { mode: 'number' }),
    downtimeHours90D: numeric('downtime_hours_90d'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT i.tenant_id, i.vehicle_id, v.display_name, count(*) AS breakdowns_90d, count(*) FILTER (WHERE i.reported_at >= (now() - '30 days'::interval)) AS breakdowns_30d, COALESCE(round(sum(EXTRACT(epoch FROM COALESCE(i.resolved_at, now()) - i.reported_at) / 3600::numeric), 1), 0::numeric) AS downtime_hours_90d FROM vehicle_incidents i JOIN vehicles v ON v.id = i.vehicle_id AND v.tenant_id = i.tenant_id WHERE i.incident_type = 'breakdown'::incident_type AND i.reported_at >= (now() - '90 days'::interval) GROUP BY i.tenant_id, i.vehicle_id, v.display_name`,
  );

export const vFirstAttemptPassRateInApp = app
  .view('v_first_attempt_pass_rate', {
    tenantId: uuid('tenant_id'),
    month: date(),
    testType: rtoTestTypeInApp('test_type'),
    courseId: uuid('course_id'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    passed: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    decided: bigint({ mode: 'number' }),
    passRatePct: numeric('pass_rate_pct'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT t.tenant_id, date_trunc('month'::text, (t.scheduled_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date AS month, t.test_type, e.course_id, count(*) FILTER (WHERE t.result = 'passed'::rto_test_result) AS passed, count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result])) AS decided, CASE WHEN count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result])) = 0 THEN NULL::numeric ELSE round(100.0 * count(*) FILTER (WHERE t.result = 'passed'::rto_test_result)::numeric / count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result]))::numeric, 1) END AS pass_rate_pct FROM rto_tests t JOIN licence_journeys j ON j.id = t.journey_id AND j.tenant_id = t.tenant_id LEFT JOIN enrollments e ON e.id = j.enrollment_id AND e.tenant_id = j.tenant_id WHERE t.attempt_number = 1 GROUP BY t.tenant_id, (date_trunc('month'::text, (t.scheduled_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date), t.test_type, e.course_id`,
  );

export const vEnquiryFunnelInApp = app
  .view('v_enquiry_funnel', {
    tenantId: uuid('tenant_id'),
    month: date(),
    source: enquirySourceInApp(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    enquiries: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    reachedTrial: bigint('reached_trial', { mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    converted: bigint({ mode: 'number' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT tenant_id, date_trunc('month'::text, (created_at AT TIME ZONE tenant_timezone(tenant_id)))::date AS month, source, count(*) AS enquiries, count(*) FILTER (WHERE (status = ANY (ARRAY['trial_scheduled'::enquiry_status, 'trial_completed'::enquiry_status, 'converted'::enquiry_status])) OR (EXISTS ( SELECT 1 FROM lessons l WHERE l.enquiry_id = q.id AND l.tenant_id = q.tenant_id))) AS reached_trial, count(*) FILTER (WHERE status = 'converted'::enquiry_status) AS converted FROM enquiries q GROUP BY tenant_id, (date_trunc('month'::text, (created_at AT TIME ZONE tenant_timezone(tenant_id)))::date), source`,
  );

export const vInstructorHoursInApp = app
  .view('v_instructor_hours', {
    tenantId: uuid('tenant_id'),
    instructorId: uuid('instructor_id'),
    month: date(),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    lessons: bigint({ mode: 'number' }),
    taughtMinutes: integer('taught_minutes'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT tenant_id, instructor_id, date_trunc('month'::text, (starts_at AT TIME ZONE tenant_timezone(tenant_id)))::date AS month, count(*) AS lessons, sum(EXTRACT(epoch FROM ends_at - starts_at) / 60::numeric)::integer AS taught_minutes FROM lessons l WHERE status = ANY (ARRAY['completed'::lesson_status, 'no_show'::lesson_status, 'late_cancelled'::lesson_status]) GROUP BY tenant_id, instructor_id, (date_trunc('month'::text, (starts_at AT TIME ZONE tenant_timezone(tenant_id)))::date)`,
  );

export const vReadinessInApp = app
  .view('v_readiness', {
    tenantId: uuid('tenant_id'),
    learnerId: uuid('learner_id'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    attemptsConsidered: bigint('attempts_considered', { mode: 'number' }),
    avgPct: numeric('avg_pct'),
    llReady: boolean('ll_ready'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    coreTotal: bigint('core_total', { mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    coreCompetent: bigint('core_competent', { mode: 'number' }),
    coreSkillsReady: boolean('core_skills_ready'),
    instructorRecommends: boolean('instructor_recommends'),
    dlReady: boolean('dl_ready'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT le.tenant_id, le.id AS learner_id, mt.attempts_considered, mt.avg_pct, mt.attempts_considered >= rr.last_n AND mt.avg_pct >= rr.min_pct::numeric AS ll_ready, sk.core_total, sk.core_competent, sk.core_total > 0 AND sk.core_total = sk.core_competent AS core_skills_ready, COALESCE(lr.recommends_test_readiness, false) AS instructor_recommends, sk.core_total > 0 AND sk.core_total = sk.core_competent AND COALESCE(lr.recommends_test_readiness, false) AS dl_ready FROM learners le CROSS JOIN LATERAL ( SELECT COALESCE((setting_json(le.tenant_id, 'assessments.ll_ready_rule'::text) ->> 'last_n'::text)::integer, 3) AS last_n, COALESCE((setting_json(le.tenant_id, 'assessments.ll_ready_rule'::text) ->> 'min_pct'::text)::integer, 80) AS min_pct) rr LEFT JOIN LATERAL ( SELECT count(*) AS attempts_considered, COALESCE(round(avg(100.0 * a.score::numeric / a.question_count::numeric), 1), 0::numeric) AS avg_pct FROM ( SELECT pa.score, pa.question_count, row_number() OVER (ORDER BY pa.submitted_at DESC) AS rn FROM practice_attempts pa WHERE pa.learner_id = le.id AND pa.tenant_id = le.tenant_id AND pa.mode = 'mock_ll_test'::practice_mode AND pa.status = 'submitted'::practice_attempt_status) a WHERE a.rn <= rr.last_n) mt ON true LEFT JOIN LATERAL ( SELECT count(*) FILTER (WHERE s.is_core_for_test) AS core_total, count(*) FILTER (WHERE s.is_core_for_test AND (p.level = ANY (ARRAY['competent'::skill_level, 'test_ready'::skill_level]))) AS core_competent FROM v_learner_skill_progress p JOIN skills s ON s.id = p.skill_id WHERE p.learner_id = le.id AND p.tenant_id = le.tenant_id) sk ON true LEFT JOIN LATERAL ( SELECT r.recommends_test_readiness FROM lesson_reports r JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id WHERE l.learner_id = le.id AND l.tenant_id = le.tenant_id ORDER BY r.submitted_at DESC LIMIT 1) lr ON true WHERE le.deleted_at IS NULL`,
  );

export const vDailyRevenueInApp = app
  .view('v_daily_revenue', {
    tenantId: uuid('tenant_id'),
    day: date(),
    lineType: invoiceLineTypeInApp('line_type'),
    courseId: uuid('course_id'),
    taxablePaise: numeric('taxable_paise'),
    gstPaise: numeric('gst_paise'),
    governmentFeePaise: numeric('government_fee_paise'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT i.tenant_id, i.issue_date AS day, il.line_type, e.course_id, sum(il.taxable_value_paise) AS taxable_paise, sum(il.cgst_paise + il.sgst_paise + il.igst_paise) AS gst_paise, sum( CASE WHEN il.line_type = 'government_fee'::invoice_line_type THEN il.line_total_paise ELSE 0::bigint END) AS government_fee_paise FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id AND i.tenant_id = il.tenant_id LEFT JOIN enrollments e ON e.id = il.enrollment_id AND e.tenant_id = il.tenant_id WHERE i.status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status, 'paid'::invoice_status]) GROUP BY i.tenant_id, i.issue_date, il.line_type, e.course_id`,
  );

export const vDailyCollectionsInApp = app
  .view('v_daily_collections', {
    tenantId: uuid('tenant_id'),
    day: date(),
    method: paymentMethodInApp(),
    collectedPaise: numeric('collected_paise'),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    payments: bigint({ mode: 'number' }),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT tenant_id, (received_at AT TIME ZONE tenant_timezone(tenant_id))::date AS day, method, sum(amount_paise - refunded_paise) AS collected_paise, count(*) AS payments FROM payments p WHERE status = ANY (ARRAY['completed'::payment_status, 'partially_refunded'::payment_status]) GROUP BY tenant_id, ((received_at AT TIME ZONE tenant_timezone(tenant_id))::date), method`,
  );

export const vTenantUsageInApp = app
  .view('v_tenant_usage', {
    tenantId: uuid('tenant_id'),
    slug: varchar({ length: 30 }),
    name: text(),
    status: tenantStatusInApp(),
    planCode: varchar('plan_code', { length: 30 }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    vehicles: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    instructors: bigint({ mode: 'number' }),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    activeLearners: bigint('active_learners', { mode: 'number' }),
    maxVehicles: integer('max_vehicles'),
    maxInstructors: integer('max_instructors'),
    maxActiveLearners: integer('max_active_learners'),
  })
  .with({ securityInvoker: true })
  .as(
    sql`SELECT t.id AS tenant_id, t.slug, t.name, t.status, p.code AS plan_code, ( SELECT count(*) AS count FROM vehicles v WHERE v.tenant_id = t.id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status) AS vehicles, ( SELECT count(*) AS count FROM instructors i WHERE i.tenant_id = t.id AND i.deleted_at IS NULL AND i.status = 'active'::instructor_status) AS instructors, ( SELECT count(*) AS count FROM learners l WHERE l.tenant_id = t.id AND l.deleted_at IS NULL AND l.status = 'active'::learner_status) AS active_learners, COALESCE((t.plan_overrides ->> 'max_vehicles'::text)::integer, p.max_vehicles) AS max_vehicles, COALESCE((t.plan_overrides ->> 'max_instructors'::text)::integer, p.max_instructors) AS max_instructors, COALESCE((t.plan_overrides ->> 'max_active_learners'::text)::integer, p.max_active_learners) AS max_active_learners FROM tenants t JOIN plans p ON p.id = t.plan_id`,
  );
