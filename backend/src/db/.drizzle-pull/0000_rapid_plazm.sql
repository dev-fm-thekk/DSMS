-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE SCHEMA "app";
--> statement-breakpoint
CREATE TYPE "app"."address_label" AS ENUM('home', 'work', 'college', 'other');--> statement-breakpoint
CREATE TYPE "app"."agreement_status" AS ENUM('pending', 'signed', 'voided');--> statement-breakpoint
CREATE TYPE "app"."attendance_status" AS ENUM('registered', 'attended', 'absent', 'excused');--> statement-breakpoint
CREATE TYPE "app"."audit_action" AS ENUM('create', 'update', 'delete', 'status_change', 'login', 'logout', 'export', 'share', 'view_sensitive');--> statement-breakpoint
CREATE TYPE "app"."booking_channel" AS ENUM('learner_app', 'guardian_app', 'staff_portal', 'system');--> statement-breakpoint
CREATE TYPE "app"."cancellation_actor" AS ENUM('learner', 'guardian', 'staff', 'instructor', 'system');--> statement-breakpoint
CREATE TYPE "app"."cancellation_reason" AS ENUM('learner_request', 'learner_unwell', 'instructor_unavailable', 'vehicle_unavailable', 'weather', 'emergency', 'other');--> statement-breakpoint
CREATE TYPE "app"."class_session_status" AS ENUM('scheduled', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."class_type" AS ENUM('theory', 'road_signs');--> statement-breakpoint
CREATE TYPE "app"."course_component_type" AS ENUM('practical_lesson', 'theory_class', 'road_signs_class', 'simulator_session', 'home_pickup', 'licence_assistance', 'rto_test_booking', 'test_day_vehicle');--> statement-breakpoint
CREATE TYPE "app"."course_pricing_model" AS ENUM('package', 'per_session');--> statement-breakpoint
CREATE TYPE "app"."disruption_status" AS ENUM('open', 'resolving', 'resolved');--> statement-breakpoint
CREATE TYPE "app"."disruption_type" AS ENUM('instructor_absence', 'vehicle_breakdown', 'vehicle_maintenance', 'weather', 'other');--> statement-breakpoint
CREATE TYPE "app"."document_status" AS ENUM('pending_review', 'verified', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "app"."document_type" AS ENUM('aadhaar_card', 'pan_card', 'passport', 'voter_id', 'existing_driving_licence', 'learner_licence', 'address_proof', 'passport_photo', 'signature', 'age_proof', 'medical_certificate', 'signed_enrollment_form', 'other');--> statement-breakpoint
CREATE TYPE "app"."employment_type" AS ENUM('full_time', 'part_time', 'contract');--> statement-breakpoint
CREATE TYPE "app"."enquiry_activity_type" AS ENUM('call', 'whatsapp', 'sms', 'email', 'visit', 'note', 'status_change');--> statement-breakpoint
CREATE TYPE "app"."enquiry_lost_reason" AS ENUM('price', 'timing', 'location', 'chose_competitor', 'unreachable', 'not_interested', 'underage', 'other');--> statement-breakpoint
CREATE TYPE "app"."enquiry_source" AS ENUM('phone_call', 'walk_in', 'whatsapp', 'website', 'referral', 'social_media', 'existing_learner', 'other');--> statement-breakpoint
CREATE TYPE "app"."enquiry_status" AS ENUM('new', 'contacted', 'follow_up', 'trial_scheduled', 'trial_completed', 'converted', 'lost');--> statement-breakpoint
CREATE TYPE "app"."enrollment_status" AS ENUM('draft', 'active', 'on_hold', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."fine_liability" AS ENUM('undetermined', 'school', 'instructor', 'learner');--> statement-breakpoint
CREATE TYPE "app"."fine_status" AS ENUM('received', 'driver_identified', 'paid', 'recovered', 'disputed', 'waived');--> statement-breakpoint
CREATE TYPE "app"."fuel_type" AS ENUM('petrol', 'diesel', 'cng', 'electric', 'hybrid', 'none');--> statement-breakpoint
CREATE TYPE "app"."fuel_unit" AS ENUM('litre', 'kg', 'kwh');--> statement-breakpoint
CREATE TYPE "app"."gender" AS ENUM('female', 'male', 'other', 'undisclosed');--> statement-breakpoint
CREATE TYPE "app"."gender_preference" AS ENUM('any', 'female', 'male');--> statement-breakpoint
CREATE TYPE "app"."guardian_relationship" AS ENUM('father', 'mother', 'spouse', 'sibling', 'legal_guardian', 'other');--> statement-breakpoint
CREATE TYPE "app"."impact_resolution" AS ENUM('pending', 'instructor_reassigned', 'vehicle_reassigned', 'rescheduled', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."incident_severity" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "app"."incident_status" AS ENUM('reported', 'acknowledged', 'in_progress', 'resolved', 'closed');--> statement-breakpoint
CREATE TYPE "app"."incident_type" AS ENUM('breakdown', 'accident', 'damage', 'theft', 'other');--> statement-breakpoint
CREATE TYPE "app"."installment_status" AS ENUM('upcoming', 'due', 'paid', 'overdue', 'waived');--> statement-breakpoint
CREATE TYPE "app"."installment_trigger" AS ENUM('on_enrollment', 'before_ll_test', 'before_dl_test', 'fixed_date');--> statement-breakpoint
CREATE TYPE "app"."instructor_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "app"."invoice_line_type" AS ENUM('course_fee', 'extra_lesson', 'refresher_lesson', 'trial_lesson', 'licence_service_fee', 'government_fee', 'fine_recovery', 'other');--> statement-breakpoint
CREATE TYPE "app"."invoice_status" AS ENUM('draft', 'issued', 'partially_paid', 'paid', 'void');--> statement-breakpoint
CREATE TYPE "app"."learner_status" AS ENUM('prospect', 'active', 'completed', 'inactive');--> statement-breakpoint
CREATE TYPE "app"."leave_status" AS ENUM('pending', 'approved', 'rejected', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."leave_type" AS ENUM('sick', 'casual', 'planned', 'emergency', 'other');--> statement-breakpoint
CREATE TYPE "app"."lesson_billing_status" AS ENUM('included', 'billable', 'invoiced', 'waived', 'complimentary');--> statement-breakpoint
CREATE TYPE "app"."lesson_event_type" AS ENUM('created', 'rescheduled', 'instructor_changed', 'vehicle_changed', 'cancelled', 'started', 'completed', 'marked_no_show', 'consumption_waived', 'reminder_sent');--> statement-breakpoint
CREATE TYPE "app"."lesson_status" AS ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'late_cancelled', 'no_show');--> statement-breakpoint
CREATE TYPE "app"."lesson_type" AS ENUM('trial', 'practical', 'simulator', 'refresher', 'test_day');--> statement-breakpoint
CREATE TYPE "app"."licence_class" AS ENUM('mcwog', 'mcwg', 'lmv');--> statement-breakpoint
CREATE TYPE "app"."licence_kind" AS ENUM('learner_licence', 'driving_licence');--> statement-breakpoint
CREATE TYPE "app"."licence_source" AS ENUM('obtained_via_school', 'external');--> statement-breakpoint
CREATE TYPE "app"."licence_stage" AS ENUM('documents_pending', 'documents_verified', 'll_applied', 'll_test_scheduled', 'll_test_failed', 'll_issued', 'dl_test_booked', 'dl_test_failed', 'dl_test_passed', 'dl_issued', 'll_expired', 'withdrawn');--> statement-breakpoint
CREATE TYPE "app"."licence_status" AS ENUM('active', 'expired', 'superseded', 'revoked');--> statement-breakpoint
CREATE TYPE "app"."membership_status" AS ENUM('invited', 'active', 'suspended', 'removed');--> statement-breakpoint
CREATE TYPE "app"."notification_channel" AS ENUM('in_app', 'push', 'sms', 'whatsapp', 'email');--> statement-breakpoint
CREATE TYPE "app"."notification_status" AS ENUM('queued', 'sent', 'delivered', 'failed', 'read');--> statement-breakpoint
CREATE TYPE "app"."notification_type" AS ENUM('enquiry_follow_up_due', 'trial_lesson_booked', 'enrollment_confirmed', 'agreement_signature_requested', 'lesson_booked', 'lesson_rescheduled', 'lesson_cancelled', 'lesson_reassigned', 'lesson_reminder', 'lesson_report_published', 'instructor_daily_schedule', 'leave_request_submitted', 'leave_request_decided', 'vehicle_breakdown_reported', 'vehicle_document_expiring', 'vehicle_service_due', 'traffic_fine_recorded', 'll_expiring', 'dl_test_eligible', 'rto_test_reminder', 'rto_test_result', 'invoice_issued', 'payment_due', 'payment_overdue', 'payment_received', 'review_request', 'course_offer', 'tenant_status_changed');--> statement-breakpoint
CREATE TYPE "app"."otp_purpose" AS ENUM('login', 'verify_phone', 'verify_email', 'reset_password', 'signup');--> statement-breakpoint
CREATE TYPE "app"."payment_method" AS ENUM('cash', 'card', 'upi', 'bank_transfer', 'cheque', 'online_gateway');--> statement-breakpoint
CREATE TYPE "app"."payment_plan" AS ENUM('full_upfront', 'split_50_50', 'custom');--> statement-breakpoint
CREATE TYPE "app"."payment_status" AS ENUM('pending', 'completed', 'failed', 'refunded', 'partially_refunded');--> statement-breakpoint
CREATE TYPE "app"."payroll_line_type" AS ENUM('lesson', 'class_session', 'test_day_duty', 'bonus', 'deduction', 'fine_recovery');--> statement-breakpoint
CREATE TYPE "app"."payroll_period_status" AS ENUM('draft', 'finalized', 'paid');--> statement-breakpoint
CREATE TYPE "app"."practice_attempt_status" AS ENUM('in_progress', 'submitted', 'expired');--> statement-breakpoint
CREATE TYPE "app"."practice_mode" AS ENUM('mock_ll_test', 'category_practice');--> statement-breakpoint
CREATE TYPE "app"."preferred_language" AS ENUM('en', 'mr', 'hi');--> statement-breakpoint
CREATE TYPE "app"."question_category" AS ENUM('road_signs', 'traffic_rules', 'road_safety', 'vehicle_basics', 'first_aid_emergency');--> statement-breakpoint
CREATE TYPE "app"."report_type" AS ENUM('owner_dashboard', 'revenue', 'dues', 'fleet_costs', 'pass_rates', 'enquiry_conversion', 'instructor_hours');--> statement-breakpoint
CREATE TYPE "app"."reservation_source" AS ENUM('lesson', 'class_session', 'instructor_leave', 'vehicle_service', 'vehicle_incident');--> statement-breakpoint
CREATE TYPE "app"."rto_test_result" AS ENUM('scheduled', 'passed', 'failed', 'absent', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."rto_test_type" AS ENUM('ll_online_test', 'dl_driving_test');--> statement-breakpoint
CREATE TYPE "app"."service_status" AS ENUM('scheduled', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."service_type" AS ENUM('periodic_service', 'repair', 'breakdown_repair', 'tyre_replacement', 'battery_replacement', 'inspection', 'other');--> statement-breakpoint
CREATE TYPE "app"."signer_relation" AS ENUM('self', 'guardian');--> statement-breakpoint
CREATE TYPE "app"."skill_category" AS ENUM('vehicle_control', 'manoeuvres', 'road_awareness', 'rules_and_signals', 'safety');--> statement-breakpoint
CREATE TYPE "app"."skill_level" AS ENUM('not_started', 'introduced', 'needs_practice', 'competent', 'test_ready');--> statement-breakpoint
CREATE TYPE "app"."storage_provider" AS ENUM('local', 's3');--> statement-breakpoint
CREATE TYPE "app"."tax_treatment" AS ENUM('taxable', 'exempt', 'pure_agent');--> statement-breakpoint
CREATE TYPE "app"."tenant_status" AS ENUM('trialing', 'active', 'past_due', 'suspended', 'cancelled');--> statement-breakpoint
CREATE TYPE "app"."time_preference" AS ENUM('early_morning', 'morning', 'afternoon', 'evening', 'flexible');--> statement-breakpoint
CREATE TYPE "app"."token_purpose" AS ENUM('user_invite', 'agreement_signing', 'report_share');--> statement-breakpoint
CREATE TYPE "app"."traffic_offence_type" AS ENUM('red_light_violation', 'over_speeding', 'no_parking', 'wrong_side_driving', 'no_helmet', 'no_seatbelt', 'mobile_phone_use', 'lane_violation', 'other');--> statement-breakpoint
CREATE TYPE "app"."transmission_type" AS ENUM('manual', 'automatic');--> statement-breakpoint
CREATE TYPE "app"."user_role" AS ENUM('owner', 'manager', 'office_staff', 'instructor', 'learner', 'guardian');--> statement-breakpoint
CREATE TYPE "app"."user_status" AS ENUM('invited', 'active', 'suspended', 'deactivated');--> statement-breakpoint
CREATE TYPE "app"."vehicle_document_type" AS ENUM('registration_certificate', 'insurance', 'puc_certificate', 'fitness_certificate', 'road_tax', 'permit');--> statement-breakpoint
CREATE TYPE "app"."vehicle_status" AS ENUM('active', 'in_maintenance', 'out_of_service', 'retired');--> statement-breakpoint
CREATE TYPE "app"."vehicle_type" AS ENUM('car', 'scooter', 'simulator');--> statement-breakpoint
CREATE TYPE "app"."vehicle_usage_purpose" AS ENUM('lesson', 'rto_test', 'service_trip', 'fuel_trip', 'transfer', 'other');--> statement-breakpoint
CREATE TABLE "app"."access_tokens" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purpose" "app"."token_purpose" NOT NULL,
	"token_hash" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"max_uses" integer,
	"use_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_tokens_token_hash_key" UNIQUE("tenant_id","token_hash"),
	CONSTRAINT "access_tokens_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "access_tokens_max_uses_check" CHECK (max_uses > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."access_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"family_id" uuid NOT NULL,
	"user_agent" text,
	"ip" "inet",
	"expires_at" timestamp with time zone NOT NULL,
	"rotated_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoke_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_sessions_refresh_token_hash_key" UNIQUE("refresh_token_hash")
);
--> statement-breakpoint
CREATE TABLE "app"."otp_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"destination" text NOT NULL,
	"purpose" "app"."otp_purpose" NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"ip" "inet",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "otp_challenges_attempts_check" CHECK ((attempts >= 0) AND (attempts <= 5))
);
--> statement-breakpoint
CREATE TABLE "app"."users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"email" "citext",
	"phone" varchar(16),
	"password_hash" text,
	"status" "app"."user_status" DEFAULT 'invited' NOT NULL,
	"gender" "app"."gender",
	"preferred_language" "app"."preferred_language" DEFAULT 'en' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"phone_verified_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_full_name_check" CHECK ((length(btrim(full_name)) >= 2) AND (length(btrim(full_name)) <= 120)),
	CONSTRAINT "users_phone_check" CHECK ((phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text),
	CONSTRAINT "users_check" CHECK ((email IS NOT NULL) OR (phone IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."files" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" "app"."storage_provider" NOT NULL,
	"bucket" text NOT NULL,
	"object_key" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"checksum_sha256" char(64) NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "files_provider_bucket_object_key_key" UNIQUE("tenant_id","provider","bucket","object_key"),
	CONSTRAINT "files_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "files_mime_type_check" CHECK (mime_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text, 'application/pdf'::text])),
	CONSTRAINT "files_size_bytes_check" CHECK ((size_bytes >= 1) AND (size_bytes <= 10485760))
);
--> statement-breakpoint
ALTER TABLE "app"."files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."tenant_profile" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"legal_name" text NOT NULL,
	"display_name" text NOT NULL,
	"gstin" varchar(15),
	"state_code" char(2) NOT NULL,
	"address" text NOT NULL,
	"city" text,
	"pincode" char(6),
	"phone" varchar(16),
	"email" "citext",
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"brand_colour" char(7),
	"logo_file_id" uuid,
	"invoice_prefix" varchar(8) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "tenant_profile_gstin_check" CHECK ((gstin)::text ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'::text),
	CONSTRAINT "tenant_profile_brand_colour_check" CHECK (brand_colour ~ '^#[0-9A-Fa-f]{6}$'::text)
);
--> statement-breakpoint
ALTER TABLE "app"."tenant_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."instructors" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"employee_code" varchar(20) NOT NULL,
	"gender" "app"."gender" NOT NULL,
	"driving_licence_number" varchar(20) NOT NULL,
	"driving_licence_expires_on" date NOT NULL,
	"instructor_certificate_no" varchar(30),
	"employment_type" "app"."employment_type" DEFAULT 'full_time' NOT NULL,
	"status" "app"."instructor_status" DEFAULT 'active' NOT NULL,
	"joined_on" date NOT NULL,
	"left_on" date,
	"bio" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "instructors_user_id_key" UNIQUE("tenant_id","user_id"),
	CONSTRAINT "instructors_employee_code_key" UNIQUE("tenant_id","employee_code"),
	CONSTRAINT "instructors_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "instructors_check" CHECK ((left_on IS NULL) OR (left_on >= joined_on))
);
--> statement-breakpoint
ALTER TABLE "app"."instructors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."instructor_pay_rates" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instructor_id" uuid NOT NULL,
	"hourly_rate_paise" bigint NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "instructor_pay_rates_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "instructor_pay_rates_hourly_rate_paise_check" CHECK (hourly_rate_paise > 0),
	CONSTRAINT "instructor_pay_rates_check" CHECK ((effective_to IS NULL) OR (effective_to >= effective_from))
);
--> statement-breakpoint
ALTER TABLE "app"."instructor_pay_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."shift_templates" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(20) NOT NULL,
	"name" text NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "shift_templates_code_key" UNIQUE("tenant_id","code"),
	CONSTRAINT "shift_templates_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "shift_templates_check" CHECK (end_time > start_time)
);
--> statement-breakpoint
ALTER TABLE "app"."shift_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."instructor_shift_assignments" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instructor_id" uuid NOT NULL,
	"shift_template_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "instructor_shift_assignments_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "instructor_shift_assignments_weekday_check" CHECK ((weekday >= 1) AND (weekday <= 7)),
	CONSTRAINT "instructor_shift_assignments_check" CHECK ((effective_to IS NULL) OR (effective_to >= effective_from))
);
--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."vehicle_documents" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"document_type" "app"."vehicle_document_type" NOT NULL,
	"document_number" varchar(50),
	"issuer" text,
	"issued_on" date,
	"expires_on" date,
	"cost_paise" bigint,
	"file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "vehicle_documents_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "vehicle_documents_cost_paise_check" CHECK (cost_paise >= 0),
	CONSTRAINT "vehicle_documents_check" CHECK ((expires_on IS NULL) OR (issued_on IS NULL) OR (expires_on > issued_on))
);
--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."instructor_leaves" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instructor_id" uuid NOT NULL,
	"leave_type" "app"."leave_type" NOT NULL,
	"status" "app"."leave_status" DEFAULT 'pending' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"reason" text,
	"requested_by" uuid NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "instructor_leaves_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "instructor_leaves_check" CHECK (ends_at > starts_at),
	CONSTRAINT "instructor_leaves_check1" CHECK ((status = ANY (ARRAY['approved'::leave_status, 'rejected'::leave_status])) = (decided_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."vehicles" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" varchar(30) NOT NULL,
	"vehicle_type" "app"."vehicle_type" NOT NULL,
	"registration_number" varchar(12),
	"make" text,
	"model" text,
	"manufacture_year" smallint,
	"colour" text,
	"fuel_type" "app"."fuel_type" NOT NULL,
	"transmission" "app"."transmission_type",
	"is_dual_control" boolean DEFAULT false NOT NULL,
	"status" "app"."vehicle_status" DEFAULT 'active' NOT NULL,
	"odometer_km" integer DEFAULT 0 NOT NULL,
	"purchased_on" date,
	"purchase_price_paise" bigint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "vehicles_display_name_key" UNIQUE("tenant_id","display_name"),
	CONSTRAINT "vehicles_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "vehicles_registration_number_check" CHECK ((registration_number)::text ~ '^[A-Z0-9]{6,12}$'::text),
	CONSTRAINT "vehicles_manufacture_year_check" CHECK ((manufacture_year >= 1990) AND (manufacture_year <= 2100)),
	CONSTRAINT "vehicles_odometer_km_check" CHECK (odometer_km >= 0),
	CONSTRAINT "vehicles_purchase_price_paise_check" CHECK (purchase_price_paise >= 0),
	CONSTRAINT "vehicles_check" CHECK ((vehicle_type = 'simulator'::vehicle_type) OR (registration_number IS NOT NULL)),
	CONSTRAINT "vehicles_check1" CHECK ((vehicle_type <> 'car'::vehicle_type) OR is_dual_control)
);
--> statement-breakpoint
ALTER TABLE "app"."vehicles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."schema_migrations" (
	"id" text PRIMARY KEY NOT NULL,
	"checksum" text NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."vehicle_service_records" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"service_type" "app"."service_type" NOT NULL,
	"status" "app"."service_status" DEFAULT 'scheduled' NOT NULL,
	"incident_id" uuid,
	"scheduled_for" date,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"odometer_km" integer,
	"vendor_name" text,
	"description" text,
	"cost_paise" bigint DEFAULT 0 NOT NULL,
	"bill_file_id" uuid,
	"next_due_on" date,
	"next_due_odometer_km" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "vehicle_service_records_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "vehicle_service_records_odometer_km_check" CHECK (odometer_km >= 0),
	CONSTRAINT "vehicle_service_records_cost_paise_check" CHECK (cost_paise >= 0),
	CONSTRAINT "vehicle_service_records_next_due_odometer_km_check" CHECK (next_due_odometer_km >= 0),
	CONSTRAINT "vehicle_service_records_check" CHECK ((completed_at IS NULL) OR (started_at IS NULL) OR (completed_at >= started_at)),
	CONSTRAINT "vehicle_service_records_check1" CHECK ((status <> 'completed'::service_status) OR (completed_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."fuel_logs" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"filled_at" timestamp with time zone NOT NULL,
	"quantity" numeric(8, 2) NOT NULL,
	"unit" "app"."fuel_unit" DEFAULT 'litre' NOT NULL,
	"cost_paise" bigint NOT NULL,
	"odometer_km" integer NOT NULL,
	"payment_method" "app"."payment_method",
	"filled_by" uuid NOT NULL,
	"receipt_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "fuel_logs_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "fuel_logs_quantity_check" CHECK (quantity > (0)::numeric),
	CONSTRAINT "fuel_logs_cost_paise_check" CHECK (cost_paise > 0),
	CONSTRAINT "fuel_logs_odometer_km_check" CHECK (odometer_km >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enquiry_activities" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"activity_type" "app"."enquiry_activity_type" NOT NULL,
	"notes" text,
	"from_status" "app"."enquiry_status",
	"to_status" "app"."enquiry_status",
	"next_follow_up_at" timestamp with time zone,
	"performed_by" uuid NOT NULL,
	"performed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enquiry_activities_tenant_id_id_key" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "app"."enquiry_activities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enquiries" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(24),
	"full_name" text NOT NULL,
	"phone" varchar(16) NOT NULL,
	"alt_phone" varchar(16),
	"email" "citext",
	"source" "app"."enquiry_source" NOT NULL,
	"status" "app"."enquiry_status" DEFAULT 'new' NOT NULL,
	"interested_course_id" uuid,
	"vehicle_type_interest" "app"."vehicle_type",
	"has_learner_licence" boolean,
	"has_driving_licence" boolean,
	"date_of_birth" date,
	"preferred_time" time_preference,
	"preferred_instructor_gender" "app"."gender_preference" DEFAULT 'any' NOT NULL,
	"pickup_required" boolean DEFAULT false NOT NULL,
	"pickup_address_text" text,
	"pickup_latitude" numeric(9, 6),
	"pickup_longitude" numeric(9, 6),
	"enquirer_name" text,
	"enquirer_relationship" "app"."guardian_relationship",
	"assigned_to" uuid,
	"next_follow_up_at" timestamp with time zone,
	"lost_reason" "app"."enquiry_lost_reason",
	"lost_notes" text,
	"learner_id" uuid,
	"converted_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "enquiries_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "enquiries_code_key" UNIQUE("tenant_id","code"),
	CONSTRAINT "enquiries_phone_check" CHECK ((phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text),
	CONSTRAINT "enquiries_vehicle_type_interest_check" CHECK (vehicle_type_interest <> 'simulator'::vehicle_type),
	CONSTRAINT "enquiries_check" CHECK ((status = 'lost'::enquiry_status) = (lost_reason IS NOT NULL)),
	CONSTRAINT "enquiries_check1" CHECK ((status = 'converted'::enquiry_status) = (converted_at IS NOT NULL)),
	CONSTRAINT "enquiries_code_present" CHECK (code IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "app"."enquiries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."learners" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(24),
	"user_id" uuid,
	"full_name" text NOT NULL,
	"date_of_birth" date,
	"gender" "app"."gender",
	"phone" varchar(16) NOT NULL,
	"alt_phone" varchar(16),
	"email" "citext",
	"preferred_language" "app"."preferred_language" DEFAULT 'en' NOT NULL,
	"preferred_instructor_gender" "app"."gender_preference" DEFAULT 'any' NOT NULL,
	"preferred_transmission" "app"."transmission_type",
	"emergency_contact_name" text,
	"emergency_contact_phone" varchar(16),
	"status" "app"."learner_status" DEFAULT 'prospect' NOT NULL,
	"source_enquiry_id" uuid,
	"data_consent_at" timestamp with time zone,
	"marketing_consent" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "learners_user_id_key" UNIQUE("tenant_id","user_id"),
	CONSTRAINT "learners_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "learners_code_key" UNIQUE("tenant_id","code"),
	CONSTRAINT "learners_phone_check" CHECK ((phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text),
	CONSTRAINT "learners_code_present" CHECK (code IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "app"."learners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."vehicle_usage_logs" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_user_id" uuid NOT NULL,
	"purpose" "app"."vehicle_usage_purpose" NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"start_odometer_km" integer,
	"end_odometer_km" integer,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "vehicle_usage_logs_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "vehicle_usage_logs_check" CHECK ((ended_at IS NULL) OR (ended_at > started_at)),
	CONSTRAINT "vehicle_usage_logs_start_odometer_km_check" CHECK (start_odometer_km >= 0),
	CONSTRAINT "vehicle_usage_logs_check1" CHECK (end_odometer_km >= start_odometer_km)
);
--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."traffic_fines" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"challan_number" varchar(40) NOT NULL,
	"offence_type" "app"."traffic_offence_type" NOT NULL,
	"offence_at" timestamp with time zone NOT NULL,
	"location_text" text,
	"amount_paise" bigint NOT NULL,
	"due_on" date,
	"status" "app"."fine_status" DEFAULT 'received' NOT NULL,
	"liability" "app"."fine_liability" DEFAULT 'undetermined' NOT NULL,
	"lesson_id" uuid,
	"usage_log_id" uuid,
	"attributed_instructor_id" uuid,
	"attributed_learner_id" uuid,
	"attributed_user_id" uuid,
	"paid_at" timestamp with time zone,
	"recovery_invoice_line_id" uuid,
	"evidence_file_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "traffic_fines_challan_number_key" UNIQUE("tenant_id","challan_number"),
	CONSTRAINT "traffic_fines_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "traffic_fines_amount_paise_check" CHECK (amount_paise > 0),
	CONSTRAINT "traffic_fines_check" CHECK ((status <> 'paid'::fine_status) OR (paid_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."learner_addresses" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"label" "app"."address_label" DEFAULT 'home' NOT NULL,
	"line1" text NOT NULL,
	"line2" text,
	"landmark" text,
	"locality" text,
	"city" text DEFAULT 'Pune' NOT NULL,
	"state" text DEFAULT 'Maharashtra' NOT NULL,
	"pincode" char(6) NOT NULL,
	"latitude" numeric(9, 6),
	"longitude" numeric(9, 6),
	"is_default_pickup" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "learner_addresses_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "learner_addresses_pincode_check" CHECK (pincode ~ '^[1-9][0-9]{5}$'::text)
);
--> statement-breakpoint
ALTER TABLE "app"."learner_addresses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."guardians" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"full_name" text NOT NULL,
	"phone" varchar(16) NOT NULL,
	"email" "citext",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "guardians_user_id_key" UNIQUE("tenant_id","user_id"),
	CONSTRAINT "guardians_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "guardians_phone_check" CHECK ((phone)::text ~ '^\+[1-9][0-9]{7,14}$'::text)
);
--> statement-breakpoint
ALTER TABLE "app"."guardians" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."learner_documents" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"document_type" "app"."document_type" NOT NULL,
	"file_id" uuid NOT NULL,
	"document_number_masked" varchar(20),
	"issued_on" date,
	"expires_on" date,
	"status" "app"."document_status" DEFAULT 'pending_review' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "learner_documents_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "learner_documents_check" CHECK ((status = 'rejected'::document_status) = (rejection_reason IS NOT NULL)),
	CONSTRAINT "learner_documents_check1" CHECK ((status <> 'verified'::document_status) OR (verified_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."courses" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"vehicle_type" "app"."vehicle_type" NOT NULL,
	"licence_class" "app"."licence_class",
	"pricing_model" "app"."course_pricing_model" NOT NULL,
	"price_paise" bigint NOT NULL,
	"extra_lesson_price_paise" bigint,
	"lesson_duration_minutes" smallint NOT NULL,
	"validity_days" smallint,
	"min_age_years" smallint DEFAULT 18 NOT NULL,
	"requires_driving_licence" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "courses_code_key" UNIQUE("tenant_id","code"),
	CONSTRAINT "courses_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "courses_vehicle_type_check" CHECK (vehicle_type <> 'simulator'::vehicle_type),
	CONSTRAINT "courses_price_paise_check" CHECK (price_paise >= 0),
	CONSTRAINT "courses_extra_lesson_price_paise_check" CHECK (extra_lesson_price_paise >= 0),
	CONSTRAINT "courses_lesson_duration_minutes_check" CHECK (lesson_duration_minutes = ANY (ARRAY[30, 45, 60, 90])),
	CONSTRAINT "courses_validity_days_check" CHECK (validity_days > 0),
	CONSTRAINT "courses_min_age_years_check" CHECK ((min_age_years >= 16) AND (min_age_years <= 21)),
	CONSTRAINT "courses_check" CHECK ((pricing_model = 'per_session'::course_pricing_model) OR (extra_lesson_price_paise IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."courses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."course_price_history" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"price_paise" bigint NOT NULL,
	"extra_lesson_price_paise" bigint,
	"prices_include_gst" boolean NOT NULL,
	"effective_from" timestamp with time zone DEFAULT now() NOT NULL,
	"change_reason" text,
	"changed_by" uuid NOT NULL,
	CONSTRAINT "course_price_history_course_id_effective_from_key" UNIQUE("tenant_id","course_id","effective_from"),
	CONSTRAINT "course_price_history_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "course_price_history_price_paise_check" CHECK (price_paise >= 0),
	CONSTRAINT "course_price_history_extra_lesson_price_paise_check" CHECK (extra_lesson_price_paise >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."course_price_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enrollment_entitlements" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"component_type" "app"."course_component_type" NOT NULL,
	"quantity_total" smallint,
	"duration_minutes" smallint,
	CONSTRAINT "enrollment_entitlements_enrollment_id_component_type_key" UNIQUE("tenant_id","enrollment_id","component_type"),
	CONSTRAINT "enrollment_entitlements_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "enrollment_entitlements_quantity_total_check" CHECK (quantity_total >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."enrollment_entitlements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enrollment_agreements" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"template_version" varchar(20) NOT NULL,
	"content_sha256" char(64) NOT NULL,
	"status" "app"."agreement_status" DEFAULT 'pending' NOT NULL,
	"signer_name" text,
	"signer_relation" "app"."signer_relation",
	"guardian_id" uuid,
	"signature_file_id" uuid,
	"signed_pdf_file_id" uuid,
	"signed_at" timestamp with time zone,
	"signer_ip" "inet",
	"signer_user_agent" text,
	"otp_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "enrollment_agreements_enrollment_id_key" UNIQUE("tenant_id","enrollment_id"),
	CONSTRAINT "enrollment_agreements_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "enrollment_agreements_check" CHECK ((status <> 'signed'::agreement_status) OR ((signed_at IS NOT NULL) AND (signature_file_id IS NOT NULL) AND (signer_name IS NOT NULL))),
	CONSTRAINT "enrollment_agreements_check1" CHECK ((signer_relation IS DISTINCT FROM 'guardian'::signer_relation) OR (guardian_id IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enrollment_installments" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"sequence_no" smallint NOT NULL,
	"label" text NOT NULL,
	"due_trigger" "app"."installment_trigger" NOT NULL,
	"due_date" date,
	"amount_paise" bigint NOT NULL,
	"status" "app"."installment_status" DEFAULT 'upcoming' NOT NULL,
	"invoice_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "enrollment_installments_enrollment_id_sequence_no_key" UNIQUE("tenant_id","enrollment_id","sequence_no"),
	CONSTRAINT "enrollment_installments_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "enrollment_installments_sequence_no_check" CHECK (sequence_no > 0),
	CONSTRAINT "enrollment_installments_amount_paise_check" CHECK (amount_paise > 0),
	CONSTRAINT "enrollment_installments_check" CHECK ((due_trigger <> 'fixed_date'::installment_trigger) OR (due_date IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."lessons" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_type" "app"."lesson_type" NOT NULL,
	"status" "app"."lesson_status" DEFAULT 'scheduled' NOT NULL,
	"learner_id" uuid NOT NULL,
	"enrollment_id" uuid,
	"enquiry_id" uuid,
	"rto_test_id" uuid,
	"instructor_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"during" "tstzrange" GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)'::text)) STORED,
	"pickup_required" boolean DEFAULT false NOT NULL,
	"pickup_address_id" uuid,
	"billing_status" "app"."lesson_billing_status" NOT NULL,
	"unit_price_paise" bigint,
	"consumption_waived" boolean DEFAULT false NOT NULL,
	"booking_channel" "app"."booking_channel" NOT NULL,
	"booked_by" uuid,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancellation_actor" "app"."cancellation_actor",
	"cancellation_reason" "app"."cancellation_reason",
	"cancellation_note" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"start_odometer_km" integer,
	"end_odometer_km" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "lessons_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "lessons_check3" CHECK ((NOT pickup_required) OR (pickup_address_id IS NOT NULL)),
	CONSTRAINT "lessons_unit_price_paise_check" CHECK (unit_price_paise >= 0),
	CONSTRAINT "lessons_start_odometer_km_check" CHECK (start_odometer_km >= 0),
	CONSTRAINT "lessons_check" CHECK ((ends_at > starts_at) AND ((ends_at - starts_at) <= '03:00:00'::interval)),
	CONSTRAINT "lessons_check1" CHECK ((lesson_type = 'trial'::lesson_type) = (enrollment_id IS NULL)),
	CONSTRAINT "lessons_check2" CHECK ((lesson_type = 'test_day'::lesson_type) = (rto_test_id IS NOT NULL)),
	CONSTRAINT "lessons_check4" CHECK ((status = ANY (ARRAY['cancelled'::lesson_status, 'late_cancelled'::lesson_status])) = ((cancelled_at IS NOT NULL) AND (cancellation_actor IS NOT NULL))),
	CONSTRAINT "lessons_check5" CHECK ((status <> 'late_cancelled'::lesson_status) OR (cancellation_actor = ANY (ARRAY['learner'::cancellation_actor, 'guardian'::cancellation_actor]))),
	CONSTRAINT "lessons_check6" CHECK ((status <> 'completed'::lesson_status) OR (completed_at IS NOT NULL)),
	CONSTRAINT "lessons_check7" CHECK ((billing_status <> 'billable'::lesson_billing_status) OR (unit_price_paise IS NOT NULL)),
	CONSTRAINT "lessons_check8" CHECK ((end_odometer_km IS NULL) OR (end_odometer_km >= start_odometer_km))
);
--> statement-breakpoint
ALTER TABLE "app"."lessons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."enrollments" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(24),
	"learner_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"status" "app"."enrollment_status" DEFAULT 'draft' NOT NULL,
	"source_enquiry_id" uuid,
	"trial_lesson_id" uuid,
	"primary_instructor_id" uuid,
	"primary_vehicle_id" uuid,
	"pickup_address_id" uuid,
	"list_price_paise" bigint NOT NULL,
	"discount_paise" bigint DEFAULT 0 NOT NULL,
	"net_price_paise" bigint GENERATED ALWAYS AS ((list_price_paise - discount_paise)) STORED,
	"extra_lesson_price_paise" bigint,
	"discount_reason" text,
	"payment_plan" "app"."payment_plan" DEFAULT 'split_50_50' NOT NULL,
	"enrolled_at" timestamp with time zone,
	"starts_on" date,
	"valid_until" date,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancellation_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "enrollments_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "enrollments_code_key" UNIQUE("tenant_id","code"),
	CONSTRAINT "enrollments_list_price_paise_check" CHECK (list_price_paise >= 0),
	CONSTRAINT "enrollments_discount_paise_check" CHECK (discount_paise >= 0),
	CONSTRAINT "enrollments_extra_lesson_price_paise_check" CHECK (extra_lesson_price_paise >= 0),
	CONSTRAINT "enrollments_check" CHECK (discount_paise <= list_price_paise),
	CONSTRAINT "enrollments_check1" CHECK ((discount_paise = 0) OR (discount_reason IS NOT NULL)),
	CONSTRAINT "enrollments_check2" CHECK ((status = 'draft'::enrollment_status) OR (enrolled_at IS NOT NULL)),
	CONSTRAINT "enrollments_check3" CHECK ((status = 'cancelled'::enrollment_status) = (cancelled_at IS NOT NULL)),
	CONSTRAINT "enrollments_code_present" CHECK (code IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "app"."enrollments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."course_components" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"component_type" "app"."course_component_type" NOT NULL,
	"quantity" smallint,
	"duration_minutes" smallint,
	CONSTRAINT "course_components_course_id_component_type_key" UNIQUE("tenant_id","course_id","component_type"),
	CONSTRAINT "course_components_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "course_components_quantity_check" CHECK (quantity > 0),
	CONSTRAINT "course_components_duration_minutes_check" CHECK (duration_minutes > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."course_components" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."resource_reservations" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instructor_id" uuid,
	"vehicle_id" uuid,
	"learner_id" uuid,
	"during" "tstzrange" NOT NULL,
	"source" "app"."reservation_source" NOT NULL,
	"lesson_id" uuid,
	"class_session_id" uuid,
	"instructor_leave_id" uuid,
	"vehicle_service_id" uuid,
	"vehicle_incident_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resource_reservations_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "resource_reservations_check" CHECK (num_nonnulls(instructor_id, vehicle_id, learner_id) = 1),
	CONSTRAINT "resource_reservations_check1" CHECK (num_nonnulls(lesson_id, class_session_id, instructor_leave_id, vehicle_service_id, vehicle_incident_id) = 1),
	CONSTRAINT "resource_reservations_check2" CHECK ((source = 'lesson'::reservation_source) = (lesson_id IS NOT NULL)),
	CONSTRAINT "resource_reservations_check3" CHECK ((source = 'class_session'::reservation_source) = (class_session_id IS NOT NULL)),
	CONSTRAINT "resource_reservations_check4" CHECK ((source = 'instructor_leave'::reservation_source) = (instructor_leave_id IS NOT NULL)),
	CONSTRAINT "resource_reservations_check5" CHECK ((source = 'vehicle_service'::reservation_source) = (vehicle_service_id IS NOT NULL)),
	CONSTRAINT "resource_reservations_check6" CHECK ((source = 'vehicle_incident'::reservation_source) = (vehicle_incident_id IS NOT NULL)),
	CONSTRAINT "resource_reservations_during_check" CHECK ((NOT isempty(during)) AND (NOT lower_inf(during))),
	CONSTRAINT "resource_reservations_check7" CHECK ((NOT upper_inf(during)) OR (source = ANY (ARRAY['instructor_leave'::reservation_source, 'vehicle_service'::reservation_source, 'vehicle_incident'::reservation_source])))
);
--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."lesson_events" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"event_type" "app"."lesson_event_type" NOT NULL,
	"actor_user_id" uuid,
	"from_value" jsonb,
	"to_value" jsonb,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_events_tenant_id_id_key" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "app"."lesson_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."class_sessions" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_type" "app"."class_type" NOT NULL,
	"title" text NOT NULL,
	"instructor_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"capacity" smallint NOT NULL,
	"location" text,
	"status" "app"."class_session_status" DEFAULT 'scheduled' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "class_sessions_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "class_sessions_check" CHECK (ends_at > starts_at),
	CONSTRAINT "class_sessions_capacity_check" CHECK ((capacity >= 1) AND (capacity <= 60))
);
--> statement-breakpoint
ALTER TABLE "app"."class_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."disruptions" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"disruption_type" "app"."disruption_type" NOT NULL,
	"status" "app"."disruption_status" DEFAULT 'open' NOT NULL,
	"instructor_leave_id" uuid,
	"vehicle_incident_id" uuid,
	"window_range" "tstzrange" NOT NULL,
	"summary" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "disruptions_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "disruptions_check" CHECK (num_nonnulls(instructor_leave_id, vehicle_incident_id) <= 1)
);
--> statement-breakpoint
ALTER TABLE "app"."disruptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"code" varchar(40) NOT NULL,
	"name" text NOT NULL,
	"category" "app"."skill_category" NOT NULL,
	"vehicle_type" "app"."vehicle_type" NOT NULL,
	"is_core_for_test" boolean DEFAULT false NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "skills_code_key" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "app"."skills" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."lesson_reports" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"instructor_id" uuid NOT NULL,
	"client_generated_id" uuid NOT NULL,
	"summary" text,
	"overall_rating" smallint NOT NULL,
	"learner_confidence" smallint,
	"focus_next_lesson" text,
	"recommends_test_readiness" boolean DEFAULT false NOT NULL,
	"visible_to_learner" boolean DEFAULT true NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "lesson_reports_lesson_id_key" UNIQUE("tenant_id","lesson_id"),
	CONSTRAINT "lesson_reports_client_generated_id_key" UNIQUE("tenant_id","client_generated_id"),
	CONSTRAINT "lesson_reports_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "lesson_reports_overall_rating_check" CHECK ((overall_rating >= 1) AND (overall_rating <= 5)),
	CONSTRAINT "lesson_reports_learner_confidence_check" CHECK ((learner_confidence >= 1) AND (learner_confidence <= 5))
);
--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"category" "app"."question_category" NOT NULL,
	"language" "app"."preferred_language" DEFAULT 'en' NOT NULL,
	"question_text" text NOT NULL,
	"image_file_id" uuid,
	"explanation" text,
	"difficulty" smallint DEFAULT 2 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "questions_difficulty_check" CHECK ((difficulty >= 1) AND (difficulty <= 3))
);
--> statement-breakpoint
ALTER TABLE "app"."questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."question_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"question_id" uuid NOT NULL,
	"option_text" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."question_options" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."practice_attempts" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"mode" "app"."practice_mode" NOT NULL,
	"category" "app"."question_category",
	"question_count" smallint NOT NULL,
	"pass_mark" smallint,
	"status" "app"."practice_attempt_status" DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"score" smallint,
	"passed" boolean,
	CONSTRAINT "practice_attempts_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "practice_attempts_question_count_check" CHECK (question_count > 0),
	CONSTRAINT "practice_attempts_check" CHECK ((pass_mark >= 1) AND (pass_mark <= question_count)),
	CONSTRAINT "practice_attempts_check1" CHECK ((score >= 0) AND (score <= question_count)),
	CONSTRAINT "practice_attempts_check2" CHECK ((mode <> 'category_practice'::practice_mode) OR (category IS NOT NULL)),
	CONSTRAINT "practice_attempts_check3" CHECK ((status = 'submitted'::practice_attempt_status) = ((submitted_at IS NOT NULL) AND (score IS NOT NULL)))
);
--> statement-breakpoint
ALTER TABLE "app"."practice_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."licences" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"kind" "app"."licence_kind" NOT NULL,
	"classes" "licence_class"[] NOT NULL,
	"licence_number" varchar(30) NOT NULL,
	"issued_on" date NOT NULL,
	"expires_on" date NOT NULL,
	"issuing_rto" text,
	"status" "app"."licence_status" DEFAULT 'active' NOT NULL,
	"source" "app"."licence_source" NOT NULL,
	"file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "licences_kind_licence_number_key" UNIQUE("tenant_id","kind","licence_number"),
	CONSTRAINT "licences_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "licences_classes_check" CHECK (cardinality(classes) > 0),
	CONSTRAINT "licences_check" CHECK (expires_on > issued_on)
);
--> statement-breakpoint
ALTER TABLE "app"."licences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."licence_journeys" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"enrollment_id" uuid,
	"licence_class" "app"."licence_class" NOT NULL,
	"stage" "app"."licence_stage" DEFAULT 'documents_pending' NOT NULL,
	"ll_application_number" varchar(40),
	"dl_application_number" varchar(40),
	"learner_licence_id" uuid,
	"driving_licence_id" uuid,
	"assigned_staff_id" uuid,
	"stage_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "licence_journeys_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "licence_journeys_check" CHECK ((stage <> ALL (ARRAY['ll_issued'::licence_stage, 'dl_test_booked'::licence_stage, 'dl_test_failed'::licence_stage, 'dl_test_passed'::licence_stage, 'dl_issued'::licence_stage])) OR (learner_licence_id IS NOT NULL)),
	CONSTRAINT "licence_journeys_check1" CHECK ((stage <> 'dl_issued'::licence_stage) OR (driving_licence_id IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."licence_journey_events" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journey_id" uuid NOT NULL,
	"from_stage" "app"."licence_stage",
	"to_stage" "app"."licence_stage" NOT NULL,
	"note" text,
	"changed_by" uuid,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "licence_journey_events_tenant_id_id_key" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "app"."licence_journey_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."rto_tests" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"journey_id" uuid NOT NULL,
	"test_type" "app"."rto_test_type" NOT NULL,
	"attempt_number" smallint NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"rto_office" text DEFAULT 'RTO Pune' NOT NULL,
	"slot_reference" varchar(40),
	"vehicle_id" uuid,
	"result" "app"."rto_test_result" DEFAULT 'scheduled' NOT NULL,
	"result_recorded_at" timestamp with time zone,
	"remarks" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "rto_tests_journey_id_test_type_attempt_number_key" UNIQUE("tenant_id","journey_id","test_type","attempt_number"),
	CONSTRAINT "rto_tests_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "rto_tests_attempt_number_check" CHECK (attempt_number >= 1),
	CONSTRAINT "rto_tests_check" CHECK ((result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result, 'absent'::rto_test_result])) = (result_recorded_at IS NOT NULL)),
	CONSTRAINT "rto_tests_check1" CHECK ((test_type <> 'dl_driving_test'::rto_test_type) OR (vehicle_id IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."invoices" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_number" varchar(30),
	"financial_year" char(7),
	"learner_id" uuid NOT NULL,
	"enrollment_id" uuid,
	"status" "app"."invoice_status" DEFAULT 'draft' NOT NULL,
	"bill_to_name" text NOT NULL,
	"bill_to_phone" varchar(16),
	"bill_to_address" text,
	"bill_to_gstin" varchar(15),
	"place_of_supply_state" char(2) NOT NULL,
	"issue_date" date,
	"due_date" date,
	"taxable_value_paise" bigint DEFAULT 0 NOT NULL,
	"cgst_paise" bigint DEFAULT 0 NOT NULL,
	"sgst_paise" bigint DEFAULT 0 NOT NULL,
	"igst_paise" bigint DEFAULT 0 NOT NULL,
	"non_taxable_paise" bigint DEFAULT 0 NOT NULL,
	"round_off_paise" bigint DEFAULT 0 NOT NULL,
	"total_paise" bigint DEFAULT 0 NOT NULL,
	"amount_paid_paise" bigint DEFAULT 0 NOT NULL,
	"balance_paise" bigint GENERATED ALWAYS AS ((total_paise - amount_paid_paise)) STORED,
	"pdf_file_id" uuid,
	"notes" text,
	"issued_at" timestamp with time zone,
	"issued_by" uuid,
	"voided_at" timestamp with time zone,
	"void_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "invoices_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "invoices_invoice_number_key" UNIQUE("tenant_id","invoice_number"),
	CONSTRAINT "invoices_sgst_paise_check" CHECK (sgst_paise >= 0),
	CONSTRAINT "invoices_taxable_value_paise_check" CHECK (taxable_value_paise >= 0),
	CONSTRAINT "invoices_cgst_paise_check" CHECK (cgst_paise >= 0),
	CONSTRAINT "invoices_igst_paise_check" CHECK (igst_paise >= 0),
	CONSTRAINT "invoices_non_taxable_paise_check" CHECK (non_taxable_paise >= 0),
	CONSTRAINT "invoices_round_off_paise_check" CHECK ((round_off_paise >= '-99'::integer) AND (round_off_paise <= 99)),
	CONSTRAINT "invoices_total_paise_check" CHECK (total_paise >= 0),
	CONSTRAINT "invoices_amount_paid_paise_check" CHECK (amount_paid_paise >= 0),
	CONSTRAINT "invoices_check" CHECK (total_paise = (((((taxable_value_paise + cgst_paise) + sgst_paise) + igst_paise) + non_taxable_paise) + round_off_paise)),
	CONSTRAINT "invoices_check1" CHECK (amount_paid_paise <= total_paise),
	CONSTRAINT "invoices_check2" CHECK ((status = 'draft'::invoice_status) OR ((invoice_number IS NOT NULL) AND (issue_date IS NOT NULL) AND (issued_at IS NOT NULL))),
	CONSTRAINT "invoices_check3" CHECK ((status = 'void'::invoice_status) = (voided_at IS NOT NULL)),
	CONSTRAINT "invoices_check4" CHECK ((igst_paise = 0) OR ((cgst_paise = 0) AND (sgst_paise = 0)))
);
--> statement-breakpoint
ALTER TABLE "app"."invoices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."invoice_lines" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"line_type" "app"."invoice_line_type" NOT NULL,
	"description" text NOT NULL,
	"sac_code" varchar(8),
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price_paise" bigint NOT NULL,
	"discount_paise" bigint DEFAULT 0 NOT NULL,
	"tax_treatment" "app"."tax_treatment" NOT NULL,
	"gst_rate_bps" integer DEFAULT 0 NOT NULL,
	"taxable_value_paise" bigint NOT NULL,
	"cgst_paise" bigint DEFAULT 0 NOT NULL,
	"sgst_paise" bigint DEFAULT 0 NOT NULL,
	"igst_paise" bigint DEFAULT 0 NOT NULL,
	"line_total_paise" bigint NOT NULL,
	"enrollment_id" uuid,
	"lesson_id" uuid,
	"licence_journey_id" uuid,
	"traffic_fine_id" uuid,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "invoice_lines_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "invoice_lines_quantity_check" CHECK (quantity > (0)::numeric),
	CONSTRAINT "invoice_lines_unit_price_paise_check" CHECK (unit_price_paise >= 0),
	CONSTRAINT "invoice_lines_discount_paise_check" CHECK (discount_paise >= 0),
	CONSTRAINT "invoice_lines_gst_rate_bps_check" CHECK (gst_rate_bps = ANY (ARRAY[0, 500, 1200, 1800, 2800])),
	CONSTRAINT "invoice_lines_taxable_value_paise_check" CHECK (taxable_value_paise >= 0),
	CONSTRAINT "invoice_lines_line_total_paise_check" CHECK (line_total_paise >= 0),
	CONSTRAINT "invoice_lines_check" CHECK ((tax_treatment = 'taxable'::tax_treatment) OR ((gst_rate_bps = 0) AND (cgst_paise = 0) AND (sgst_paise = 0) AND (igst_paise = 0))),
	CONSTRAINT "invoice_lines_check1" CHECK ((line_type <> 'government_fee'::invoice_line_type) OR (tax_treatment = 'pure_agent'::tax_treatment)),
	CONSTRAINT "invoice_lines_check2" CHECK (line_total_paise = (((taxable_value_paise + cgst_paise) + sgst_paise) + igst_paise))
);
--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."payments" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receipt_number" varchar(30) NOT NULL,
	"learner_id" uuid NOT NULL,
	"payer_name" text NOT NULL,
	"payer_guardian_id" uuid,
	"method" "app"."payment_method" NOT NULL,
	"status" "app"."payment_status" DEFAULT 'completed' NOT NULL,
	"amount_paise" bigint NOT NULL,
	"refunded_paise" bigint DEFAULT 0 NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reference" varchar(80),
	"gateway_payment_id" varchar(80),
	"received_by" uuid,
	"idempotency_key" varchar(80),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "payments_gateway_payment_id_key" UNIQUE("tenant_id","gateway_payment_id"),
	CONSTRAINT "payments_idempotency_key_key" UNIQUE("tenant_id","idempotency_key"),
	CONSTRAINT "payments_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "payments_receipt_number_key" UNIQUE("tenant_id","receipt_number"),
	CONSTRAINT "payments_amount_paise_check" CHECK (amount_paise > 0),
	CONSTRAINT "payments_refunded_paise_check" CHECK (refunded_paise >= 0),
	CONSTRAINT "payments_check" CHECK (refunded_paise <= amount_paise),
	CONSTRAINT "payments_check1" CHECK ((method <> 'upi'::payment_method) OR (status <> 'completed'::payment_status) OR (reference IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."payment_allocations" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	CONSTRAINT "payment_allocations_payment_id_invoice_id_key" UNIQUE("tenant_id","payment_id","invoice_id"),
	CONSTRAINT "payment_allocations_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "payment_allocations_amount_paise_check" CHECK (amount_paise > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."payment_allocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."credit_notes" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"credit_note_number" varchar(30) NOT NULL,
	"invoice_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"taxable_value_paise" bigint NOT NULL,
	"cgst_paise" bigint DEFAULT 0 NOT NULL,
	"sgst_paise" bigint DEFAULT 0 NOT NULL,
	"igst_paise" bigint DEFAULT 0 NOT NULL,
	"non_taxable_paise" bigint DEFAULT 0 NOT NULL,
	"total_paise" bigint NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_by" uuid,
	"pdf_file_id" uuid,
	CONSTRAINT "credit_notes_credit_note_number_key" UNIQUE("tenant_id","credit_note_number"),
	CONSTRAINT "credit_notes_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "credit_notes_taxable_value_paise_check" CHECK (taxable_value_paise >= 0),
	CONSTRAINT "credit_notes_total_paise_check" CHECK (total_paise > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."credit_notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."refunds" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL,
	"credit_note_id" uuid,
	"amount_paise" bigint NOT NULL,
	"method" "app"."payment_method" NOT NULL,
	"reference" varchar(80),
	"reason" text NOT NULL,
	"refunded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_by" uuid,
	CONSTRAINT "refunds_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "refunds_amount_paise_check" CHECK (amount_paise > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."refunds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."payroll_periods" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"status" "app"."payroll_period_status" DEFAULT 'draft' NOT NULL,
	"finalized_at" timestamp with time zone,
	"finalized_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "payroll_periods_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "payroll_periods_check" CHECK (period_end >= period_start)
);
--> statement-breakpoint
ALTER TABLE "app"."payroll_periods" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."payroll_entries" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period_id" uuid NOT NULL,
	"instructor_id" uuid NOT NULL,
	"minutes_taught" integer DEFAULT 0 NOT NULL,
	"gross_paise" bigint DEFAULT 0 NOT NULL,
	"adjustments_paise" bigint DEFAULT 0 NOT NULL,
	"net_paise" bigint GENERATED ALWAYS AS ((gross_paise + adjustments_paise)) STORED,
	"paid_at" timestamp with time zone,
	"payment_reference" varchar(80),
	"payslip_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "payroll_entries_period_id_instructor_id_key" UNIQUE("tenant_id","period_id","instructor_id"),
	CONSTRAINT "payroll_entries_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "payroll_entries_minutes_taught_check" CHECK (minutes_taught >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."payroll_entry_lines" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_id" uuid NOT NULL,
	"line_type" "app"."payroll_line_type" NOT NULL,
	"lesson_id" uuid,
	"class_session_id" uuid,
	"minutes" integer,
	"rate_per_hour_paise" bigint,
	"amount_paise" bigint NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "payroll_entry_lines_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "payroll_entry_lines_minutes_check" CHECK (minutes >= 0),
	CONSTRAINT "payroll_entry_lines_rate_per_hour_paise_check" CHECK (rate_per_hour_paise >= 0),
	CONSTRAINT "payroll_entry_lines_check" CHECK ((line_type <> 'lesson'::payroll_line_type) OR (lesson_id IS NOT NULL)),
	CONSTRAINT "payroll_entry_lines_check1" CHECK ((line_type <> 'class_session'::payroll_line_type) OR (class_session_id IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."payroll_entry_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."notifications" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"recipient_phone" varchar(16),
	"channel" "app"."notification_channel" NOT NULL,
	"type" "app"."notification_type" NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "app"."notification_status" DEFAULT 'queued' NOT NULL,
	"dedupe_key" varchar(120),
	"scheduled_for" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"provider_message_id" varchar(120),
	"failure_reason" text,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notifications_dedupe_key_key" UNIQUE("tenant_id","dedupe_key"),
	CONSTRAINT "notifications_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "notifications_check" CHECK ((user_id IS NOT NULL) OR (recipient_phone IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."push_subscriptions" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "push_subscriptions_endpoint_key" UNIQUE("tenant_id","endpoint"),
	CONSTRAINT "push_subscriptions_tenant_id_id_key" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."reviews" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"rating" smallint,
	"comment" text,
	"is_public" boolean DEFAULT false NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "reviews_enrollment_id_key" UNIQUE("tenant_id","enrollment_id"),
	CONSTRAINT "reviews_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "reviews_rating_check" CHECK ((rating >= 1) AND (rating <= 5)),
	CONSTRAINT "reviews_check" CHECK ((submitted_at IS NULL) = (rating IS NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."outbox_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_type" varchar(80) NOT NULL,
	"aggregate_id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"last_error" text,
	CONSTRAINT "outbox_events_tenant_id_id_key" UNIQUE("id","tenant_id")
);
--> statement-breakpoint
ALTER TABLE "app"."outbox_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."audit_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid,
	"actor_user_id" uuid,
	"action" "app"."audit_action" NOT NULL,
	"entity_type" varchar(60) NOT NULL,
	"entity_id" uuid,
	"changes" jsonb,
	"request_id" varchar(40),
	"ip" "inet",
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."platform_admins" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid
);
--> statement-breakpoint
CREATE TABLE "app"."plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" text NOT NULL,
	"monthly_price_paise" bigint,
	"max_vehicles" integer,
	"max_instructors" integer,
	"max_active_learners" integer,
	"features" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_code_key" UNIQUE("code"),
	CONSTRAINT "plans_monthly_price_paise_check" CHECK (monthly_price_paise >= 0),
	CONSTRAINT "plans_max_vehicles_check" CHECK (max_vehicles > 0),
	CONSTRAINT "plans_max_instructors_check" CHECK (max_instructors > 0),
	CONSTRAINT "plans_max_active_learners_check" CHECK (max_active_learners > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(30) NOT NULL,
	"name" text NOT NULL,
	"status" "app"."tenant_status" DEFAULT 'trialing' NOT NULL,
	"plan_id" uuid NOT NULL,
	"plan_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"trial_ends_at" timestamp with time zone,
	"suspended_at" timestamp with time zone,
	"suspended_reason" text,
	"cancelled_at" timestamp with time zone,
	"country" char(2) DEFAULT 'IN' NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_key" UNIQUE("slug"),
	CONSTRAINT "tenants_slug_check" CHECK (((slug)::text ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'::text) AND ((slug)::text <> ALL ((ARRAY['api'::character varying, 't'::character varying, 'platform'::character varying, 'admin'::character varying, 'auth'::character varying, 'login'::character varying, 'signup'::character varying, 'app'::character varying, 'www'::character varying, 'static'::character varying, 'assets'::character varying, 'docs'::character varying, 'health'::character varying, 'public'::character varying])::text[]))),
	CONSTRAINT "tenants_name_check" CHECK ((length(btrim(name)) >= 2) AND (length(btrim(name)) <= 120)),
	CONSTRAINT "tenants_check" CHECK ((status <> 'suspended'::tenant_status) OR (suspended_at IS NOT NULL)),
	CONSTRAINT "tenants_check1" CHECK ((status <> 'cancelled'::tenant_status) OR (cancelled_at IS NOT NULL)),
	CONSTRAINT "tenants_check2" CHECK ((status <> 'trialing'::tenant_status) OR (trial_ends_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."tenants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."vehicle_incidents" (
	"tenant_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"incident_type" "app"."incident_type" NOT NULL,
	"severity" "app"."incident_severity" DEFAULT 'medium' NOT NULL,
	"status" "app"."incident_status" DEFAULT 'reported' NOT NULL,
	"reported_by" uuid NOT NULL,
	"reported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lesson_id" uuid,
	"location_text" text,
	"latitude" numeric(9, 6),
	"longitude" numeric(9, 6),
	"description" text NOT NULL,
	"expected_back_at" timestamp with time zone,
	"acknowledged_by" uuid,
	"acknowledged_at" timestamp with time zone,
	"resolved_at" timestamp with time zone,
	"resolution_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "vehicle_incidents_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "vehicle_incidents_latitude_check" CHECK ((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric)),
	CONSTRAINT "vehicle_incidents_longitude_check" CHECK ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric)),
	CONSTRAINT "vehicle_incidents_check" CHECK ((resolved_at IS NULL) OR (resolved_at >= reported_at))
);
--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."instructor_vehicle_qualifications" (
	"tenant_id" uuid NOT NULL,
	"instructor_id" uuid NOT NULL,
	"vehicle_type" "app"."vehicle_type" NOT NULL,
	CONSTRAINT "instructor_vehicle_qualifications_pkey" PRIMARY KEY("instructor_id","vehicle_type")
);
--> statement-breakpoint
ALTER TABLE "app"."instructor_vehicle_qualifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."document_sequences" (
	"tenant_id" uuid NOT NULL,
	"series" varchar(10) NOT NULL,
	"financial_year" char(7) NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "document_sequences_pkey" PRIMARY KEY("tenant_id","series","financial_year")
);
--> statement-breakpoint
ALTER TABLE "app"."document_sequences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."membership_roles" (
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "app"."user_role" NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"granted_by" uuid,
	CONSTRAINT "membership_roles_pkey" PRIMARY KEY("tenant_id","user_id","role")
);
--> statement-breakpoint
ALTER TABLE "app"."membership_roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."lesson_skill_assessments" (
	"tenant_id" uuid NOT NULL,
	"lesson_report_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"level" "app"."skill_level" NOT NULL,
	"notes" text,
	CONSTRAINT "lesson_skill_assessments_pkey" PRIMARY KEY("lesson_report_id","skill_id")
);
--> statement-breakpoint
ALTER TABLE "app"."lesson_skill_assessments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."notification_preferences" (
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "app"."notification_type" NOT NULL,
	"channel" "app"."notification_channel" NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "notification_preferences_pkey" PRIMARY KEY("user_id","type","channel")
);
--> statement-breakpoint
ALTER TABLE "app"."notification_preferences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."settings" (
	"tenant_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"description" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "settings_pkey" PRIMARY KEY("tenant_id","key"),
	CONSTRAINT "settings_key_check" CHECK (key ~ '^[a-z_]+(\.[a-z_]+)+$'::text)
);
--> statement-breakpoint
ALTER TABLE "app"."settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."class_attendances" (
	"tenant_id" uuid NOT NULL,
	"class_session_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"status" "app"."attendance_status" DEFAULT 'registered' NOT NULL,
	"marked_by" uuid,
	"marked_at" timestamp with time zone,
	CONSTRAINT "class_attendances_pkey" PRIMARY KEY("class_session_id","learner_id")
);
--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."practice_attempt_answers" (
	"tenant_id" uuid NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"selected_option_id" uuid,
	"is_correct" boolean,
	"answered_at" timestamp with time zone,
	CONSTRAINT "practice_attempt_answers_pkey" PRIMARY KEY("attempt_id","question_id"),
	CONSTRAINT "practice_attempt_answers_attempt_id_position_key" UNIQUE("tenant_id","attempt_id","position")
);
--> statement-breakpoint
ALTER TABLE "app"."practice_attempt_answers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."learner_guardians" (
	"tenant_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"guardian_id" uuid NOT NULL,
	"relationship" "app"."guardian_relationship" NOT NULL,
	"is_primary_contact" boolean DEFAULT false NOT NULL,
	"is_payer" boolean DEFAULT false NOT NULL,
	"can_view_progress" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_guardians_pkey" PRIMARY KEY("learner_id","guardian_id")
);
--> statement-breakpoint
ALTER TABLE "app"."learner_guardians" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."disruption_impacts" (
	"tenant_id" uuid NOT NULL,
	"disruption_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"resolution" "app"."impact_resolution" DEFAULT 'pending' NOT NULL,
	"suggestion" jsonb,
	"learner_notified_at" timestamp with time zone,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "disruption_impacts_pkey" PRIMARY KEY("disruption_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "app"."disruption_impacts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."tenant_memberships" (
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "app"."membership_status" DEFAULT 'invited' NOT NULL,
	"invited_by" uuid,
	"joined_at" timestamp with time zone,
	"last_active_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "tenant_memberships_pkey" PRIMARY KEY("tenant_id","user_id"),
	CONSTRAINT "tenant_memberships_check" CHECK ((status <> 'active'::membership_status) OR (joined_at IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."idempotency_keys" (
	"tenant_id" uuid NOT NULL,
	"key" varchar(80) NOT NULL,
	"user_id" uuid NOT NULL,
	"method" varchar(8) NOT NULL,
	"path" text NOT NULL,
	"request_sha256" char(64) NOT NULL,
	"response_status" smallint,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY("key","user_id")
);
--> statement-breakpoint
ALTER TABLE "app"."idempotency_keys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."access_tokens" ADD CONSTRAINT "access_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."access_tokens" ADD CONSTRAINT "access_tokens_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."users" ADD CONSTRAINT "users_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."users" ADD CONSTRAINT "users_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."files" ADD CONSTRAINT "files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_profile" ADD CONSTRAINT "tenant_profile_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_profile" ADD CONSTRAINT "tenant_profile_logo_file_id_fkey" FOREIGN KEY ("tenant_id","logo_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_profile" ADD CONSTRAINT "tenant_profile_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructors" ADD CONSTRAINT "instructors_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructors" ADD CONSTRAINT "instructors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructors" ADD CONSTRAINT "instructors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructors" ADD CONSTRAINT "instructors_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."shift_templates" ADD CONSTRAINT "shift_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ADD CONSTRAINT "instructor_shift_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ADD CONSTRAINT "instructor_shift_assignments_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ADD CONSTRAINT "instructor_shift_assignments_shift_template_id_fkey" FOREIGN KEY ("tenant_id","shift_template_id") REFERENCES "app"."shift_templates"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ADD CONSTRAINT "instructor_shift_assignments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_shift_assignments" ADD CONSTRAINT "instructor_shift_assignments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ADD CONSTRAINT "vehicle_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ADD CONSTRAINT "vehicle_documents_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ADD CONSTRAINT "vehicle_documents_file_id_fkey" FOREIGN KEY ("tenant_id","file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ADD CONSTRAINT "vehicle_documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_documents" ADD CONSTRAINT "vehicle_documents_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_leaves" ADD CONSTRAINT "instructor_leaves_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicles" ADD CONSTRAINT "vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicles" ADD CONSTRAINT "vehicles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicles" ADD CONSTRAINT "vehicles_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_incident_id_fkey" FOREIGN KEY ("tenant_id","incident_id") REFERENCES "app"."vehicle_incidents"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_bill_file_id_fkey" FOREIGN KEY ("tenant_id","bill_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_service_records" ADD CONSTRAINT "vehicle_service_records_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_filled_by_fkey" FOREIGN KEY ("filled_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_receipt_file_id_fkey" FOREIGN KEY ("tenant_id","receipt_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."fuel_logs" ADD CONSTRAINT "fuel_logs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiry_activities" ADD CONSTRAINT "enquiry_activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiry_activities" ADD CONSTRAINT "enquiry_activities_enquiry_id_fkey" FOREIGN KEY ("tenant_id","enquiry_id") REFERENCES "app"."enquiries"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiry_activities" ADD CONSTRAINT "enquiry_activities_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_interested_course_id_fkey" FOREIGN KEY ("tenant_id","interested_course_id") REFERENCES "app"."courses"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enquiries" ADD CONSTRAINT "enquiries_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learners" ADD CONSTRAINT "learners_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learners" ADD CONSTRAINT "learners_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learners" ADD CONSTRAINT "learners_source_enquiry_id_fkey" FOREIGN KEY ("tenant_id","source_enquiry_id") REFERENCES "app"."enquiries"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learners" ADD CONSTRAINT "learners_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learners" ADD CONSTRAINT "learners_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ADD CONSTRAINT "vehicle_usage_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ADD CONSTRAINT "vehicle_usage_logs_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ADD CONSTRAINT "vehicle_usage_logs_driver_user_id_fkey" FOREIGN KEY ("driver_user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ADD CONSTRAINT "vehicle_usage_logs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_usage_logs" ADD CONSTRAINT "vehicle_usage_logs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_usage_log_id_fkey" FOREIGN KEY ("tenant_id","usage_log_id") REFERENCES "app"."vehicle_usage_logs"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_attributed_instructor_id_fkey" FOREIGN KEY ("tenant_id","attributed_instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_attributed_learner_id_fkey" FOREIGN KEY ("tenant_id","attributed_learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_attributed_user_id_fkey" FOREIGN KEY ("attributed_user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_recovery_invoice_line_id_fkey" FOREIGN KEY ("tenant_id","recovery_invoice_line_id") REFERENCES "app"."invoice_lines"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_evidence_file_id_fkey" FOREIGN KEY ("tenant_id","evidence_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."traffic_fines" ADD CONSTRAINT "traffic_fines_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_addresses" ADD CONSTRAINT "learner_addresses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_addresses" ADD CONSTRAINT "learner_addresses_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_addresses" ADD CONSTRAINT "learner_addresses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_addresses" ADD CONSTRAINT "learner_addresses_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_file_id_fkey" FOREIGN KEY ("tenant_id","file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_documents" ADD CONSTRAINT "learner_documents_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."courses" ADD CONSTRAINT "courses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."courses" ADD CONSTRAINT "courses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."courses" ADD CONSTRAINT "courses_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."course_price_history" ADD CONSTRAINT "course_price_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."course_price_history" ADD CONSTRAINT "course_price_history_course_id_fkey" FOREIGN KEY ("tenant_id","course_id") REFERENCES "app"."courses"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."course_price_history" ADD CONSTRAINT "course_price_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_entitlements" ADD CONSTRAINT "enrollment_entitlements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_entitlements" ADD CONSTRAINT "enrollment_entitlements_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_guardian_id_fkey" FOREIGN KEY ("tenant_id","guardian_id") REFERENCES "app"."guardians"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_signature_file_id_fkey" FOREIGN KEY ("tenant_id","signature_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_signed_pdf_file_id_fkey" FOREIGN KEY ("tenant_id","signed_pdf_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_agreements" ADD CONSTRAINT "enrollment_agreements_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ADD CONSTRAINT "enrollment_installments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ADD CONSTRAINT "enrollment_installments_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ADD CONSTRAINT "enrollment_installments_invoice_id_fkey" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "app"."invoices"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ADD CONSTRAINT "enrollment_installments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollment_installments" ADD CONSTRAINT "enrollment_installments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_enquiry_id_fkey" FOREIGN KEY ("tenant_id","enquiry_id") REFERENCES "app"."enquiries"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_rto_test_id_fkey" FOREIGN KEY ("tenant_id","rto_test_id") REFERENCES "app"."rto_tests"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_pickup_address_id_fkey" FOREIGN KEY ("tenant_id","pickup_address_id") REFERENCES "app"."learner_addresses"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_booked_by_fkey" FOREIGN KEY ("booked_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_course_id_fkey" FOREIGN KEY ("tenant_id","course_id") REFERENCES "app"."courses"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_source_enquiry_id_fkey" FOREIGN KEY ("tenant_id","source_enquiry_id") REFERENCES "app"."enquiries"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_trial_lesson_id_fkey" FOREIGN KEY ("tenant_id","trial_lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_primary_instructor_id_fkey" FOREIGN KEY ("tenant_id","primary_instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_primary_vehicle_id_fkey" FOREIGN KEY ("tenant_id","primary_vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_pickup_address_id_fkey" FOREIGN KEY ("tenant_id","pickup_address_id") REFERENCES "app"."learner_addresses"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."course_components" ADD CONSTRAINT "course_components_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."course_components" ADD CONSTRAINT "course_components_course_id_fkey" FOREIGN KEY ("tenant_id","course_id") REFERENCES "app"."courses"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_class_session_id_fkey" FOREIGN KEY ("tenant_id","class_session_id") REFERENCES "app"."class_sessions"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_instructor_leave_id_fkey" FOREIGN KEY ("tenant_id","instructor_leave_id") REFERENCES "app"."instructor_leaves"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_vehicle_service_id_fkey" FOREIGN KEY ("tenant_id","vehicle_service_id") REFERENCES "app"."vehicle_service_records"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."resource_reservations" ADD CONSTRAINT "resource_reservations_vehicle_incident_id_fkey" FOREIGN KEY ("tenant_id","vehicle_incident_id") REFERENCES "app"."vehicle_incidents"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_events" ADD CONSTRAINT "lesson_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_events" ADD CONSTRAINT "lesson_events_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_events" ADD CONSTRAINT "lesson_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_sessions" ADD CONSTRAINT "class_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_sessions" ADD CONSTRAINT "class_sessions_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_sessions" ADD CONSTRAINT "class_sessions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_sessions" ADD CONSTRAINT "class_sessions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruptions" ADD CONSTRAINT "disruptions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruptions" ADD CONSTRAINT "disruptions_instructor_leave_id_fkey" FOREIGN KEY ("tenant_id","instructor_leave_id") REFERENCES "app"."instructor_leaves"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruptions" ADD CONSTRAINT "disruptions_vehicle_incident_id_fkey" FOREIGN KEY ("tenant_id","vehicle_incident_id") REFERENCES "app"."vehicle_incidents"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruptions" ADD CONSTRAINT "disruptions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruptions" ADD CONSTRAINT "disruptions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."skills" ADD CONSTRAINT "skills_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ADD CONSTRAINT "lesson_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ADD CONSTRAINT "lesson_reports_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ADD CONSTRAINT "lesson_reports_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ADD CONSTRAINT "lesson_reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_reports" ADD CONSTRAINT "lesson_reports_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."questions" ADD CONSTRAINT "questions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."questions" ADD CONSTRAINT "questions_image_file_id_fkey" FOREIGN KEY ("image_file_id") REFERENCES "app"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."questions" ADD CONSTRAINT "questions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."questions" ADD CONSTRAINT "questions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."question_options" ADD CONSTRAINT "question_options_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."question_options" ADD CONSTRAINT "question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "app"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempts" ADD CONSTRAINT "practice_attempts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempts" ADD CONSTRAINT "practice_attempts_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licences" ADD CONSTRAINT "licences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licences" ADD CONSTRAINT "licences_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licences" ADD CONSTRAINT "licences_file_id_fkey" FOREIGN KEY ("tenant_id","file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licences" ADD CONSTRAINT "licences_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licences" ADD CONSTRAINT "licences_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_learner_licence_id_fkey" FOREIGN KEY ("tenant_id","learner_licence_id") REFERENCES "app"."licences"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_driving_licence_id_fkey" FOREIGN KEY ("tenant_id","driving_licence_id") REFERENCES "app"."licences"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journeys" ADD CONSTRAINT "licence_journeys_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journey_events" ADD CONSTRAINT "licence_journey_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journey_events" ADD CONSTRAINT "licence_journey_events_journey_id_fkey" FOREIGN KEY ("tenant_id","journey_id") REFERENCES "app"."licence_journeys"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."licence_journey_events" ADD CONSTRAINT "licence_journey_events_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ADD CONSTRAINT "rto_tests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ADD CONSTRAINT "rto_tests_journey_id_fkey" FOREIGN KEY ("tenant_id","journey_id") REFERENCES "app"."licence_journeys"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ADD CONSTRAINT "rto_tests_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ADD CONSTRAINT "rto_tests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rto_tests" ADD CONSTRAINT "rto_tests_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_pdf_file_id_fkey" FOREIGN KEY ("tenant_id","pdf_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_invoice_id_fkey" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "app"."invoices"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_licence_journey_id_fkey" FOREIGN KEY ("tenant_id","licence_journey_id") REFERENCES "app"."licence_journeys"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoice_lines" ADD CONSTRAINT "invoice_lines_traffic_fine_id_fkey" FOREIGN KEY ("tenant_id","traffic_fine_id") REFERENCES "app"."traffic_fines"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_payer_guardian_id_fkey" FOREIGN KEY ("tenant_id","payer_guardian_id") REFERENCES "app"."guardians"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payments" ADD CONSTRAINT "payments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payment_allocations" ADD CONSTRAINT "payment_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("tenant_id","payment_id") REFERENCES "app"."payments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payment_allocations" ADD CONSTRAINT "payment_allocations_invoice_id_fkey" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "app"."invoices"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payment_allocations" ADD CONSTRAINT "payment_allocations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."credit_notes" ADD CONSTRAINT "credit_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."credit_notes" ADD CONSTRAINT "credit_notes_invoice_id_fkey" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "app"."invoices"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."credit_notes" ADD CONSTRAINT "credit_notes_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."credit_notes" ADD CONSTRAINT "credit_notes_pdf_file_id_fkey" FOREIGN KEY ("tenant_id","pdf_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("tenant_id","payment_id") REFERENCES "app"."payments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_credit_note_id_fkey" FOREIGN KEY ("tenant_id","credit_note_id") REFERENCES "app"."credit_notes"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_periods" ADD CONSTRAINT "payroll_periods_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_periods" ADD CONSTRAINT "payroll_periods_finalized_by_fkey" FOREIGN KEY ("finalized_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_periods" ADD CONSTRAINT "payroll_periods_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_periods" ADD CONSTRAINT "payroll_periods_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_period_id_fkey" FOREIGN KEY ("tenant_id","period_id") REFERENCES "app"."payroll_periods"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_payslip_file_id_fkey" FOREIGN KEY ("tenant_id","payslip_file_id") REFERENCES "app"."files"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entries" ADD CONSTRAINT "payroll_entries_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entry_lines" ADD CONSTRAINT "payroll_entry_lines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entry_lines" ADD CONSTRAINT "payroll_entry_lines_entry_id_fkey" FOREIGN KEY ("tenant_id","entry_id") REFERENCES "app"."payroll_entries"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entry_lines" ADD CONSTRAINT "payroll_entry_lines_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_entry_lines" ADD CONSTRAINT "payroll_entry_lines_class_session_id_fkey" FOREIGN KEY ("tenant_id","class_session_id") REFERENCES "app"."class_sessions"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."reviews" ADD CONSTRAINT "reviews_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."reviews" ADD CONSTRAINT "reviews_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."reviews" ADD CONSTRAINT "reviews_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."outbox_events" ADD CONSTRAINT "outbox_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."platform_admins" ADD CONSTRAINT "platform_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."platform_admins" ADD CONSTRAINT "platform_admins_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenants" ADD CONSTRAINT "tenants_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "app"."plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenants" ADD CONSTRAINT "tenants_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_vehicle_id_fkey" FOREIGN KEY ("tenant_id","vehicle_id") REFERENCES "app"."vehicles"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_acknowledged_by_fkey" FOREIGN KEY ("acknowledged_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_vehicle_qualifications" ADD CONSTRAINT "instructor_vehicle_qualifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."instructor_vehicle_qualifications" ADD CONSTRAINT "instructor_vehicle_qualifications_instructor_id_fkey" FOREIGN KEY ("tenant_id","instructor_id") REFERENCES "app"."instructors"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."document_sequences" ADD CONSTRAINT "document_sequences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."membership_roles" ADD CONSTRAINT "membership_roles_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."membership_roles" ADD CONSTRAINT "membership_roles_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id","user_id") REFERENCES "app"."tenant_memberships"("tenant_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_skill_assessments" ADD CONSTRAINT "lesson_skill_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_skill_assessments" ADD CONSTRAINT "lesson_skill_assessments_lesson_report_id_fkey" FOREIGN KEY ("tenant_id","lesson_report_id") REFERENCES "app"."lesson_reports"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_skill_assessments" ADD CONSTRAINT "lesson_skill_assessments_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "app"."skills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."notification_preferences" ADD CONSTRAINT "notification_preferences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."settings" ADD CONSTRAINT "settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."settings" ADD CONSTRAINT "settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ADD CONSTRAINT "class_attendances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ADD CONSTRAINT "class_attendances_class_session_id_fkey" FOREIGN KEY ("tenant_id","class_session_id") REFERENCES "app"."class_sessions"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ADD CONSTRAINT "class_attendances_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ADD CONSTRAINT "class_attendances_enrollment_id_fkey" FOREIGN KEY ("tenant_id","enrollment_id") REFERENCES "app"."enrollments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_attendances" ADD CONSTRAINT "class_attendances_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempt_answers" ADD CONSTRAINT "practice_attempt_answers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempt_answers" ADD CONSTRAINT "practice_attempt_answers_attempt_id_fkey" FOREIGN KEY ("tenant_id","attempt_id") REFERENCES "app"."practice_attempts"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempt_answers" ADD CONSTRAINT "practice_attempt_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "app"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."practice_attempt_answers" ADD CONSTRAINT "practice_attempt_answers_selected_option_id_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "app"."question_options"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_guardians" ADD CONSTRAINT "learner_guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_guardians" ADD CONSTRAINT "learner_guardians_learner_id_fkey" FOREIGN KEY ("tenant_id","learner_id") REFERENCES "app"."learners"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."learner_guardians" ADD CONSTRAINT "learner_guardians_guardian_id_fkey" FOREIGN KEY ("tenant_id","guardian_id") REFERENCES "app"."guardians"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruption_impacts" ADD CONSTRAINT "disruption_impacts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruption_impacts" ADD CONSTRAINT "disruption_impacts_disruption_id_fkey" FOREIGN KEY ("tenant_id","disruption_id") REFERENCES "app"."disruptions"("id","tenant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruption_impacts" ADD CONSTRAINT "disruption_impacts_lesson_id_fkey" FOREIGN KEY ("tenant_id","lesson_id") REFERENCES "app"."lessons"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disruption_impacts" ADD CONSTRAINT "disruption_impacts_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."tenant_memberships" ADD CONSTRAINT "tenant_memberships_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."idempotency_keys" ADD CONSTRAINT "idempotency_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "app"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_sessions_user_active_idx" ON "app"."auth_sessions" USING btree ("user_id" uuid_ops) WHERE (revoked_at IS NULL);--> statement-breakpoint
CREATE INDEX "otp_challenges_lookup_idx" ON "app"."otp_challenges" USING btree ("destination" text_ops,"purpose" enum_ops,"created_at" enum_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uq" ON "app"."users" USING btree ("email" citext_ops) WHERE ((deleted_at IS NULL) AND (email IS NOT NULL));--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_uq" ON "app"."users" USING btree ("phone" text_ops) WHERE ((deleted_at IS NULL) AND (phone IS NOT NULL));--> statement-breakpoint
CREATE INDEX "files_uploaded_by_fk_idx" ON "app"."files" USING btree ("uploaded_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "tenant_profile_logo_file_id_fk_idx" ON "app"."tenant_profile" USING btree ("logo_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "instructor_pay_rates_instructor_id_fk_idx" ON "app"."instructor_pay_rates" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "instructor_shift_assignments_instructor_id_fk_idx" ON "app"."instructor_shift_assignments" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "instructor_shift_assignments_shift_template_id_fk_idx" ON "app"."instructor_shift_assignments" USING btree ("shift_template_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_documents_expiry_idx" ON "app"."vehicle_documents" USING btree ("expires_on" date_ops);--> statement-breakpoint
CREATE INDEX "vehicle_documents_file_id_fk_idx" ON "app"."vehicle_documents" USING btree ("file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_documents_vehicle_type_idx" ON "app"."vehicle_documents" USING btree ("vehicle_id" uuid_ops,"document_type" uuid_ops,"expires_on" date_ops);--> statement-breakpoint
CREATE INDEX "instructor_leaves_decided_by_fk_idx" ON "app"."instructor_leaves" USING btree ("decided_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "instructor_leaves_instructor_time_idx" ON "app"."instructor_leaves" USING btree ("instructor_id" uuid_ops,"starts_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "instructor_leaves_requested_by_fk_idx" ON "app"."instructor_leaves" USING btree ("requested_by" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_registration_uq" ON "app"."vehicles" USING btree ("tenant_id" uuid_ops,"registration_number" uuid_ops) WHERE ((deleted_at IS NULL) AND (registration_number IS NOT NULL));--> statement-breakpoint
CREATE INDEX "vehicle_service_due_idx" ON "app"."vehicle_service_records" USING btree ("next_due_on" date_ops) WHERE (status = 'completed'::service_status);--> statement-breakpoint
CREATE INDEX "vehicle_service_records_bill_file_id_fk_idx" ON "app"."vehicle_service_records" USING btree ("bill_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_service_records_incident_id_fk_idx" ON "app"."vehicle_service_records" USING btree ("incident_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_service_records_vehicle_id_fk_idx" ON "app"."vehicle_service_records" USING btree ("vehicle_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "fuel_logs_filled_by_fk_idx" ON "app"."fuel_logs" USING btree ("filled_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "fuel_logs_receipt_file_id_fk_idx" ON "app"."fuel_logs" USING btree ("receipt_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "fuel_logs_vehicle_time_idx" ON "app"."fuel_logs" USING btree ("vehicle_id" timestamptz_ops,"filled_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "enquiry_activities_enquiry_idx" ON "app"."enquiry_activities" USING btree ("enquiry_id" uuid_ops,"performed_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "enquiry_activities_performed_by_fk_idx" ON "app"."enquiry_activities" USING btree ("performed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "enquiries_assigned_to_fk_idx" ON "app"."enquiries" USING btree ("assigned_to" uuid_ops);--> statement-breakpoint
CREATE INDEX "enquiries_interested_course_id_fk_idx" ON "app"."enquiries" USING btree ("interested_course_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enquiries_learner_id_fk_idx" ON "app"."enquiries" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enquiries_name_trgm" ON "app"."enquiries" USING gin ("full_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "enquiries_phone_trgm" ON "app"."enquiries" USING gin ("phone" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "enquiries_status_followup_idx" ON "app"."enquiries" USING btree ("status" enum_ops,"next_follow_up_at" enum_ops);--> statement-breakpoint
CREATE INDEX "learners_name_trgm" ON "app"."learners" USING gin ("full_name" gin_trgm_ops) WHERE (deleted_at IS NULL);--> statement-breakpoint
CREATE INDEX "learners_phone_trgm" ON "app"."learners" USING gin ("phone" gin_trgm_ops) WHERE (deleted_at IS NULL);--> statement-breakpoint
CREATE INDEX "learners_source_enquiry_id_fk_idx" ON "app"."learners" USING btree ("source_enquiry_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "learners_status_idx" ON "app"."learners" USING btree ("status" enum_ops) WHERE (deleted_at IS NULL);--> statement-breakpoint
CREATE INDEX "vehicle_usage_logs_driver_user_id_fk_idx" ON "app"."vehicle_usage_logs" USING btree ("driver_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_usage_logs_vehicle_id_fk_idx" ON "app"."vehicle_usage_logs" USING btree ("vehicle_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_attributed_instructor_id_fk_idx" ON "app"."traffic_fines" USING btree ("attributed_instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_attributed_learner_id_fk_idx" ON "app"."traffic_fines" USING btree ("attributed_learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_attributed_user_id_fk_idx" ON "app"."traffic_fines" USING btree ("attributed_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_evidence_file_id_fk_idx" ON "app"."traffic_fines" USING btree ("evidence_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_lesson_id_fk_idx" ON "app"."traffic_fines" USING btree ("lesson_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_recovery_invoice_line_id_fk_idx" ON "app"."traffic_fines" USING btree ("recovery_invoice_line_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_usage_log_id_fk_idx" ON "app"."traffic_fines" USING btree ("usage_log_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "traffic_fines_vehicle_time_idx" ON "app"."traffic_fines" USING btree ("vehicle_id" timestamptz_ops,"offence_at" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "learner_addresses_one_default_uq" ON "app"."learner_addresses" USING btree ("tenant_id" uuid_ops,"learner_id" uuid_ops) WHERE is_default_pickup;--> statement-breakpoint
CREATE UNIQUE INDEX "guardians_phone_uq" ON "app"."guardians" USING btree ("tenant_id" text_ops,"phone" uuid_ops) WHERE (deleted_at IS NULL);--> statement-breakpoint
CREATE INDEX "learner_documents_file_id_fk_idx" ON "app"."learner_documents" USING btree ("file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "learner_documents_learner_idx" ON "app"."learner_documents" USING btree ("learner_id" uuid_ops,"document_type" uuid_ops);--> statement-breakpoint
CREATE INDEX "learner_documents_verified_by_fk_idx" ON "app"."learner_documents" USING btree ("verified_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "course_price_history_changed_by_fk_idx" ON "app"."course_price_history" USING btree ("changed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollment_agreements_guardian_id_fk_idx" ON "app"."enrollment_agreements" USING btree ("guardian_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollment_agreements_signature_file_id_fk_idx" ON "app"."enrollment_agreements" USING btree ("signature_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollment_agreements_signed_pdf_file_id_fk_idx" ON "app"."enrollment_agreements" USING btree ("signed_pdf_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollment_installments_invoice_id_fk_idx" ON "app"."enrollment_installments" USING btree ("invoice_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_booked_by_fk_idx" ON "app"."lessons" USING btree ("booked_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_cancelled_by_fk_idx" ON "app"."lessons" USING btree ("cancelled_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_enquiry_id_fk_idx" ON "app"."lessons" USING btree ("enquiry_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_enrollment_idx" ON "app"."lessons" USING btree ("enrollment_id" uuid_ops) WHERE (enrollment_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "lessons_instructor_time_idx" ON "app"."lessons" USING btree ("instructor_id" uuid_ops,"starts_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_learner_time_idx" ON "app"."lessons" USING btree ("learner_id" timestamptz_ops,"starts_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "lessons_pickup_address_id_fk_idx" ON "app"."lessons" USING btree ("pickup_address_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_rto_test_id_fk_idx" ON "app"."lessons" USING btree ("rto_test_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lessons_upcoming_idx" ON "app"."lessons" USING btree ("starts_at" timestamptz_ops) WHERE (status = 'scheduled'::lesson_status);--> statement-breakpoint
CREATE INDEX "lessons_vehicle_during_gist" ON "app"."lessons" USING gist ("vehicle_id" range_ops,"during" range_ops);--> statement-breakpoint
CREATE INDEX "lessons_vehicle_time_idx" ON "app"."lessons" USING btree ("vehicle_id" uuid_ops,"starts_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_course_id_fk_idx" ON "app"."enrollments" USING btree ("course_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_learner_idx" ON "app"."enrollments" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_one_open_per_course_uq" ON "app"."enrollments" USING btree ("tenant_id" uuid_ops,"learner_id" uuid_ops,"course_id" uuid_ops) WHERE (status = ANY (ARRAY['draft'::enrollment_status, 'active'::enrollment_status, 'on_hold'::enrollment_status]));--> statement-breakpoint
CREATE INDEX "enrollments_pickup_address_id_fk_idx" ON "app"."enrollments" USING btree ("pickup_address_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_primary_instructor_id_fk_idx" ON "app"."enrollments" USING btree ("primary_instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_primary_vehicle_id_fk_idx" ON "app"."enrollments" USING btree ("primary_vehicle_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_source_enquiry_id_fk_idx" ON "app"."enrollments" USING btree ("source_enquiry_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "enrollments_trial_lesson_id_fk_idx" ON "app"."enrollments" USING btree ("trial_lesson_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_class_session_id_fk_idx" ON "app"."resource_reservations" USING btree ("class_session_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_during_gist" ON "app"."resource_reservations" USING gist ("during" range_ops) WHERE is_active;--> statement-breakpoint
CREATE INDEX "resource_reservations_instructor_id_fk_idx" ON "app"."resource_reservations" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_instructor_leave_id_fk_idx" ON "app"."resource_reservations" USING btree ("instructor_leave_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_learner_id_fk_idx" ON "app"."resource_reservations" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_lesson_idx" ON "app"."resource_reservations" USING btree ("lesson_id" uuid_ops) WHERE (lesson_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "resource_reservations_vehicle_id_fk_idx" ON "app"."resource_reservations" USING btree ("vehicle_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_vehicle_incident_id_fk_idx" ON "app"."resource_reservations" USING btree ("vehicle_incident_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "resource_reservations_vehicle_service_id_fk_idx" ON "app"."resource_reservations" USING btree ("vehicle_service_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lesson_events_actor_user_id_fk_idx" ON "app"."lesson_events" USING btree ("actor_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lesson_events_lesson_idx" ON "app"."lesson_events" USING btree ("lesson_id" uuid_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "class_sessions_instructor_id_fk_idx" ON "app"."class_sessions" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "disruptions_instructor_leave_id_fk_idx" ON "app"."disruptions" USING btree ("instructor_leave_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "disruptions_vehicle_incident_id_fk_idx" ON "app"."disruptions" USING btree ("vehicle_incident_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "lesson_reports_instructor_id_fk_idx" ON "app"."lesson_reports" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "questions_image_file_id_fk_idx" ON "app"."questions" USING btree ("image_file_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "question_options_one_correct_uq" ON "app"."question_options" USING btree ("question_id" uuid_ops) WHERE is_correct;--> statement-breakpoint
CREATE INDEX "practice_attempts_learner_idx" ON "app"."practice_attempts" USING btree ("learner_id" timestamptz_ops,"started_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "licences_expiry_active_idx" ON "app"."licences" USING btree ("expires_on" date_ops) WHERE (status = 'active'::licence_status);--> statement-breakpoint
CREATE INDEX "licences_file_id_fk_idx" ON "app"."licences" USING btree ("file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "licences_learner_id_fk_idx" ON "app"."licences" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "licence_journeys_assigned_staff_id_fk_idx" ON "app"."licence_journeys" USING btree ("assigned_staff_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "licence_journeys_driving_licence_id_fk_idx" ON "app"."licence_journeys" USING btree ("driving_licence_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "licence_journeys_enrollment_id_fk_idx" ON "app"."licence_journeys" USING btree ("enrollment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "licence_journeys_learner_licence_id_fk_idx" ON "app"."licence_journeys" USING btree ("learner_licence_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "licence_journeys_open_uq" ON "app"."licence_journeys" USING btree ("tenant_id" enum_ops,"learner_id" uuid_ops,"licence_class" uuid_ops) WHERE (stage <> ALL (ARRAY['dl_issued'::licence_stage, 'withdrawn'::licence_stage]));--> statement-breakpoint
CREATE INDEX "licence_journeys_stage_idx" ON "app"."licence_journeys" USING btree ("stage" enum_ops);--> statement-breakpoint
CREATE INDEX "licence_journey_events_changed_by_fk_idx" ON "app"."licence_journey_events" USING btree ("changed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "licence_journey_events_journey_id_fk_idx" ON "app"."licence_journey_events" USING btree ("journey_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "rto_tests_scheduled_idx" ON "app"."rto_tests" USING btree ("scheduled_at" timestamptz_ops) WHERE (result = 'scheduled'::rto_test_result);--> statement-breakpoint
CREATE INDEX "rto_tests_vehicle_id_fk_idx" ON "app"."rto_tests" USING btree ("vehicle_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoices_enrollment_id_fk_idx" ON "app"."invoices" USING btree ("enrollment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoices_issued_by_fk_idx" ON "app"."invoices" USING btree ("issued_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoices_learner_idx" ON "app"."invoices" USING btree ("learner_id" uuid_ops,"issue_date" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoices_outstanding_idx" ON "app"."invoices" USING btree ("due_date" date_ops) WHERE (status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status]));--> statement-breakpoint
CREATE INDEX "invoices_pdf_file_id_fk_idx" ON "app"."invoices" USING btree ("pdf_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoice_lines_enrollment_id_fk_idx" ON "app"."invoice_lines" USING btree ("enrollment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoice_lines_invoice_id_fk_idx" ON "app"."invoice_lines" USING btree ("invoice_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_lines_lesson_uq" ON "app"."invoice_lines" USING btree ("tenant_id" uuid_ops,"lesson_id" uuid_ops) WHERE (lesson_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "invoice_lines_licence_journey_id_fk_idx" ON "app"."invoice_lines" USING btree ("licence_journey_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "invoice_lines_traffic_fine_id_fk_idx" ON "app"."invoice_lines" USING btree ("traffic_fine_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "payments_learner_idx" ON "app"."payments" USING btree ("learner_id" uuid_ops,"received_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "payments_payer_guardian_id_fk_idx" ON "app"."payments" USING btree ("payer_guardian_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "payments_received_by_fk_idx" ON "app"."payments" USING btree ("received_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "payments_received_idx" ON "app"."payments" USING btree ("received_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "payment_allocations_invoice_id_fk_idx" ON "app"."payment_allocations" USING btree ("invoice_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "credit_notes_invoice_id_fk_idx" ON "app"."credit_notes" USING btree ("invoice_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "credit_notes_issued_by_fk_idx" ON "app"."credit_notes" USING btree ("issued_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "credit_notes_pdf_file_id_fk_idx" ON "app"."credit_notes" USING btree ("pdf_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "refunds_credit_note_id_fk_idx" ON "app"."refunds" USING btree ("credit_note_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "refunds_payment_id_fk_idx" ON "app"."refunds" USING btree ("payment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "refunds_processed_by_fk_idx" ON "app"."refunds" USING btree ("processed_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "payroll_periods_finalized_by_fk_idx" ON "app"."payroll_periods" USING btree ("finalized_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "payroll_entries_instructor_id_fk_idx" ON "app"."payroll_entries" USING btree ("instructor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "payroll_entries_payslip_file_id_fk_idx" ON "app"."payroll_entries" USING btree ("payslip_file_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "payroll_entry_lines_entry_id_fk_idx" ON "app"."payroll_entry_lines" USING btree ("entry_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "payroll_lines_class_uq" ON "app"."payroll_entry_lines" USING btree ("tenant_id" uuid_ops,"class_session_id" uuid_ops) WHERE (class_session_id IS NOT NULL);--> statement-breakpoint
CREATE UNIQUE INDEX "payroll_lines_lesson_uq" ON "app"."payroll_entry_lines" USING btree ("tenant_id" uuid_ops,"lesson_id" uuid_ops) WHERE (lesson_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "notifications_inbox_idx" ON "app"."notifications" USING btree ("user_id" timestamptz_ops,"created_at" uuid_ops) WHERE (channel = 'in_app'::notification_channel);--> statement-breakpoint
CREATE INDEX "notifications_unread_idx" ON "app"."notifications" USING btree ("user_id" uuid_ops) WHERE ((channel = 'in_app'::notification_channel) AND (read_at IS NULL));--> statement-breakpoint
CREATE INDEX "push_subscriptions_user_id_fk_idx" ON "app"."push_subscriptions" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "reviews_learner_id_fk_idx" ON "app"."reviews" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "outbox_unprocessed_idx" ON "app"."outbox_events" USING btree ("id" int8_ops) WHERE (processed_at IS NULL);--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "app"."audit_logs" USING btree ("actor_user_id" timestamptz_ops,"created_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "app"."audit_logs" USING btree ("entity_type" timestamptz_ops,"entity_id" timestamptz_ops,"created_at" text_ops);--> statement-breakpoint
CREATE INDEX "tenants_created_by_user_id_fk_idx" ON "app"."tenants" USING btree ("created_by_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "tenants_plan_id_fk_idx" ON "app"."tenants" USING btree ("plan_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_incidents_acknowledged_by_fk_idx" ON "app"."vehicle_incidents" USING btree ("acknowledged_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_incidents_lesson_id_fk_idx" ON "app"."vehicle_incidents" USING btree ("lesson_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_incidents_reported_by_fk_idx" ON "app"."vehicle_incidents" USING btree ("reported_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "vehicle_incidents_vehicle_idx" ON "app"."vehicle_incidents" USING btree ("vehicle_id" uuid_ops,"reported_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "membership_roles_granted_by_fk_idx" ON "app"."membership_roles" USING btree ("granted_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "lesson_skill_assessments_skill_id_fk_idx" ON "app"."lesson_skill_assessments" USING btree ("skill_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "class_attendances_enrollment_id_fk_idx" ON "app"."class_attendances" USING btree ("enrollment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "class_attendances_learner_id_fk_idx" ON "app"."class_attendances" USING btree ("learner_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "class_attendances_marked_by_fk_idx" ON "app"."class_attendances" USING btree ("marked_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "practice_attempt_answers_question_id_fk_idx" ON "app"."practice_attempt_answers" USING btree ("question_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "practice_attempt_answers_selected_option_id_fk_idx" ON "app"."practice_attempt_answers" USING btree ("selected_option_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "learner_guardians_guardian_id_fk_idx" ON "app"."learner_guardians" USING btree ("guardian_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "disruption_impacts_lesson_id_fk_idx" ON "app"."disruption_impacts" USING btree ("lesson_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "disruption_impacts_resolved_by_fk_idx" ON "app"."disruption_impacts" USING btree ("resolved_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "tenant_memberships_invited_by_fk_idx" ON "app"."tenant_memberships" USING btree ("invited_by" uuid_ops);--> statement-breakpoint
CREATE INDEX "tenant_memberships_user_idx" ON "app"."tenant_memberships" USING btree ("user_id" uuid_ops) WHERE (status = 'active'::membership_status);--> statement-breakpoint
CREATE VIEW "app"."v_vehicle_breakdowns" WITH (security_invoker = true) AS (SELECT i.tenant_id, i.vehicle_id, v.display_name, count(*) AS breakdowns_90d, count(*) FILTER (WHERE i.reported_at >= (now() - '30 days'::interval)) AS breakdowns_30d, COALESCE(round(sum(EXTRACT(epoch FROM COALESCE(i.resolved_at, now()) - i.reported_at) / 3600::numeric), 1), 0::numeric) AS downtime_hours_90d FROM vehicle_incidents i JOIN vehicles v ON v.id = i.vehicle_id AND v.tenant_id = i.tenant_id WHERE i.incident_type = 'breakdown'::incident_type AND i.reported_at >= (now() - '90 days'::interval) GROUP BY i.tenant_id, i.vehicle_id, v.display_name);--> statement-breakpoint
CREATE VIEW "app"."v_instructor_hours" WITH (security_invoker = true) AS (SELECT tenant_id, instructor_id, date_trunc('month'::text, (starts_at AT TIME ZONE tenant_timezone(tenant_id)))::date AS month, count(*) AS lessons, sum(EXTRACT(epoch FROM ends_at - starts_at) / 60::numeric)::integer AS taught_minutes FROM lessons l WHERE status = ANY (ARRAY['completed'::lesson_status, 'no_show'::lesson_status, 'late_cancelled'::lesson_status]) GROUP BY tenant_id, instructor_id, (date_trunc('month'::text, (starts_at AT TIME ZONE tenant_timezone(tenant_id)))::date));--> statement-breakpoint
CREATE VIEW "app"."v_readiness" WITH (security_invoker = true) AS (SELECT le.tenant_id, le.id AS learner_id, mt.attempts_considered, mt.avg_pct, mt.attempts_considered >= rr.last_n AND mt.avg_pct >= rr.min_pct::numeric AS ll_ready, sk.core_total, sk.core_competent, sk.core_total > 0 AND sk.core_total = sk.core_competent AS core_skills_ready, COALESCE(lr.recommends_test_readiness, false) AS instructor_recommends, sk.core_total > 0 AND sk.core_total = sk.core_competent AND COALESCE(lr.recommends_test_readiness, false) AS dl_ready FROM learners le CROSS JOIN LATERAL ( SELECT COALESCE((setting_json(le.tenant_id, 'assessments.ll_ready_rule'::text) ->> 'last_n'::text)::integer, 3) AS last_n, COALESCE((setting_json(le.tenant_id, 'assessments.ll_ready_rule'::text) ->> 'min_pct'::text)::integer, 80) AS min_pct) rr LEFT JOIN LATERAL ( SELECT count(*) AS attempts_considered, COALESCE(round(avg(100.0 * a.score::numeric / a.question_count::numeric), 1), 0::numeric) AS avg_pct FROM ( SELECT pa.score, pa.question_count, row_number() OVER (ORDER BY pa.submitted_at DESC) AS rn FROM practice_attempts pa WHERE pa.learner_id = le.id AND pa.tenant_id = le.tenant_id AND pa.mode = 'mock_ll_test'::practice_mode AND pa.status = 'submitted'::practice_attempt_status) a WHERE a.rn <= rr.last_n) mt ON true LEFT JOIN LATERAL ( SELECT count(*) FILTER (WHERE s.is_core_for_test) AS core_total, count(*) FILTER (WHERE s.is_core_for_test AND (p.level = ANY (ARRAY['competent'::skill_level, 'test_ready'::skill_level]))) AS core_competent FROM v_learner_skill_progress p JOIN skills s ON s.id = p.skill_id WHERE p.learner_id = le.id AND p.tenant_id = le.tenant_id) sk ON true LEFT JOIN LATERAL ( SELECT r.recommends_test_readiness FROM lesson_reports r JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id WHERE l.learner_id = le.id AND l.tenant_id = le.tenant_id ORDER BY r.submitted_at DESC LIMIT 1) lr ON true WHERE le.deleted_at IS NULL);--> statement-breakpoint
CREATE VIEW "app"."v_first_attempt_pass_rate" WITH (security_invoker = true) AS (SELECT t.tenant_id, date_trunc('month'::text, (t.scheduled_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date AS month, t.test_type, e.course_id, count(*) FILTER (WHERE t.result = 'passed'::rto_test_result) AS passed, count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result])) AS decided, CASE WHEN count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result])) = 0 THEN NULL::numeric ELSE round(100.0 * count(*) FILTER (WHERE t.result = 'passed'::rto_test_result)::numeric / count(*) FILTER (WHERE t.result = ANY (ARRAY['passed'::rto_test_result, 'failed'::rto_test_result]))::numeric, 1) END AS pass_rate_pct FROM rto_tests t JOIN licence_journeys j ON j.id = t.journey_id AND j.tenant_id = t.tenant_id LEFT JOIN enrollments e ON e.id = j.enrollment_id AND e.tenant_id = j.tenant_id WHERE t.attempt_number = 1 GROUP BY t.tenant_id, (date_trunc('month'::text, (t.scheduled_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date), t.test_type, e.course_id);--> statement-breakpoint
CREATE VIEW "app"."v_enquiry_funnel" WITH (security_invoker = true) AS (SELECT tenant_id, date_trunc('month'::text, (created_at AT TIME ZONE tenant_timezone(tenant_id)))::date AS month, source, count(*) AS enquiries, count(*) FILTER (WHERE (status = ANY (ARRAY['trial_scheduled'::enquiry_status, 'trial_completed'::enquiry_status, 'converted'::enquiry_status])) OR (EXISTS ( SELECT 1 FROM lessons l WHERE l.enquiry_id = q.id AND l.tenant_id = q.tenant_id))) AS reached_trial, count(*) FILTER (WHERE status = 'converted'::enquiry_status) AS converted FROM enquiries q GROUP BY tenant_id, (date_trunc('month'::text, (created_at AT TIME ZONE tenant_timezone(tenant_id)))::date), source);--> statement-breakpoint
CREATE VIEW "app"."v_daily_revenue" WITH (security_invoker = true) AS (SELECT i.tenant_id, i.issue_date AS day, il.line_type, e.course_id, sum(il.taxable_value_paise) AS taxable_paise, sum(il.cgst_paise + il.sgst_paise + il.igst_paise) AS gst_paise, sum( CASE WHEN il.line_type = 'government_fee'::invoice_line_type THEN il.line_total_paise ELSE 0::bigint END) AS government_fee_paise FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id AND i.tenant_id = il.tenant_id LEFT JOIN enrollments e ON e.id = il.enrollment_id AND e.tenant_id = il.tenant_id WHERE i.status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status, 'paid'::invoice_status]) GROUP BY i.tenant_id, i.issue_date, il.line_type, e.course_id);--> statement-breakpoint
CREATE VIEW "app"."v_daily_collections" WITH (security_invoker = true) AS (SELECT tenant_id, (received_at AT TIME ZONE tenant_timezone(tenant_id))::date AS day, method, sum(amount_paise - refunded_paise) AS collected_paise, count(*) AS payments FROM payments p WHERE status = ANY (ARRAY['completed'::payment_status, 'partially_refunded'::payment_status]) GROUP BY tenant_id, ((received_at AT TIME ZONE tenant_timezone(tenant_id))::date), method);--> statement-breakpoint
CREATE VIEW "app"."v_tenant_usage" WITH (security_invoker = true) AS (SELECT t.id AS tenant_id, t.slug, t.name, t.status, p.code AS plan_code, ( SELECT count(*) AS count FROM vehicles v WHERE v.tenant_id = t.id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status) AS vehicles, ( SELECT count(*) AS count FROM instructors i WHERE i.tenant_id = t.id AND i.deleted_at IS NULL AND i.status = 'active'::instructor_status) AS instructors, ( SELECT count(*) AS count FROM learners l WHERE l.tenant_id = t.id AND l.deleted_at IS NULL AND l.status = 'active'::learner_status) AS active_learners, COALESCE((t.plan_overrides ->> 'max_vehicles'::text)::integer, p.max_vehicles) AS max_vehicles, COALESCE((t.plan_overrides ->> 'max_instructors'::text)::integer, p.max_instructors) AS max_instructors, COALESCE((t.plan_overrides ->> 'max_active_learners'::text)::integer, p.max_active_learners) AS max_active_learners FROM tenants t JOIN plans p ON p.id = t.plan_id);--> statement-breakpoint
CREATE VIEW "app"."v_enrollment_usage" WITH (security_invoker = true) AS (SELECT ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total, count(l.id) FILTER (WHERE (l.status = ANY (ARRAY['completed'::lesson_status, 'late_cancelled'::lesson_status, 'no_show'::lesson_status])) AND NOT l.consumption_waived) AS consumed, count(l.id) FILTER (WHERE l.status = ANY (ARRAY['scheduled'::lesson_status, 'in_progress'::lesson_status])) AS booked, ee.quantity_total - count(l.id) FILTER (WHERE (l.status = ANY (ARRAY['completed'::lesson_status, 'late_cancelled'::lesson_status, 'no_show'::lesson_status])) AND NOT l.consumption_waived) - count(l.id) FILTER (WHERE l.status = ANY (ARRAY['scheduled'::lesson_status, 'in_progress'::lesson_status])) AS remaining FROM enrollment_entitlements ee LEFT JOIN lessons l ON l.enrollment_id = ee.enrollment_id AND l.tenant_id = ee.tenant_id AND l.billing_status = 'included'::lesson_billing_status AND (ee.component_type = 'practical_lesson'::course_component_type AND l.lesson_type = 'practical'::lesson_type OR ee.component_type = 'simulator_session'::course_component_type AND l.lesson_type = 'simulator'::lesson_type) WHERE ee.component_type = ANY (ARRAY['practical_lesson'::course_component_type, 'simulator_session'::course_component_type]) GROUP BY ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total);--> statement-breakpoint
CREATE VIEW "app"."v_learner_skill_progress" WITH (security_invoker = true) AS (SELECT DISTINCT ON (l.learner_id, a.skill_id) l.tenant_id, l.learner_id, a.skill_id, a.level, r.instructor_id, r.submitted_at AS assessed_at FROM lesson_skill_assessments a JOIN lesson_reports r ON r.id = a.lesson_report_id AND r.tenant_id = a.tenant_id JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id ORDER BY l.learner_id, a.skill_id, r.submitted_at DESC);--> statement-breakpoint
CREATE VIEW "app"."v_learner_balances" WITH (security_invoker = true) AS (SELECT tenant_id, learner_id, COALESCE(sum(total_paise) FILTER (WHERE status <> 'void'::invoice_status AND status <> 'draft'::invoice_status), 0::numeric) AS invoiced_paise, COALESCE(sum(amount_paid_paise) FILTER (WHERE status <> 'void'::invoice_status AND status <> 'draft'::invoice_status), 0::numeric) AS paid_paise, COALESCE(sum(balance_paise) FILTER (WHERE status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status])), 0::numeric) AS outstanding_paise FROM invoices i GROUP BY tenant_id, learner_id);--> statement-breakpoint
CREATE VIEW "app"."v_dues_ageing" WITH (security_invoker = true) AS (SELECT tenant_id, id AS invoice_id, learner_id, invoice_number, total_paise, balance_paise, COALESCE(due_date, issue_date) AS due_date, GREATEST((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date), 0) AS days_overdue, CASE WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 0 THEN 'not_due'::text WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 30 THEN '0_30'::text WHEN ((now() AT TIME ZONE tenant_timezone(tenant_id))::date - COALESCE(due_date, issue_date)) <= 60 THEN '31_60'::text ELSE '60_plus'::text END AS bucket FROM invoices i WHERE (status = ANY (ARRAY['issued'::invoice_status, 'partially_paid'::invoice_status])) AND balance_paise > 0);--> statement-breakpoint
CREATE VIEW "app"."v_licence_pipeline" WITH (security_invoker = true) AS (SELECT j.tenant_id, j.id AS journey_id, j.learner_id, j.licence_class, j.stage, j.stage_changed_at, ll.licence_number AS ll_number, ll.issued_on AS ll_issued_on, ll.expires_on AS ll_expires_on, ll.issued_on + setting_int(j.tenant_id, 'licence.ll_to_dl_min_days'::text, 30) AS dl_eligible_from, ll.expires_on - (now() AT TIME ZONE tenant_timezone(j.tenant_id))::date AS ll_days_left, nt.next_test_at FROM licence_journeys j LEFT JOIN licences ll ON ll.id = j.learner_licence_id AND ll.tenant_id = j.tenant_id LEFT JOIN LATERAL ( SELECT min(t.scheduled_at) AS next_test_at FROM rto_tests t WHERE t.journey_id = j.id AND t.tenant_id = j.tenant_id AND t.result = 'scheduled'::rto_test_result) nt ON true WHERE j.stage <> ALL (ARRAY['dl_issued'::licence_stage, 'withdrawn'::licence_stage]));--> statement-breakpoint
CREATE VIEW "app"."v_expiring_items" WITH (security_invoker = true) AS (SELECT l.tenant_id, 'learner_licence'::text AS item_type, l.learner_id AS entity_id, l.licence_number AS label, l.expires_on FROM licences l WHERE l.kind = 'learner_licence'::licence_kind AND l.status = 'active'::licence_status UNION ALL SELECT d.tenant_id, 'vehicle_'::text || d.document_type::text AS item_type, d.vehicle_id AS entity_id, v.display_name AS label, d.expires_on FROM ( SELECT DISTINCT ON (vd.vehicle_id, vd.document_type) vd.tenant_id, vd.id, vd.vehicle_id, vd.document_type, vd.document_number, vd.issuer, vd.issued_on, vd.expires_on, vd.cost_paise, vd.file_id, vd.created_at, vd.updated_at, vd.created_by, vd.updated_by FROM vehicle_documents vd WHERE vd.expires_on IS NOT NULL ORDER BY vd.vehicle_id, vd.document_type, vd.expires_on DESC) d JOIN vehicles v ON v.id = d.vehicle_id AND v.tenant_id = d.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status UNION ALL SELECT s.tenant_id, 'vehicle_service_due'::text AS item_type, s.vehicle_id AS entity_id, v.display_name AS label, s.next_due_on AS expires_on FROM ( SELECT DISTINCT ON (sr.vehicle_id) sr.tenant_id, sr.id, sr.vehicle_id, sr.service_type, sr.status, sr.incident_id, sr.scheduled_for, sr.started_at, sr.completed_at, sr.odometer_km, sr.vendor_name, sr.description, sr.cost_paise, sr.bill_file_id, sr.next_due_on, sr.next_due_odometer_km, sr.created_at, sr.updated_at, sr.created_by, sr.updated_by FROM vehicle_service_records sr WHERE sr.status = 'completed'::service_status AND sr.next_due_on IS NOT NULL ORDER BY sr.vehicle_id, sr.completed_at DESC NULLS LAST) s JOIN vehicles v ON v.id = s.vehicle_id AND v.tenant_id = s.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'::vehicle_status UNION ALL SELECT i.tenant_id, 'instructor_licence'::text AS item_type, i.id AS entity_id, i.employee_code AS label, i.driving_licence_expires_on AS expires_on FROM instructors i WHERE i.deleted_at IS NULL AND i.status = 'active'::instructor_status);--> statement-breakpoint
CREATE VIEW "app"."v_vehicle_costs_monthly" WITH (security_invoker = true) AS (WITH costs AS ( SELECT f.tenant_id, f.vehicle_id, date_trunc('month'::text, (f.filled_at AT TIME ZONE tenant_timezone(f.tenant_id)))::date AS month, f.cost_paise AS fuel_paise, 0::bigint AS service_paise, 0::bigint AS document_paise, 0::bigint AS fine_paise FROM fuel_logs f UNION ALL SELECT s.tenant_id, s.vehicle_id, date_trunc('month'::text, (COALESCE(s.completed_at, s.started_at, s.scheduled_for::timestamp with time zone) AT TIME ZONE tenant_timezone(s.tenant_id)))::date AS date_trunc, 0, s.cost_paise, 0, 0 FROM vehicle_service_records s WHERE s.status = 'completed'::service_status UNION ALL SELECT d.tenant_id, d.vehicle_id, date_trunc('month'::text, d.issued_on::timestamp with time zone)::date AS date_trunc, 0, 0, COALESCE(d.cost_paise, 0::bigint) AS "coalesce", 0 FROM vehicle_documents d WHERE d.issued_on IS NOT NULL UNION ALL SELECT t.tenant_id, t.vehicle_id, date_trunc('month'::text, (t.offence_at AT TIME ZONE tenant_timezone(t.tenant_id)))::date AS date_trunc, 0, 0, 0, t.amount_paise FROM traffic_fines t WHERE t.liability = 'school'::fine_liability ), km AS ( SELECT l.tenant_id, l.vehicle_id, date_trunc('month'::text, (l.starts_at AT TIME ZONE tenant_timezone(l.tenant_id)))::date AS month, COALESCE(sum(l.end_odometer_km - l.start_odometer_km), 0::bigint) AS km_driven FROM lessons l WHERE l.status = 'completed'::lesson_status AND l.end_odometer_km IS NOT NULL AND l.start_odometer_km IS NOT NULL GROUP BY l.tenant_id, l.vehicle_id, (date_trunc('month'::text, (l.starts_at AT TIME ZONE tenant_timezone(l.tenant_id)))::date) ) SELECT c.tenant_id, c.vehicle_id, c.month, sum(c.fuel_paise) AS fuel_paise, sum(c.service_paise) AS service_paise, sum(c.document_paise) AS document_paise, sum(c.fine_paise) AS fine_paise, sum(c.fuel_paise + c.service_paise + c.document_paise + c.fine_paise) AS total_paise, COALESCE(max(k.km_driven), 0::bigint) AS km_driven FROM costs c LEFT JOIN km k ON k.tenant_id = c.tenant_id AND k.vehicle_id = c.vehicle_id AND k.month = c.month GROUP BY c.tenant_id, c.vehicle_id, c.month);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."access_tokens" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "members_of_current_tenant" ON "app"."users" AS PERMISSIVE FOR SELECT TO "app_runtime" USING ((EXISTS ( SELECT 1
   FROM tenant_memberships m
  WHERE ((m.user_id = users.id) AND (m.tenant_id = current_tenant_id()) AND (m.status <> 'removed'::membership_status)))));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."files" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."tenant_profile" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."instructors" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."instructor_pay_rates" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."shift_templates" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."instructor_shift_assignments" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."vehicle_documents" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."instructor_leaves" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."vehicles" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."vehicle_service_records" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."fuel_logs" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enquiry_activities" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enquiries" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."learners" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."vehicle_usage_logs" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."traffic_fines" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."learner_addresses" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."guardians" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."learner_documents" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."courses" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."course_price_history" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enrollment_entitlements" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enrollment_agreements" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enrollment_installments" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."lessons" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."enrollments" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."course_components" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."resource_reservations" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."lesson_events" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."class_sessions" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."disruptions" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "library_read" ON "app"."skills" AS PERMISSIVE FOR SELECT TO public USING (((tenant_id IS NULL) OR (tenant_id = current_tenant_id())));--> statement-breakpoint
CREATE POLICY "library_write" ON "app"."skills" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."lesson_reports" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "library_read" ON "app"."questions" AS PERMISSIVE FOR SELECT TO public USING (((tenant_id IS NULL) OR (tenant_id = current_tenant_id())));--> statement-breakpoint
CREATE POLICY "library_write" ON "app"."questions" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "library_read" ON "app"."question_options" AS PERMISSIVE FOR SELECT TO public USING (((tenant_id IS NULL) OR (tenant_id = current_tenant_id())));--> statement-breakpoint
CREATE POLICY "library_write" ON "app"."question_options" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."practice_attempts" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."licences" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."licence_journeys" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."licence_journey_events" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."rto_tests" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."invoices" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."invoice_lines" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."payments" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."payment_allocations" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."credit_notes" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."refunds" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."payroll_periods" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."payroll_entries" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."payroll_entry_lines" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."notifications" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."push_subscriptions" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."reviews" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."outbox_events" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."audit_logs" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "own_tenant" ON "app"."tenants" AS PERMISSIVE FOR SELECT TO "app_runtime" USING ((id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."vehicle_incidents" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."instructor_vehicle_qualifications" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."document_sequences" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."membership_roles" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."lesson_skill_assessments" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."notification_preferences" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."settings" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."class_attendances" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."practice_attempt_answers" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."learner_guardians" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."disruption_impacts" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."tenant_memberships" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "app"."idempotency_keys" AS PERMISSIVE FOR ALL TO public USING ((tenant_id = current_tenant_id())) WITH CHECK ((tenant_id = current_tenant_id()));
*/