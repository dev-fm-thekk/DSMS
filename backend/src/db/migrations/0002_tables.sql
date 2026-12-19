-- GENERATED once by src/db/tools/gen-schema-sql.ts from PLAN.md. Edit by hand from now on.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name          text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  email              citext,
  phone              varchar(16) CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  password_hash      text,
  status             user_status NOT NULL DEFAULT 'invited',
  gender             gender,
  preferred_language preferred_language NOT NULL DEFAULT 'en',
  email_verified_at  timestamptz,
  phone_verified_at  timestamptz,
  last_login_at      timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE tenant_memberships (
  tenant_id    uuid NOT NULL,
  user_id      uuid NOT NULL,
  status       membership_status NOT NULL DEFAULT 'invited',
  invited_by   uuid,
  joined_at    timestamptz,
  last_active_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  PRIMARY KEY (tenant_id, user_id),
  CHECK (status <> 'active' OR joined_at IS NOT NULL)
);

CREATE TABLE membership_roles (
  tenant_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  role       user_role NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid,
  PRIMARY KEY (tenant_id, user_id, role)
);

CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL,
  refresh_token_hash text NOT NULL,
  family_id          uuid NOT NULL,
  user_agent text,
  ip inet,
  expires_at timestamptz NOT NULL,
  rotated_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT auth_sessions_refresh_token_hash_key UNIQUE (refresh_token_hash)
);

CREATE TABLE otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination text NOT NULL,
  purpose     otp_purpose NOT NULL,
  code_hash   text NOT NULL,
  attempts    smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  ip inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE access_tokens (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose     token_purpose NOT NULL,
  token_hash  text NOT NULL,
  subject_id  uuid NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}',
  expires_at  timestamptz NOT NULL,
  max_uses    integer CHECK (max_uses > 0),
  use_count   integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_tokens_token_hash_key UNIQUE (tenant_id, token_hash),
  CONSTRAINT access_tokens_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE files (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider        storage_provider NOT NULL,
  bucket          text NOT NULL,
  object_key      text NOT NULL,
  original_name   text NOT NULL,
  mime_type       text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes      bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  checksum_sha256 char(64) NOT NULL,
  uploaded_by     uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  CONSTRAINT files_provider_bucket_object_key_key UNIQUE (tenant_id, provider, bucket, object_key),
  CONSTRAINT files_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE tenant_profile (
  tenant_id     uuid PRIMARY KEY,
  legal_name    text NOT NULL,
  display_name  text NOT NULL,
  gstin         varchar(15) CHECK (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  state_code    char(2) NOT NULL,
  address       text NOT NULL,
  city          text,
  pincode char(6),
  phone         varchar(16),
  email citext,
  timezone      text NOT NULL DEFAULT 'Asia/Kolkata',
  brand_colour  char(7) CHECK (brand_colour ~ '^#[0-9A-Fa-f]{6}$'),
  logo_file_id  uuid,
  invoice_prefix varchar(8) NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE TABLE settings (
  tenant_id   uuid NOT NULL,
  key         text NOT NULL CHECK (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  value       jsonb NOT NULL,
  description text,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  PRIMARY KEY (tenant_id, key)
);

CREATE TABLE instructors (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                     uuid NOT NULL,
  employee_code               varchar(20) NOT NULL,
  gender                      gender NOT NULL,
  driving_licence_number      varchar(20) NOT NULL,
  driving_licence_expires_on  date NOT NULL,
  instructor_certificate_no   varchar(30),
  employment_type             employment_type NOT NULL DEFAULT 'full_time',
  status                      instructor_status NOT NULL DEFAULT 'active',
  joined_on                   date NOT NULL,
  left_on                     date CHECK (left_on IS NULL OR left_on >= joined_on),
  bio                         text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CONSTRAINT instructors_user_id_key UNIQUE (tenant_id, user_id),
  CONSTRAINT instructors_employee_code_key UNIQUE (tenant_id, employee_code),
  CONSTRAINT instructors_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE instructor_vehicle_qualifications (
  tenant_id uuid NOT NULL,
  instructor_id uuid NOT NULL,
  vehicle_type  vehicle_type NOT NULL,
  PRIMARY KEY (instructor_id, vehicle_type)
);

CREATE TABLE instructor_pay_rates (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id     uuid NOT NULL,
  hourly_rate_paise bigint NOT NULL CHECK (hourly_rate_paise > 0),
  effective_from    date NOT NULL,
  effective_to      date CHECK (effective_to IS NULL OR effective_to >= effective_from),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  EXCLUDE USING gist (instructor_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&),
  CONSTRAINT instructor_pay_rates_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE shift_templates (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code       varchar(20) NOT NULL,
  name       text NOT NULL,
  start_time time NOT NULL,
  end_time   time NOT NULL CHECK (end_time > start_time),
  is_active  boolean NOT NULL DEFAULT true,
  CONSTRAINT shift_templates_code_key UNIQUE (tenant_id, code),
  CONSTRAINT shift_templates_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE instructor_shift_assignments (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id     uuid NOT NULL,
  shift_template_id uuid NOT NULL,
  weekday           smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  effective_from    date NOT NULL,
  effective_to      date CHECK (effective_to IS NULL OR effective_to >= effective_from),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  EXCLUDE USING gist (instructor_id WITH =, weekday WITH =, shift_template_id WITH =,
                      daterange(effective_from, effective_to, '[]') WITH &&),
  CONSTRAINT instructor_shift_assignments_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE instructor_leaves (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id uuid NOT NULL,
  leave_type    leave_type NOT NULL,
  status        leave_status NOT NULL DEFAULT 'pending',
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL CHECK (ends_at > starts_at),
  reason        text,
  requested_by  uuid NOT NULL,
  decided_by    uuid,
  decided_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK ((status IN ('approved','rejected')) = (decided_at IS NOT NULL)),
  CONSTRAINT instructor_leaves_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE vehicles (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name         varchar(30) NOT NULL,
  vehicle_type         vehicle_type NOT NULL,
  registration_number  varchar(12) CHECK (registration_number ~ '^[A-Z0-9]{6,12}$'),
  make text,
  model text,
  manufacture_year     smallint CHECK (manufacture_year BETWEEN 1990 AND 2100),
  colour               text,
  fuel_type            fuel_type NOT NULL,
  transmission         transmission_type,
  is_dual_control      boolean NOT NULL DEFAULT false,
  status               vehicle_status NOT NULL DEFAULT 'active',
  odometer_km          integer NOT NULL DEFAULT 0 CHECK (odometer_km >= 0),
  purchased_on         date,
  purchase_price_paise bigint CHECK (purchase_price_paise >= 0),
  notes                text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CONSTRAINT vehicles_display_name_key UNIQUE (tenant_id, display_name),
  CHECK (vehicle_type = 'simulator' OR registration_number IS NOT NULL),
  CHECK (vehicle_type <> 'car' OR is_dual_control),
  CONSTRAINT vehicles_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE vehicle_documents (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      uuid NOT NULL,
  document_type   vehicle_document_type NOT NULL,
  document_number varchar(50),
  issuer          text,
  issued_on       date,
  expires_on      date,
  cost_paise      bigint CHECK (cost_paise >= 0),
  file_id         uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (expires_on IS NULL OR issued_on IS NULL OR expires_on > issued_on),
  CONSTRAINT vehicle_documents_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE vehicle_incidents (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id        uuid NOT NULL,
  incident_type     incident_type NOT NULL,
  severity          incident_severity NOT NULL DEFAULT 'medium',
  status            incident_status NOT NULL DEFAULT 'reported',
  reported_by       uuid NOT NULL,
  reported_at       timestamptz NOT NULL DEFAULT now(),
  lesson_id         uuid,
  location_text     text,
  latitude          numeric(9,6) CHECK (latitude BETWEEN -90 AND 90),
  longitude         numeric(9,6) CHECK (longitude BETWEEN -180 AND 180),
  description       text NOT NULL,
  expected_back_at  timestamptz,
  acknowledged_by   uuid,
  acknowledged_at timestamptz,
  resolved_at       timestamptz,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (resolved_at IS NULL OR resolved_at >= reported_at),
  CONSTRAINT vehicle_incidents_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE vehicle_service_records (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id            uuid NOT NULL,
  service_type          service_type NOT NULL,
  status                service_status NOT NULL DEFAULT 'scheduled',
  incident_id           uuid,
  scheduled_for         date,
  started_at            timestamptz,
  completed_at          timestamptz,
  odometer_km           integer CHECK (odometer_km >= 0),
  vendor_name           text,
  description           text,
  cost_paise            bigint NOT NULL DEFAULT 0 CHECK (cost_paise >= 0),
  bill_file_id          uuid,
  next_due_on           date,
  next_due_odometer_km  integer CHECK (next_due_odometer_km >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at),
  CHECK (status <> 'completed' OR completed_at IS NOT NULL),
  CONSTRAINT vehicle_service_records_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE fuel_logs (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      uuid NOT NULL,
  filled_at       timestamptz NOT NULL,
  quantity        numeric(8,2) NOT NULL CHECK (quantity > 0),
  unit            fuel_unit NOT NULL DEFAULT 'litre',
  cost_paise      bigint NOT NULL CHECK (cost_paise > 0),
  odometer_km     integer NOT NULL CHECK (odometer_km >= 0),
  payment_method  payment_method,
  filled_by       uuid NOT NULL,
  receipt_file_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT fuel_logs_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE vehicle_usage_logs (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id        uuid NOT NULL,
  driver_user_id    uuid NOT NULL,
  purpose           vehicle_usage_purpose NOT NULL,
  started_at        timestamptz NOT NULL,
  ended_at          timestamptz CHECK (ended_at IS NULL OR ended_at > started_at),
  start_odometer_km integer CHECK (start_odometer_km >= 0),
  end_odometer_km   integer CHECK (end_odometer_km >= start_odometer_km),
  notes             text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  EXCLUDE USING gist (vehicle_id WITH =, tstzrange(started_at, ended_at, '[)') WITH &&),
  CONSTRAINT vehicle_usage_logs_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE traffic_fines (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id               uuid NOT NULL,
  challan_number           varchar(40) NOT NULL,
  offence_type             traffic_offence_type NOT NULL,
  offence_at               timestamptz NOT NULL,
  location_text            text,
  amount_paise             bigint NOT NULL CHECK (amount_paise > 0),
  due_on                   date,
  status                   fine_status NOT NULL DEFAULT 'received',
  liability                fine_liability NOT NULL DEFAULT 'undetermined',
  lesson_id                uuid,
  usage_log_id             uuid,
  attributed_instructor_id uuid,
  attributed_learner_id    uuid,
  attributed_user_id       uuid,
  paid_at                  timestamptz,
  recovery_invoice_line_id uuid,
  evidence_file_id         uuid,
  notes                    text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT traffic_fines_challan_number_key UNIQUE (tenant_id, challan_number),
  CHECK (status <> 'paid' OR paid_at IS NOT NULL),
  CONSTRAINT traffic_fines_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enquiries (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                        varchar(24) NOT NULL,
  full_name                   text NOT NULL,
  phone                       varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  alt_phone                   varchar(16),
  email                       citext,
  source                      enquiry_source NOT NULL,
  status                      enquiry_status NOT NULL DEFAULT 'new',
  interested_course_id        uuid,
  vehicle_type_interest       vehicle_type CHECK (vehicle_type_interest <> 'simulator'),
  has_learner_licence         boolean,
  has_driving_licence         boolean,
  date_of_birth               date,
  preferred_time              time_preference,
  preferred_instructor_gender gender_preference NOT NULL DEFAULT 'any',
  pickup_required             boolean NOT NULL DEFAULT false,
  pickup_address_text         text,
  pickup_latitude             numeric(9,6),
  pickup_longitude numeric(9,6),
  enquirer_name               text,
  enquirer_relationship       guardian_relationship,
  assigned_to                 uuid,
  next_follow_up_at           timestamptz,
  lost_reason                 enquiry_lost_reason,
  lost_notes                  text,
  learner_id                  uuid,
  converted_at                timestamptz,
  notes                       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK ((status = 'lost') = (lost_reason IS NOT NULL)),
  CHECK ((status = 'converted') = (converted_at IS NOT NULL)),
  CONSTRAINT enquiries_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enquiry_activities (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id        uuid NOT NULL,
  activity_type     enquiry_activity_type NOT NULL,
  notes             text,
  from_status       enquiry_status,
  to_status enquiry_status,
  next_follow_up_at timestamptz,
  performed_by      uuid NOT NULL,
  performed_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enquiry_activities_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE learners (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                        varchar(24) NOT NULL,
  user_id                     uuid,
  full_name                   text NOT NULL,
  date_of_birth               date,
  gender                      gender,
  phone                       varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  alt_phone                   varchar(16),
  email                       citext,
  preferred_language          preferred_language NOT NULL DEFAULT 'en',
  preferred_instructor_gender gender_preference NOT NULL DEFAULT 'any',
  preferred_transmission      transmission_type,
  emergency_contact_name      text,
  emergency_contact_phone     varchar(16),
  status                      learner_status NOT NULL DEFAULT 'prospect',
  source_enquiry_id           uuid,
  data_consent_at             timestamptz,
  marketing_consent           boolean NOT NULL DEFAULT false,
  notes                       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CONSTRAINT learners_user_id_key UNIQUE (tenant_id, user_id),
  CONSTRAINT learners_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE learner_addresses (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id        uuid NOT NULL,
  label             address_label NOT NULL DEFAULT 'home',
  line1             text NOT NULL,
  line2 text,
  landmark text,
  locality          text,
  city text NOT NULL DEFAULT 'Pune',
  state text NOT NULL DEFAULT 'Maharashtra',
  pincode           char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  latitude          numeric(9,6),
  longitude numeric(9,6),
  is_default_pickup boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT learner_addresses_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE guardians (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid,
  full_name text NOT NULL,
  phone     varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email     citext,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CONSTRAINT guardians_user_id_key UNIQUE (tenant_id, user_id),
  CONSTRAINT guardians_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE learner_guardians (
  tenant_id uuid NOT NULL,
  learner_id         uuid NOT NULL,
  guardian_id        uuid NOT NULL,
  relationship       guardian_relationship NOT NULL,
  is_primary_contact boolean NOT NULL DEFAULT false,
  is_payer           boolean NOT NULL DEFAULT false,
  can_view_progress  boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, guardian_id)
);

CREATE TABLE learner_documents (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id             uuid NOT NULL,
  document_type          document_type NOT NULL,
  file_id                uuid NOT NULL,
  document_number_masked varchar(20),
  issued_on date,
  expires_on date,
  status                 document_status NOT NULL DEFAULT 'pending_review',
  verified_by            uuid,
  verified_at            timestamptz,
  rejection_reason       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK ((status = 'rejected') = (rejection_reason IS NOT NULL)),
  CHECK (status <> 'verified' OR verified_at IS NOT NULL),
  CONSTRAINT learner_documents_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE courses (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                       varchar(30) NOT NULL,
  name                       text NOT NULL,
  description                text,
  vehicle_type               vehicle_type NOT NULL CHECK (vehicle_type <> 'simulator'),
  licence_class              licence_class,
  pricing_model              course_pricing_model NOT NULL,
  price_paise                bigint NOT NULL CHECK (price_paise >= 0),
  extra_lesson_price_paise   bigint CHECK (extra_lesson_price_paise >= 0),
  lesson_duration_minutes    smallint NOT NULL CHECK (lesson_duration_minutes IN (30,45,60,90)),
  validity_days              smallint CHECK (validity_days > 0),
  min_age_years              smallint NOT NULL DEFAULT 18 CHECK (min_age_years BETWEEN 16 AND 21),
  requires_driving_licence   boolean NOT NULL DEFAULT false,
  is_active                  boolean NOT NULL DEFAULT true,
  sort_order                 smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CONSTRAINT courses_code_key UNIQUE (tenant_id, code),
  CHECK (pricing_model = 'per_session' OR extra_lesson_price_paise IS NOT NULL),
  CONSTRAINT courses_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE course_price_history (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id                uuid NOT NULL,
  price_paise              bigint NOT NULL CHECK (price_paise >= 0),
  extra_lesson_price_paise bigint CHECK (extra_lesson_price_paise >= 0),
  prices_include_gst       boolean NOT NULL,
  effective_from           timestamptz NOT NULL DEFAULT now(),
  change_reason            text,
  changed_by               uuid NOT NULL,
  CONSTRAINT course_price_history_course_id_effective_from_key UNIQUE (tenant_id, course_id, effective_from),
  CONSTRAINT course_price_history_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE course_components (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id        uuid NOT NULL,
  component_type   course_component_type NOT NULL,
  quantity         smallint CHECK (quantity > 0),
  duration_minutes smallint CHECK (duration_minutes > 0),
  CONSTRAINT course_components_course_id_component_type_key UNIQUE (tenant_id, course_id, component_type),
  CONSTRAINT course_components_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enrollments (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                     varchar(24) NOT NULL,
  learner_id               uuid NOT NULL,
  course_id                uuid NOT NULL,
  status                   enrollment_status NOT NULL DEFAULT 'draft',
  source_enquiry_id        uuid,
  trial_lesson_id          uuid,
  primary_instructor_id    uuid,
  primary_vehicle_id       uuid,
  pickup_address_id        uuid,
  list_price_paise         bigint NOT NULL CHECK (list_price_paise >= 0),
  discount_paise           bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  net_price_paise          bigint GENERATED ALWAYS AS (list_price_paise - discount_paise) STORED,
  extra_lesson_price_paise bigint CHECK (extra_lesson_price_paise >= 0),
  discount_reason          text,
  payment_plan             payment_plan NOT NULL DEFAULT 'split_50_50',
  enrolled_at              timestamptz,
  starts_on                date,
  valid_until              date,
  completed_at             timestamptz,
  cancelled_at             timestamptz,
  cancellation_reason text,
  version                  integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (discount_paise <= list_price_paise),
  CHECK (discount_paise = 0 OR discount_reason IS NOT NULL),
  CHECK (status = 'draft' OR enrolled_at IS NOT NULL),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),
  CONSTRAINT enrollments_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enrollment_entitlements (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id    uuid NOT NULL,
  component_type   course_component_type NOT NULL,
  quantity_total   smallint CHECK (quantity_total >= 0),
  duration_minutes smallint,
  CONSTRAINT enrollment_entitlements_enrollment_id_component_type_key UNIQUE (tenant_id, enrollment_id, component_type),
  CONSTRAINT enrollment_entitlements_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enrollment_agreements (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id         uuid NOT NULL,
  template_version      varchar(20) NOT NULL,
  content_sha256        char(64) NOT NULL,
  status                agreement_status NOT NULL DEFAULT 'pending',
  signer_name           text,
  signer_relation       signer_relation,
  guardian_id           uuid,
  signature_file_id     uuid,
  signed_pdf_file_id    uuid,
  signed_at             timestamptz,
  signer_ip             inet,
  signer_user_agent     text,
  otp_verified          boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT enrollment_agreements_enrollment_id_key UNIQUE (tenant_id, enrollment_id),
  CHECK (status <> 'signed' OR (signed_at IS NOT NULL AND signature_file_id IS NOT NULL AND signer_name IS NOT NULL)),
  CHECK (signer_relation IS DISTINCT FROM 'guardian' OR guardian_id IS NOT NULL),
  CONSTRAINT enrollment_agreements_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE enrollment_installments (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL,
  sequence_no   smallint NOT NULL CHECK (sequence_no > 0),
  label         text NOT NULL,
  due_trigger   installment_trigger NOT NULL,
  due_date      date,
  amount_paise  bigint NOT NULL CHECK (amount_paise > 0),
  status        installment_status NOT NULL DEFAULT 'upcoming',
  invoice_id    uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT enrollment_installments_enrollment_id_sequence_no_key UNIQUE (tenant_id, enrollment_id, sequence_no),
  CHECK (due_trigger <> 'fixed_date' OR due_date IS NOT NULL),
  CONSTRAINT enrollment_installments_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE lessons (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_type         lesson_type NOT NULL,
  status              lesson_status NOT NULL DEFAULT 'scheduled',
  learner_id          uuid NOT NULL,
  enrollment_id       uuid,
  enquiry_id          uuid,
  rto_test_id         uuid,
  instructor_id       uuid NOT NULL,
  vehicle_id          uuid NOT NULL,
  starts_at           timestamptz NOT NULL,
  ends_at             timestamptz NOT NULL,
  during              tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  pickup_required     boolean NOT NULL DEFAULT false,
  pickup_address_id   uuid,
  billing_status      lesson_billing_status NOT NULL,
  unit_price_paise    bigint CHECK (unit_price_paise >= 0),
  consumption_waived  boolean NOT NULL DEFAULT false,
  booking_channel     booking_channel NOT NULL,
  booked_by           uuid,
  cancelled_at        timestamptz,
  cancelled_by        uuid,
  cancellation_actor  cancellation_actor,
  cancellation_reason cancellation_reason,
  cancellation_note   text,
  started_at          timestamptz,
  completed_at        timestamptz,
  start_odometer_km   integer CHECK (start_odometer_km >= 0),
  end_odometer_km     integer,
  version             integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '3 hours'),
  CHECK ((lesson_type = 'trial') = (enrollment_id IS NULL)),
  CHECK ((lesson_type = 'test_day') = (rto_test_id IS NOT NULL)),
  CHECK (NOT pickup_required OR pickup_address_id IS NOT NULL),
  CHECK ((status IN ('cancelled','late_cancelled')) = (cancelled_at IS NOT NULL AND cancellation_actor IS NOT NULL)),
  CHECK (status <> 'late_cancelled' OR cancellation_actor IN ('learner','guardian')),
  CHECK (status <> 'completed' OR completed_at IS NOT NULL),
  CHECK (billing_status <> 'billable' OR unit_price_paise IS NOT NULL),
  CHECK (end_odometer_km IS NULL OR end_odometer_km >= start_odometer_km),
  CONSTRAINT lessons_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE resource_reservations (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id       uuid,
  vehicle_id          uuid,
  learner_id          uuid,
  during              tstzrange NOT NULL,
  source              reservation_source NOT NULL,
  lesson_id           uuid,
  class_session_id    uuid,
  instructor_leave_id uuid,
  vehicle_service_id  uuid,
  vehicle_incident_id uuid,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(instructor_id, vehicle_id, learner_id) = 1),
  CHECK (num_nonnulls(lesson_id, class_session_id, instructor_leave_id, vehicle_service_id, vehicle_incident_id) = 1),
  CHECK ((source = 'lesson')           = (lesson_id IS NOT NULL)),
  CHECK ((source = 'class_session')    = (class_session_id IS NOT NULL)),
  CHECK ((source = 'instructor_leave') = (instructor_leave_id IS NOT NULL)),
  CHECK ((source = 'vehicle_service')  = (vehicle_service_id IS NOT NULL)),
  CHECK ((source = 'vehicle_incident') = (vehicle_incident_id IS NOT NULL)),
  CHECK (NOT isempty(during) AND NOT lower_inf(during)),
  CHECK (NOT upper_inf(during) OR source IN ('instructor_leave','vehicle_service','vehicle_incident')),
  CONSTRAINT no_instructor_double_booking EXCLUDE USING gist (instructor_id WITH =, during WITH &&)
    WHERE (is_active AND instructor_id IS NOT NULL),
  CONSTRAINT no_vehicle_double_booking    EXCLUDE USING gist (vehicle_id WITH =, during WITH &&)
    WHERE (is_active AND vehicle_id IS NOT NULL),
  CONSTRAINT no_learner_double_booking    EXCLUDE USING gist (learner_id WITH =, during WITH &&)
    WHERE (is_active AND learner_id IS NOT NULL),
  CONSTRAINT resource_reservations_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE lesson_events (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     uuid NOT NULL,
  event_type    lesson_event_type NOT NULL,
  actor_user_id uuid,
  from_value    jsonb,
  to_value jsonb,
  reason        text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lesson_events_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE class_sessions (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_type    class_type NOT NULL,
  title         text NOT NULL,
  instructor_id uuid NOT NULL,
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL CHECK (ends_at > starts_at),
  capacity      smallint NOT NULL CHECK (capacity BETWEEN 1 AND 60),
  location      text,
  status        class_session_status NOT NULL DEFAULT 'scheduled',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT class_sessions_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE class_attendances (
  tenant_id uuid NOT NULL,
  class_session_id uuid NOT NULL,
  learner_id       uuid NOT NULL,
  enrollment_id    uuid NOT NULL,
  status           attendance_status NOT NULL DEFAULT 'registered',
  marked_by        uuid,
  marked_at        timestamptz,
  PRIMARY KEY (class_session_id, learner_id)
);

CREATE TABLE disruptions (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disruption_type     disruption_type NOT NULL,
  status              disruption_status NOT NULL DEFAULT 'open',
  instructor_leave_id uuid,
  vehicle_incident_id uuid,
  window_range        tstzrange NOT NULL,
  summary             text,
  resolved_at         timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (num_nonnulls(instructor_leave_id, vehicle_incident_id) <= 1),
  CONSTRAINT disruptions_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE disruption_impacts (
  tenant_id uuid NOT NULL,
  disruption_id uuid NOT NULL,
  lesson_id     uuid NOT NULL,
  resolution    impact_resolution NOT NULL DEFAULT 'pending',
  suggestion    jsonb,
  learner_notified_at timestamptz,
  resolved_by   uuid,
  resolved_at   timestamptz,
  PRIMARY KEY (disruption_id, lesson_id)
);

CREATE TABLE skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid,
  code             varchar(40) NOT NULL,
  name             text NOT NULL,
  category         skill_category NOT NULL,
  vehicle_type     vehicle_type NOT NULL,
  is_core_for_test boolean NOT NULL DEFAULT false,
  sort_order       smallint NOT NULL DEFAULT 0,
  description      text,
  is_active        boolean NOT NULL DEFAULT true,
  CONSTRAINT skills_code_key UNIQUE (code)
);

CREATE TABLE lesson_reports (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id                 uuid NOT NULL,
  instructor_id             uuid NOT NULL,
  client_generated_id       uuid NOT NULL,
  summary                   text,
  overall_rating            smallint NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  learner_confidence        smallint CHECK (learner_confidence BETWEEN 1 AND 5),
  focus_next_lesson         text,
  recommends_test_readiness boolean NOT NULL DEFAULT false,
  visible_to_learner        boolean NOT NULL DEFAULT true,
  submitted_at              timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT lesson_reports_lesson_id_key UNIQUE (tenant_id, lesson_id),
  CONSTRAINT lesson_reports_client_generated_id_key UNIQUE (tenant_id, client_generated_id),
  CONSTRAINT lesson_reports_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE lesson_skill_assessments (
  tenant_id uuid NOT NULL,
  lesson_report_id uuid NOT NULL,
  skill_id         uuid NOT NULL,
  level            skill_level NOT NULL,
  notes            text,
  PRIMARY KEY (lesson_report_id, skill_id)
);

CREATE TABLE questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid,
  category      question_category NOT NULL,
  language      preferred_language NOT NULL DEFAULT 'en',
  question_text text NOT NULL,
  image_file_id uuid,
  explanation   text,
  difficulty    smallint NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  is_active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE TABLE question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid,
  question_id uuid NOT NULL,
  option_text text NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  sort_order  smallint NOT NULL DEFAULT 0
);

CREATE TABLE practice_attempts (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id     uuid NOT NULL,
  mode           practice_mode NOT NULL,
  category       question_category,
  question_count smallint NOT NULL CHECK (question_count > 0),
  pass_mark      smallint CHECK (pass_mark BETWEEN 1 AND question_count),
  status         practice_attempt_status NOT NULL DEFAULT 'in_progress',
  started_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  submitted_at   timestamptz,
  score          smallint CHECK (score BETWEEN 0 AND question_count),
  passed         boolean,
  CHECK (mode <> 'category_practice' OR category IS NOT NULL),
  CHECK ((status = 'submitted') = (submitted_at IS NOT NULL AND score IS NOT NULL)),
  CONSTRAINT practice_attempts_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE practice_attempt_answers (
  tenant_id uuid NOT NULL,
  attempt_id         uuid NOT NULL,
  question_id        uuid NOT NULL,
  position           smallint NOT NULL,
  selected_option_id uuid,
  is_correct         boolean,
  answered_at        timestamptz,
  CONSTRAINT practice_attempt_answers_attempt_id_position_key UNIQUE (tenant_id, attempt_id, position),
  PRIMARY KEY (attempt_id, question_id)
);

CREATE TABLE licences (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id      uuid NOT NULL,
  kind            licence_kind NOT NULL,
  classes         licence_class[] NOT NULL CHECK (cardinality(classes) > 0),
  licence_number  varchar(30) NOT NULL,
  issued_on       date NOT NULL,
  expires_on      date NOT NULL CHECK (expires_on > issued_on),
  issuing_rto     text,
  status          licence_status NOT NULL DEFAULT 'active',
  source          licence_source NOT NULL,
  file_id         uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT licences_kind_licence_number_key UNIQUE (tenant_id, kind, licence_number),
  CONSTRAINT licences_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE licence_journeys (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id            uuid NOT NULL,
  enrollment_id         uuid,
  licence_class         licence_class NOT NULL,
  stage                 licence_stage NOT NULL DEFAULT 'documents_pending',
  ll_application_number varchar(40),
  dl_application_number varchar(40),
  learner_licence_id    uuid,
  driving_licence_id    uuid,
  assigned_staff_id     uuid,
  stage_changed_at      timestamptz NOT NULL DEFAULT now(),
  notes                 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (stage NOT IN ('ll_issued','dl_test_booked','dl_test_failed','dl_test_passed','dl_issued') OR learner_licence_id IS NOT NULL),
  CHECK (stage <> 'dl_issued' OR driving_licence_id IS NOT NULL),
  CONSTRAINT licence_journeys_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE licence_journey_events (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL,
  from_stage licence_stage,
  to_stage licence_stage NOT NULL,
  note       text,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT licence_journey_events_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE rto_tests (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id         uuid NOT NULL,
  test_type          rto_test_type NOT NULL,
  attempt_number     smallint NOT NULL CHECK (attempt_number >= 1),
  scheduled_at       timestamptz NOT NULL,
  rto_office         text NOT NULL DEFAULT 'RTO Pune',
  slot_reference     varchar(40),
  vehicle_id         uuid,
  result             rto_test_result NOT NULL DEFAULT 'scheduled',
  result_recorded_at timestamptz,
  remarks            text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT rto_tests_journey_id_test_type_attempt_number_key UNIQUE (tenant_id, journey_id, test_type, attempt_number),
  CHECK ((result IN ('passed','failed','absent')) = (result_recorded_at IS NOT NULL)),
  CHECK (test_type <> 'dl_driving_test' OR vehicle_id IS NOT NULL),
  CONSTRAINT rto_tests_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE document_sequences (
  tenant_id uuid NOT NULL,
  series         varchar(10) NOT NULL,
  financial_year char(7) NOT NULL,
  last_value     integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, series, financial_year)
);

CREATE TABLE invoices (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number           varchar(30),
  financial_year           char(7),
  learner_id               uuid NOT NULL,
  enrollment_id            uuid,
  status                   invoice_status NOT NULL DEFAULT 'draft',
  bill_to_name             text NOT NULL,
  bill_to_phone            varchar(16),
  bill_to_address          text,
  bill_to_gstin            varchar(15),
  place_of_supply_state    char(2) NOT NULL,
  issue_date               date,
  due_date                 date,
  taxable_value_paise      bigint NOT NULL DEFAULT 0 CHECK (taxable_value_paise >= 0),
  cgst_paise               bigint NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  sgst_paise               bigint NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  igst_paise               bigint NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  non_taxable_paise        bigint NOT NULL DEFAULT 0 CHECK (non_taxable_paise >= 0),
  round_off_paise          bigint NOT NULL DEFAULT 0 CHECK (round_off_paise BETWEEN -99 AND 99),
  total_paise              bigint NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  amount_paid_paise        bigint NOT NULL DEFAULT 0 CHECK (amount_paid_paise >= 0),
  balance_paise            bigint GENERATED ALWAYS AS (total_paise - amount_paid_paise) STORED,
  pdf_file_id              uuid,
  notes                    text,
  issued_at                timestamptz,
  issued_by uuid,
  voided_at                timestamptz,
  void_reason text,
  version                  integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CHECK (total_paise = taxable_value_paise + cgst_paise + sgst_paise + igst_paise + non_taxable_paise + round_off_paise),
  CHECK (amount_paid_paise <= total_paise),
  CHECK (status = 'draft' OR (invoice_number IS NOT NULL AND issue_date IS NOT NULL AND issued_at IS NOT NULL)),
  CHECK ((status = 'void') = (voided_at IS NOT NULL)),
  CHECK (igst_paise = 0 OR (cgst_paise = 0 AND sgst_paise = 0)),
  CONSTRAINT invoices_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE invoice_lines (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id          uuid NOT NULL,
  line_type           invoice_line_type NOT NULL,
  description         text NOT NULL,
  sac_code            varchar(8),
  quantity            numeric(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_paise    bigint NOT NULL CHECK (unit_price_paise >= 0),
  discount_paise      bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  tax_treatment       tax_treatment NOT NULL,
  gst_rate_bps        integer NOT NULL DEFAULT 0 CHECK (gst_rate_bps IN (0,500,1200,1800,2800)),
  taxable_value_paise bigint NOT NULL CHECK (taxable_value_paise >= 0),
  cgst_paise          bigint NOT NULL DEFAULT 0,
  sgst_paise bigint NOT NULL DEFAULT 0,
  igst_paise bigint NOT NULL DEFAULT 0,
  line_total_paise    bigint NOT NULL CHECK (line_total_paise >= 0),
  enrollment_id       uuid,
  lesson_id           uuid,
  licence_journey_id  uuid,
  traffic_fine_id     uuid,
  sort_order          smallint NOT NULL DEFAULT 0,
  CHECK (tax_treatment = 'taxable' OR (gst_rate_bps = 0 AND cgst_paise = 0 AND sgst_paise = 0 AND igst_paise = 0)),
  CHECK (line_type <> 'government_fee' OR tax_treatment = 'pure_agent'),
  CHECK (line_total_paise = taxable_value_paise + cgst_paise + sgst_paise + igst_paise),
  CONSTRAINT invoice_lines_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE payments (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number    varchar(30) NOT NULL,
  learner_id        uuid NOT NULL,
  payer_name        text NOT NULL,
  payer_guardian_id uuid,
  method            payment_method NOT NULL,
  status            payment_status NOT NULL DEFAULT 'completed',
  amount_paise      bigint NOT NULL CHECK (amount_paise > 0),
  refunded_paise    bigint NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0),
  received_at       timestamptz NOT NULL DEFAULT now(),
  reference         varchar(80),
  gateway_payment_id varchar(80),
  received_by       uuid,
  idempotency_key   varchar(80),
  notes             text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT payments_gateway_payment_id_key UNIQUE (tenant_id, gateway_payment_id),
  CONSTRAINT payments_idempotency_key_key UNIQUE (tenant_id, idempotency_key),
  CHECK (refunded_paise <= amount_paise),
  CHECK (method <> 'upi' OR status <> 'completed' OR reference IS NOT NULL),
  CONSTRAINT payments_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE payment_allocations (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id   uuid NOT NULL,
  invoice_id   uuid NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  CONSTRAINT payment_allocations_payment_id_invoice_id_key UNIQUE (tenant_id, payment_id, invoice_id),
  CONSTRAINT payment_allocations_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE credit_notes (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number  varchar(30) NOT NULL,
  invoice_id          uuid NOT NULL,
  reason              text NOT NULL,
  taxable_value_paise bigint NOT NULL CHECK (taxable_value_paise >= 0),
  cgst_paise bigint NOT NULL DEFAULT 0,
  sgst_paise bigint NOT NULL DEFAULT 0,
  igst_paise bigint NOT NULL DEFAULT 0,
  non_taxable_paise   bigint NOT NULL DEFAULT 0,
  total_paise         bigint NOT NULL CHECK (total_paise > 0),
  issued_at           timestamptz NOT NULL DEFAULT now(),
  issued_by           uuid,
  pdf_file_id         uuid,
  CONSTRAINT credit_notes_credit_note_number_key UNIQUE (tenant_id, credit_note_number),
  CONSTRAINT credit_notes_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE refunds (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id     uuid NOT NULL,
  credit_note_id uuid,
  amount_paise   bigint NOT NULL CHECK (amount_paise > 0),
  method         payment_method NOT NULL,
  reference      varchar(80),
  reason         text NOT NULL,
  refunded_at    timestamptz NOT NULL DEFAULT now(),
  processed_by   uuid,
  CONSTRAINT refunds_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE payroll_periods (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start date NOT NULL,
  period_end   date NOT NULL CHECK (period_end >= period_start),
  status       payroll_period_status NOT NULL DEFAULT 'draft',
  finalized_at timestamptz,
  finalized_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  EXCLUDE USING gist (tenant_id WITH =, daterange(period_start, period_end, '[]') WITH &&),
  CONSTRAINT payroll_periods_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE payroll_entries (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id          uuid NOT NULL,
  instructor_id      uuid NOT NULL,
  minutes_taught     integer NOT NULL DEFAULT 0 CHECK (minutes_taught >= 0),
  gross_paise        bigint NOT NULL DEFAULT 0,
  adjustments_paise  bigint NOT NULL DEFAULT 0,
  net_paise          bigint GENERATED ALWAYS AS (gross_paise + adjustments_paise) STORED,
  paid_at            timestamptz,
  payment_reference varchar(80),
  payslip_file_id    uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  CONSTRAINT payroll_entries_period_id_instructor_id_key UNIQUE (tenant_id, period_id, instructor_id),
  CONSTRAINT payroll_entries_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE payroll_entry_lines (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id            uuid NOT NULL,
  line_type           payroll_line_type NOT NULL,
  lesson_id           uuid,
  class_session_id    uuid,
  minutes             integer CHECK (minutes >= 0),
  rate_per_hour_paise bigint CHECK (rate_per_hour_paise >= 0),
  amount_paise        bigint NOT NULL,
  description         text NOT NULL,
  CHECK (line_type <> 'lesson' OR lesson_id IS NOT NULL),
  CHECK (line_type <> 'class_session' OR class_session_id IS NOT NULL),
  CONSTRAINT payroll_entry_lines_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE notifications (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid,
  recipient_phone     varchar(16),
  channel             notification_channel NOT NULL,
  type                notification_type NOT NULL,
  title               text NOT NULL,
  body                text NOT NULL,
  data                jsonb NOT NULL DEFAULT '{}',
  status              notification_status NOT NULL DEFAULT 'queued',
  dedupe_key          varchar(120),
  scheduled_for       timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  read_at timestamptz,
  provider_message_id varchar(120),
  failure_reason      text,
  attempts            smallint NOT NULL DEFAULT 0,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notifications_dedupe_key_key UNIQUE (tenant_id, dedupe_key),
  CHECK (user_id IS NOT NULL OR recipient_phone IS NOT NULL),
  CONSTRAINT notifications_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE push_subscriptions (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL,
  endpoint     text NOT NULL,
  p256dh       text NOT NULL,
  auth         text NOT NULL,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  CONSTRAINT push_subscriptions_endpoint_key UNIQUE (tenant_id, endpoint),
  CONSTRAINT push_subscriptions_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE notification_preferences (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  type    notification_type NOT NULL,
  channel notification_channel NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (user_id, type, channel)
);

CREATE TABLE reviews (
  tenant_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id    uuid NOT NULL,
  enrollment_id uuid NOT NULL,
  rating        smallint CHECK (rating BETWEEN 1 AND 5),
  comment       text,
  is_public     boolean NOT NULL DEFAULT false,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  submitted_at  timestamptz,
  CONSTRAINT reviews_enrollment_id_key UNIQUE (tenant_id, enrollment_id),
  CHECK ((submitted_at IS NULL) = (rating IS NULL)),
  CONSTRAINT reviews_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE outbox_events (
  id           bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  event_type   varchar(80) NOT NULL,
  aggregate_id uuid NOT NULL,
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  attempts     smallint NOT NULL DEFAULT 0,
  last_error   text,
  CONSTRAINT outbox_events_tenant_id_id_key UNIQUE (tenant_id, id)
);

CREATE TABLE idempotency_keys (
  tenant_id uuid NOT NULL,
  key             varchar(80) NOT NULL,
  user_id         uuid NOT NULL,
  method          varchar(8) NOT NULL,
  path            text NOT NULL,
  request_sha256  char(64) NOT NULL,
  response_status smallint,
  response_body   jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE audit_logs (
  id            bigserial PRIMARY KEY,
  tenant_id     uuid,
  actor_user_id uuid,
  action        audit_action NOT NULL,
  entity_type   varchar(60) NOT NULL,
  entity_id     uuid,
  changes       jsonb,
  request_id    varchar(40),
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                 varchar(30) NOT NULL,
  name                 text NOT NULL,
  monthly_price_paise  bigint CHECK (monthly_price_paise >= 0),
  max_vehicles         integer CHECK (max_vehicles > 0),
  max_instructors      integer CHECK (max_instructors > 0),
  max_active_learners  integer CHECK (max_active_learners > 0),
  features             jsonb NOT NULL DEFAULT '{}',
  is_public            boolean NOT NULL DEFAULT true,
  sort_order           smallint NOT NULL DEFAULT 0,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plans_code_key UNIQUE (code)
);

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               varchar(30) NOT NULL UNIQUE
                       CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'
                              AND slug NOT IN ('api','t','platform','admin','auth','login','signup','app','www',
                                               'static','assets','docs','health','public')),
  name               text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  status             tenant_status NOT NULL DEFAULT 'trialing',
  plan_id            uuid NOT NULL,
  plan_overrides     jsonb NOT NULL DEFAULT '{}',
  trial_ends_at      timestamptz,
  suspended_at       timestamptz,
  suspended_reason text,
  cancelled_at       timestamptz,
  country            char(2) NOT NULL DEFAULT 'IN',
  created_by_user_id uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'suspended' OR suspended_at IS NOT NULL),
  CHECK (status <> 'cancelled' OR cancelled_at IS NOT NULL),
  CHECK (status <> 'trialing'  OR trial_ends_at IS NOT NULL)
);

CREATE TABLE platform_admins (
  user_id    uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

CREATE UNIQUE INDEX users_email_uq ON users (email) WHERE deleted_at IS NULL AND email IS NOT NULL;
CREATE UNIQUE INDEX users_phone_uq ON users (phone) WHERE deleted_at IS NULL AND phone IS NOT NULL;
CREATE INDEX tenant_memberships_user_idx ON tenant_memberships (user_id) WHERE status = 'active';
CREATE INDEX auth_sessions_user_active_idx ON auth_sessions (user_id) WHERE revoked_at IS NULL;
CREATE INDEX otp_challenges_lookup_idx ON otp_challenges (destination, purpose, created_at DESC) ;
CREATE INDEX instructor_leaves_instructor_time_idx ON instructor_leaves (instructor_id, starts_at) ;
CREATE UNIQUE INDEX vehicles_registration_uq ON vehicles (tenant_id, registration_number) WHERE deleted_at IS NULL AND registration_number IS NOT NULL;
CREATE INDEX vehicle_documents_expiry_idx ON vehicle_documents (expires_on) ;
CREATE INDEX vehicle_documents_vehicle_type_idx ON vehicle_documents (vehicle_id, document_type, expires_on DESC) ;
CREATE INDEX vehicle_incidents_vehicle_idx ON vehicle_incidents (vehicle_id, reported_at DESC) ;
CREATE INDEX vehicle_service_due_idx ON vehicle_service_records (next_due_on) WHERE status = 'completed';
CREATE INDEX fuel_logs_vehicle_time_idx ON fuel_logs (vehicle_id, filled_at DESC) ;
CREATE INDEX traffic_fines_vehicle_time_idx ON traffic_fines (vehicle_id, offence_at) ;
CREATE INDEX enquiries_status_followup_idx ON enquiries (status, next_follow_up_at) ;
CREATE INDEX enquiries_phone_trgm ON enquiries USING gin (phone gin_trgm_ops) ;
CREATE INDEX enquiries_name_trgm ON enquiries USING gin (full_name gin_trgm_ops) ;
CREATE INDEX enquiry_activities_enquiry_idx ON enquiry_activities (enquiry_id, performed_at DESC) ;
CREATE INDEX learners_name_trgm ON learners USING gin (full_name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX learners_phone_trgm ON learners USING gin (phone gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX learners_status_idx ON learners (status) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX learner_addresses_one_default_uq ON learner_addresses (tenant_id, learner_id) WHERE is_default_pickup;
CREATE UNIQUE INDEX guardians_phone_uq ON guardians (tenant_id, phone) WHERE deleted_at IS NULL;
CREATE INDEX learner_documents_learner_idx ON learner_documents (learner_id, document_type) ;
CREATE UNIQUE INDEX enrollments_one_open_per_course_uq ON enrollments (tenant_id, learner_id, course_id) WHERE status IN ('draft','active','on_hold');
CREATE INDEX enrollments_learner_idx ON enrollments (learner_id) ;
CREATE INDEX lessons_learner_time_idx ON lessons (learner_id, starts_at) ;
CREATE INDEX lessons_instructor_time_idx ON lessons (instructor_id, starts_at) ;
CREATE INDEX lessons_vehicle_time_idx ON lessons (vehicle_id, starts_at) ;
CREATE INDEX lessons_enrollment_idx ON lessons (enrollment_id) WHERE enrollment_id IS NOT NULL;
CREATE INDEX lessons_vehicle_during_gist ON lessons USING gist (vehicle_id, during) ;
CREATE INDEX lessons_upcoming_idx ON lessons (starts_at) WHERE status = 'scheduled';
CREATE INDEX resource_reservations_lesson_idx ON resource_reservations (lesson_id) WHERE lesson_id IS NOT NULL;
CREATE INDEX resource_reservations_during_gist ON resource_reservations USING gist (during) WHERE is_active;
CREATE INDEX lesson_events_lesson_idx ON lesson_events (lesson_id, created_at) ;
CREATE UNIQUE INDEX question_options_one_correct_uq ON question_options (question_id) WHERE is_correct;
CREATE INDEX practice_attempts_learner_idx ON practice_attempts (learner_id, started_at DESC) ;
CREATE INDEX licences_expiry_active_idx ON licences (expires_on) WHERE status = 'active';
CREATE UNIQUE INDEX licence_journeys_open_uq ON licence_journeys (tenant_id, learner_id, licence_class) WHERE stage NOT IN ('dl_issued','withdrawn');
CREATE INDEX licence_journeys_stage_idx ON licence_journeys (stage) ;
CREATE INDEX rto_tests_scheduled_idx ON rto_tests (scheduled_at) WHERE result = 'scheduled';
CREATE INDEX invoices_learner_idx ON invoices (learner_id, issue_date DESC) ;
CREATE INDEX invoices_outstanding_idx ON invoices (due_date) WHERE status IN ('issued','partially_paid');
CREATE UNIQUE INDEX invoice_lines_lesson_uq ON invoice_lines (tenant_id, lesson_id) WHERE lesson_id IS NOT NULL;
CREATE INDEX payments_received_idx ON payments (received_at) ;
CREATE INDEX payments_learner_idx ON payments (learner_id, received_at DESC) ;
CREATE UNIQUE INDEX payroll_lines_lesson_uq ON payroll_entry_lines (tenant_id, lesson_id) WHERE lesson_id IS NOT NULL;
CREATE UNIQUE INDEX payroll_lines_class_uq ON payroll_entry_lines (tenant_id, class_session_id) WHERE class_session_id IS NOT NULL;
CREATE INDEX notifications_inbox_idx ON notifications (user_id, created_at DESC) WHERE channel = 'in_app';
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE channel = 'in_app' AND read_at IS NULL;
CREATE INDEX outbox_unprocessed_idx ON outbox_events (id) WHERE processed_at IS NULL;
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC) ;
CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_user_id, created_at DESC) ;
