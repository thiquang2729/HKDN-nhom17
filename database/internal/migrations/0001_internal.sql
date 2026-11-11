-- HKDN INTERNAL BASELINE v2, PostgreSQL 16+; target schema, NOT an upgrade migration.
-- Apply ONLY to a new empty database. Never run through legacy migrate:deploy.
-- No tenant, SaaS membership, IoT, QR/webhook, asset/handover or gate-control tables.
-- Owner/migrator must differ from the API runtime role; runtime must be NOSUPERUSER NOBYPASSRLS.
BEGIN;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE')
 THEN RAISE EXCEPTION 'Internal baseline requires an empty database; use reviewed data migration'; END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE TYPE app_role AS ENUM ('admin', 'manager', 'resident');
CREATE TYPE account_status AS ENUM ('invited', 'active', 'suspended', 'disabled');
CREATE TYPE room_status AS ENUM ('available', 'maintenance', 'inactive');
CREATE TYPE reservation_status AS ENUM ('draft', 'confirmed', 'expired', 'cancelled', 'converted');
CREATE TYPE contract_status AS ENUM ('draft', 'pending_deposit', 'active', 'expiring', 'expired', 'settling', 'terminated', 'cancelled');
CREATE TYPE utility_type AS ENUM ('electricity', 'water');
CREATE TYPE reading_purpose AS ENUM ('period_close', 'move_out');
CREATE TYPE invoice_status AS ENUM ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void');
CREATE TYPE payment_channel AS ENUM ('cash', 'bank_manual');
CREATE TYPE ticket_status AS ENUM ('new', 'assigned', 'in_progress', 'awaiting_acceptance', 'reopened', 'completed', 'cancelled');
CREATE TYPE notice_status AS ENUM ('draft', 'published', 'withdrawn');
CREATE TYPE file_purpose AS ENUM ('identity_document', 'profile_photo', 'meter_photo', 'contract_pdf', 'invoice_pdf', 'payment_evidence', 'ticket_image', 'ticket_video', 'notice_attachment', 'residency_export', 'financial_report');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role NOT NULL DEFAULT 'resident',
  status account_status NOT NULL DEFAULT 'invited',
  email text UNIQUE,
  phone text UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL),
  CHECK (email IS NULL OR email=lower(btrim(email)))
);

CREATE TABLE refresh_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at>created_at)
);
CREATE INDEX refresh_sessions_user_id_idx ON refresh_sessions(user_id);

CREATE TABLE contact_verification_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  contact text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email','sms')),
  purpose text NOT NULL DEFAULT 'initial_verification' CHECK (purpose IN ('initial_verification','contact_change')),
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts>=0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts>0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_verification_challenges_user_id_idx ON contact_verification_challenges(user_id);

CREATE TABLE property_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id=1),
  name text NOT NULL,
  address text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  billing_close_day smallint NOT NULL DEFAULT 1 CHECK (billing_close_day BETWEEN 1 AND 28),
  due_days smallint NOT NULL DEFAULT 5 CHECK (due_days>=0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order integer NOT NULL UNIQUE
);

CREATE TABLE rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id uuid NOT NULL REFERENCES floors(id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE,
  display_name text NOT NULL,
  room_type text,
  area_sqm numeric(8,2) CHECK (area_sqm>0),
  capacity smallint NOT NULL DEFAULT 1 CHECK (capacity>0),
  listed_rent_vnd bigint NOT NULL DEFAULT 0 CHECK (listed_rent_vnd>=0),
  operational_status room_status NOT NULL DEFAULT 'available',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rooms_floor_id_idx ON rooms(floor_id);

CREATE TABLE files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose file_purpose NOT NULL,
  bucket text NOT NULL,
  object_key text NOT NULL UNIQUE,
  content_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size>0),
  sha256 bytea NOT NULL CHECK (octet_length(sha256)=32),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','available','quarantined','deleted')),
  uploaded_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX files_uploaded_by_user_id_idx ON files(uploaded_by_user_id);

CREATE TABLE residents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT UNIQUE,
  full_name text NOT NULL,
  birth_date date,
  gender text,
  contact_address text,
  national_id_ciphertext bytea,
  national_id_lookup_hash bytea UNIQUE,
  encryption_key_version integer,
  profile_photo_file_id uuid REFERENCES files(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(national_id_ciphertext,national_id_lookup_hash,encryption_key_version) IN (0,3)),
  CHECK (national_id_lookup_hash IS NULL OR octet_length(national_id_lookup_hash)=32)
);
CREATE INDEX residents_profile_photo_file_id_idx ON residents(profile_photo_file_id);

CREATE TABLE resident_document_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  side text NOT NULL CHECK (side IN ('front','back','other')),
  UNIQUE (resident_id,file_id)
);
CREATE INDEX resident_document_files_resident_id_idx ON resident_document_files(resident_id);
CREATE INDEX resident_document_files_file_id_idx ON resident_document_files(file_id);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE RESTRICT,
  plate_number text NOT NULL UNIQUE,
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('motorcycle','car','bicycle','other')),
  active boolean NOT NULL DEFAULT true
);
CREATE INDEX vehicles_resident_id_idx ON vehicles(resident_id);

CREATE TABLE reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE RESTRICT,
  status reservation_status NOT NULL DEFAULT 'draft',
  booking_deposit_vnd bigint NOT NULL CHECK (booking_deposit_vnd>=0),
  deposit_received_vnd bigint NOT NULL DEFAULT 0 CHECK (deposit_received_vnd>=0),
  expected_move_in_on date NOT NULL,
  hold_until timestamptz NOT NULL,
  evidence_file_id uuid REFERENCES files(id) ON DELETE RESTRICT,
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reservations_room_id_idx ON reservations(room_id);
CREATE INDEX reservations_resident_id_idx ON reservations(resident_id);
CREATE INDEX reservations_evidence_file_id_idx ON reservations(evidence_file_id);
CREATE INDEX reservations_created_by_user_id_idx ON reservations(created_by_user_id);

CREATE TABLE contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  reservation_id uuid UNIQUE REFERENCES reservations(id) ON DELETE RESTRICT,
  contract_number text NOT NULL UNIQUE,
  status contract_status NOT NULL DEFAULT 'draft',
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  billing_cycle_months smallint NOT NULL DEFAULT 1 CHECK (billing_cycle_months IN (1,3,6,12)),
  billing_close_day smallint NOT NULL DEFAULT 1 CHECK (billing_close_day BETWEEN 1 AND 28),
  rent_vnd bigint NOT NULL CHECK (rent_vnd>=0),
  security_deposit_required_vnd bigint NOT NULL DEFAULT 0 CHECK (security_deposit_required_vnd>=0),
  terms_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version>0),
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_transaction_id bigint NOT NULL DEFAULT txid_current(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on>=starts_on)
);
CREATE INDEX contracts_room_id_idx ON contracts(room_id);
CREATE INDEX contracts_created_by_user_id_idx ON contracts(created_by_user_id);

CREATE TABLE contract_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE RESTRICT,
  participant_role text NOT NULL DEFAULT 'co_resident' CHECK (participant_role IN ('representative','co_resident')),
  is_primary_payer boolean NOT NULL DEFAULT false,
  identity_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (contract_id,resident_id)
);
CREATE INDEX contract_participants_contract_id_idx ON contract_participants(contract_id);
CREATE INDEX contract_participants_resident_id_idx ON contract_participants(resident_id);

CREATE TABLE contract_document_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  document_type text NOT NULL DEFAULT 'contract'
);
CREATE INDEX contract_document_files_contract_id_idx ON contract_document_files(contract_id);
CREATE INDEX contract_document_files_file_id_idx ON contract_document_files(file_id);

CREATE TABLE deposit_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('received','applied','refunded','forfeited')),
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  evidence_file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  recorded_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX deposit_movements_contract_id_idx ON deposit_movements(contract_id);
CREATE INDEX deposit_movements_evidence_file_id_idx ON deposit_movements(evidence_file_id);
CREATE INDEX deposit_movements_recorded_by_user_id_idx ON deposit_movements(recorded_by_user_id);

CREATE TABLE settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed')),
  move_out_on date NOT NULL,
  calculation_snapshot jsonb,
  confirmed_by_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  confirmed_at timestamptz,
  version integer NOT NULL DEFAULT 1
);
CREATE INDEX settlements_confirmed_by_user_id_idx ON settlements(confirmed_by_user_id);

CREATE TABLE billing_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  due_on date NOT NULL,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','ready','invoiced','closed')),
  UNIQUE (starts_on,ends_on),
  CHECK (ends_on>=starts_on)
);

CREATE TABLE manual_meter_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  utility utility_type NOT NULL,
  purpose reading_purpose NOT NULL DEFAULT 'period_close',
  billing_period_id uuid REFERENCES billing_periods(id) ON DELETE RESTRICT,
  contract_id uuid REFERENCES contracts(id) ON DELETE RESTRICT,
  previous_reading_id uuid REFERENCES manual_meter_readings(id) ON DELETE RESTRICT,
  previous_value numeric(14,3) NOT NULL CHECK (previous_value>=0),
  current_value numeric(14,3) NOT NULL CHECK (current_value>=previous_value),
  read_at timestamptz NOT NULL,
  evidence_file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  captured_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((purpose='period_close' AND billing_period_id IS NOT NULL) OR (purpose='move_out' AND contract_id IS NOT NULL))
);
CREATE INDEX manual_meter_readings_room_id_idx ON manual_meter_readings(room_id);
CREATE INDEX manual_meter_readings_billing_period_id_idx ON manual_meter_readings(billing_period_id);
CREATE INDEX manual_meter_readings_contract_id_idx ON manual_meter_readings(contract_id);
CREATE INDEX manual_meter_readings_previous_reading_id_idx ON manual_meter_readings(previous_reading_id);
CREATE INDEX manual_meter_readings_evidence_file_id_idx ON manual_meter_readings(evidence_file_id);
CREATE INDEX manual_meter_readings_captured_by_user_id_idx ON manual_meter_readings(captured_by_user_id);

CREATE TABLE tariff_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  utility utility_type NOT NULL,
  name text NOT NULL,
  pricing_method text NOT NULL CHECK (pricing_method IN ('fixed','tiered')),
  valid_from date NOT NULL,
  valid_to date,
  version integer NOT NULL DEFAULT 1,
  CHECK (valid_to IS NULL OR valid_to>=valid_from)
);

CREATE TABLE tariff_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tariff_plan_id uuid NOT NULL REFERENCES tariff_plans(id) ON DELETE RESTRICT,
  position integer NOT NULL CHECK (position>0),
  from_quantity numeric(14,3) NOT NULL CHECK (from_quantity>=0),
  to_quantity numeric(14,3),
  unit_price_vnd bigint NOT NULL CHECK (unit_price_vnd>=0),
  UNIQUE (tariff_plan_id,position),
  CHECK (to_quantity IS NULL OR to_quantity>from_quantity)
);
CREATE INDEX tariff_tiers_tariff_plan_id_idx ON tariff_tiers(tariff_plan_id);

CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  billing_basis text NOT NULL CHECK (billing_basis IN ('per_room','per_resident','per_vehicle')),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE service_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  valid_from date NOT NULL,
  valid_to date,
  amount_vnd bigint NOT NULL CHECK (amount_vnd>=0),
  CHECK (valid_to IS NULL OR valid_to>=valid_from)
);
CREATE INDEX service_rates_service_id_idx ON service_rates(service_id);

CREATE TABLE contract_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  starts_on date NOT NULL,
  ends_on date,
  UNIQUE (contract_id,service_id,starts_on),
  CHECK (ends_on IS NULL OR ends_on>=starts_on)
);
CREATE INDEX contract_services_contract_id_idx ON contract_services(contract_id);
CREATE INDEX contract_services_service_id_idx ON contract_services(service_id);

CREATE TABLE invoice_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_period_id uuid NOT NULL REFERENCES billing_periods(id) ON DELETE RESTRICT,
  requested_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','completed','completed_with_exceptions','failed')),
  pending_room_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoice_batches_billing_period_id_idx ON invoice_batches(billing_period_id);
CREATE INDEX invoice_batches_requested_by_user_id_idx ON invoice_batches(requested_by_user_id);

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  billing_period_id uuid NOT NULL REFERENCES billing_periods(id) ON DELETE RESTRICT,
  batch_id uuid REFERENCES invoice_batches(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL UNIQUE,
  status invoice_status NOT NULL DEFAULT 'draft',
  current_total_vnd bigint NOT NULL DEFAULT 0 CHECK (current_total_vnd>=0),
  prior_debt_display_vnd bigint NOT NULL DEFAULT 0 CHECK (prior_debt_display_vnd>=0),
  issued_at timestamptz,
  due_on date NOT NULL,
  pdf_file_id uuid REFERENCES files(id) ON DELETE RESTRICT,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_contract_id_idx ON invoices(contract_id);
CREATE INDEX invoices_billing_period_id_idx ON invoices(billing_period_id);
CREATE INDEX invoices_batch_id_idx ON invoices(batch_id);
CREATE INDEX invoices_pdf_file_id_idx ON invoices(pdf_file_id);

CREATE TABLE invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('rent','electricity','water','service','surcharge','settlement')),
  description text NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity>=0),
  unit_price_vnd bigint NOT NULL CHECK (unit_price_vnd>=0),
  amount_vnd bigint NOT NULL CHECK (amount_vnd>=0),
  manual_reading_id uuid REFERENCES manual_meter_readings(id) ON DELETE RESTRICT,
  tariff_plan_id uuid REFERENCES tariff_plans(id) ON DELETE RESTRICT,
  service_rate_id uuid REFERENCES service_rates(id) ON DELETE RESTRICT,
  pricing_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX invoice_lines_invoice_id_idx ON invoice_lines(invoice_id);
CREATE INDEX invoice_lines_manual_reading_id_idx ON invoice_lines(manual_reading_id);
CREATE INDEX invoice_lines_tariff_plan_id_idx ON invoice_lines(tariff_plan_id);
CREATE INDEX invoice_lines_service_rate_id_idx ON invoice_lines(service_rate_id);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  channel payment_channel NOT NULL,
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  received_at timestamptz NOT NULL,
  reason text NOT NULL,
  evidence_file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  external_reference text UNIQUE,
  confirmed_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_invoice_id_idx ON payments(invoice_id);
CREATE INDEX payments_evidence_file_id_idx ON payments(evidence_file_id);
CREATE INDEX payments_confirmed_by_user_id_idx ON payments(confirmed_by_user_id);

CREATE TABLE payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT UNIQUE,
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  allocated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_allocations_invoice_id_idx ON payment_allocations(invoice_id);

CREATE TABLE payment_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT UNIQUE,
  excess_vnd bigint NOT NULL CHECK (excess_vnd>0),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','resolved')),
  resolution_note text,
  resolved_by_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  resolved_at timestamptz
);
CREATE INDEX payment_exceptions_resolved_by_user_id_idx ON payment_exceptions(resolved_by_user_id);

CREATE TABLE ticket_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  reporter_resident_id uuid REFERENCES residents(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES ticket_categories(id) ON DELETE RESTRICT,
  assigned_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  external_technician_note text,
  description text NOT NULL,
  urgency text NOT NULL DEFAULT 'normal' CHECK (urgency IN ('low','normal','high','emergency')),
  status ticket_status NOT NULL DEFAULT 'new',
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  feedback text,
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tickets_room_id_idx ON tickets(room_id);
CREATE INDEX tickets_reporter_resident_id_idx ON tickets(reporter_resident_id);
CREATE INDEX tickets_category_id_idx ON tickets(category_id);
CREATE INDEX tickets_assigned_user_id_idx ON tickets(assigned_user_id);
CREATE INDEX tickets_created_by_user_id_idx ON tickets(created_by_user_id);

CREATE TABLE ticket_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  media_kind text NOT NULL CHECK (media_kind IN ('image','video')),
  duration_seconds integer CHECK (duration_seconds BETWEEN 1 AND 30),
  UNIQUE (ticket_id,file_id)
);
CREATE INDEX ticket_media_ticket_id_idx ON ticket_media(ticket_id);
CREATE INDEX ticket_media_file_id_idx ON ticket_media(file_id);

CREATE TABLE ticket_work_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  from_status ticket_status,
  to_status ticket_status NOT NULL,
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_work_logs_ticket_id_idx ON ticket_work_logs(ticket_id);
CREATE INDEX ticket_work_logs_actor_user_id_idx ON ticket_work_logs(actor_user_id);

CREATE TABLE ticket_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE RESTRICT,
  contract_id uuid REFERENCES contracts(id) ON DELETE RESTRICT,
  responsibility text NOT NULL CHECK (responsibility IN ('building','resident')),
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  evidence_file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  recorded_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (responsibility<>'resident' OR contract_id IS NOT NULL)
);
CREATE INDEX ticket_costs_ticket_id_idx ON ticket_costs(ticket_id);
CREATE INDEX ticket_costs_contract_id_idx ON ticket_costs(contract_id);
CREATE INDEX ticket_costs_evidence_file_id_idx ON ticket_costs(evidence_file_id);
CREATE INDEX ticket_costs_recorded_by_user_id_idx ON ticket_costs(recorded_by_user_id);

CREATE TABLE surcharges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  ticket_cost_id uuid NOT NULL REFERENCES ticket_costs(id) ON DELETE RESTRICT UNIQUE,
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  state text NOT NULL DEFAULT 'unbilled' CHECK (state IN ('unbilled','billed','cancelled')),
  invoice_line_id uuid UNIQUE REFERENCES invoice_lines(id) ON DELETE RESTRICT,
  CHECK ((state='billed')=(invoice_line_id IS NOT NULL))
);
CREATE INDEX surcharges_contract_id_idx ON surcharges(contract_id);

CREATE TABLE cash_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  direction text NOT NULL CHECK (direction IN ('income','expense')),
  amount_vnd bigint NOT NULL CHECK (amount_vnd>0),
  payment_id uuid UNIQUE REFERENCES payments(id) ON DELETE RESTRICT,
  ticket_cost_id uuid UNIQUE REFERENCES ticket_costs(id) ON DELETE RESTRICT,
  category text NOT NULL,
  note text,
  evidence_file_id uuid REFERENCES files(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  recorded_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(payment_id,ticket_cost_id)<=1)
);
CREATE INDEX cash_ledger_entries_evidence_file_id_idx ON cash_ledger_entries(evidence_file_id);
CREATE INDEX cash_ledger_entries_recorded_by_user_id_idx ON cash_ledger_entries(recorded_by_user_id);

CREATE TABLE notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  importance text NOT NULL DEFAULT 'normal' CHECK (importance IN ('normal','emergency')),
  audience text NOT NULL DEFAULT 'all_residents' CHECK (audience IN ('all_residents','selected_residents')),
  status notice_status NOT NULL DEFAULT 'draft',
  author_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notices_author_user_id_idx ON notices(author_user_id);

CREATE TABLE notice_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id uuid NOT NULL REFERENCES notices(id) ON DELETE RESTRICT,
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE RESTRICT,
  UNIQUE (notice_id,resident_id)
);
CREATE INDEX notice_recipients_notice_id_idx ON notice_recipients(notice_id);
CREATE INDEX notice_recipients_resident_id_idx ON notice_recipients(resident_id);

CREATE TABLE notice_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id uuid NOT NULL REFERENCES notices(id) ON DELETE RESTRICT,
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  UNIQUE (notice_id,file_id)
);
CREATE INDEX notice_files_notice_id_idx ON notice_files(notice_id);
CREATE INDEX notice_files_file_id_idx ON notice_files(file_id);

CREATE TABLE notice_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id uuid NOT NULL REFERENCES notices(id) ON DELETE RESTRICT,
  version integer NOT NULL,
  content_snapshot jsonb NOT NULL,
  actor_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notice_id,version)
);
CREATE INDEX notice_revisions_notice_id_idx ON notice_revisions(notice_id);
CREATE INDEX notice_revisions_actor_user_id_idx ON notice_revisions(actor_user_id);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  dedup_key text NOT NULL UNIQUE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_recipient_user_id_idx ON notifications(recipient_user_id);

CREATE TABLE export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('financial_report','residency_export')),
  requested_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','completed','failed')),
  file_id uuid REFERENCES files(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX export_jobs_requested_by_user_id_idx ON export_jobs(requested_by_user_id);
CREATE INDEX export_jobs_file_id_idx ON export_jobs(file_id);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  actor_role app_role,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  result text NOT NULL CHECK (result IN ('success','denied','failure')),
  request_id uuid NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_actor_user_id_idx ON audit_events(actor_user_id);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  payload jsonb NOT NULL,
  dedup_key text NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE TABLE settlement_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL REFERENCES settlements(id) ON DELETE RESTRICT,
  reading_id uuid NOT NULL REFERENCES manual_meter_readings(id) ON DELETE RESTRICT UNIQUE,
  utility utility_type NOT NULL,
  UNIQUE (settlement_id,utility)
);
CREATE INDEX settlement_readings_settlement_id_idx ON settlement_readings(settlement_id);

CREATE UNIQUE INDEX one_confirmed_reservation_per_room ON reservations(room_id) WHERE status='confirmed';
CREATE UNIQUE INDEX one_primary_payer_per_contract ON contract_participants(contract_id) WHERE is_primary_payer;
ALTER TABLE contracts ADD CONSTRAINT no_overlapping_occupancy EXCLUDE USING gist
 (room_id WITH =, daterange(starts_on,ends_on,'[]') WITH &&)
 WHERE (status IN ('active','expiring','expired','settling'));
ALTER TABLE tariff_plans ADD CONSTRAINT no_overlapping_tariffs EXCLUDE USING gist
 (utility WITH =, daterange(valid_from,valid_to,'[]') WITH &&);
ALTER TABLE tariff_tiers ADD CONSTRAINT no_overlapping_tiers EXCLUDE USING gist
 (tariff_plan_id WITH =, numrange(from_quantity,to_quantity,'[)') WITH &&);
ALTER TABLE service_rates ADD CONSTRAINT no_overlapping_service_rates EXCLUDE USING gist
 (service_id WITH =, daterange(valid_from,valid_to,'[]') WITH &&);
CREATE UNIQUE INDEX one_period_reading ON manual_meter_readings(room_id,utility,billing_period_id) WHERE purpose='period_close';
CREATE UNIQUE INDEX one_live_period_invoice ON invoices(contract_id,billing_period_id) WHERE status<>'void';
CREATE INDEX invoices_due_idx ON invoices(due_on) WHERE status IN ('issued','partially_paid','overdue');
CREATE INDEX tickets_status_idx ON tickets(status,created_at);
CREATE INDEX outbox_unpublished_idx ON outbox_events(occurred_at) WHERE published_at IS NULL;

-- Actor context is set ONLY by the trusted API after verifying its session.
-- Business roles are always read fresh from users, never from a client role/tenant header.
CREATE FUNCTION app.actor_id() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('app.actor_id',true),'')::uuid $$;
CREATE FUNCTION app.actor_role() RETURNS app_role LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT role FROM public.users WHERE id=app.actor_id() AND status='active'
 AND (email_verified_at IS NOT NULL OR phone_verified_at IS NOT NULL)
$$;
CREATE FUNCTION app.is_operator() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT coalesce(app.actor_role() IN ('admin','manager'),false)
$$;
CREATE FUNCTION app.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(app.actor_role()='admin',false) $$;
CREATE FUNCTION app.assignable_user(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$ SELECT app.is_operator() AND EXISTS(SELECT 1 FROM public.users WHERE id=p_id AND status='active' AND role IN ('admin','manager')) $$;
CREATE VIEW app.ticket_assignees WITH (security_barrier=true) AS SELECT id,display_name FROM public.users WHERE app.is_operator() AND status='active' AND role IN ('admin','manager');
CREATE FUNCTION app.own_resident(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$ SELECT EXISTS(SELECT 1 FROM public.residents WHERE id=p_id AND user_id=app.actor_id()) AND app.actor_role()='resident' $$;
CREATE FUNCTION app.can_view_contract(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT app.is_operator() OR (app.actor_role()='resident' AND EXISTS (
 SELECT 1 FROM public.contract_participants p JOIN public.residents r ON r.id=p.resident_id
 WHERE p.contract_id=p_id AND r.user_id=app.actor_id()))
$$;
CREATE FUNCTION app.has_current_room(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM public.contracts c JOIN public.contract_participants p ON p.contract_id=c.id
 JOIN public.residents r ON r.id=p.resident_id WHERE r.user_id=app.actor_id() AND c.room_id=p_id
 AND c.status IN ('active','expiring','expired','settling') AND c.starts_on<=current_date)
$$;
CREATE FUNCTION app.can_view_invoice(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$ SELECT EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=p_id AND app.can_view_contract(i.contract_id) AND (app.is_operator() OR i.status<>'draft')) $$;
CREATE FUNCTION app.can_view_reading(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT app.is_operator() OR (app.actor_role()='resident' AND (
 EXISTS(SELECT 1 FROM public.invoice_lines l WHERE l.manual_reading_id=p_id AND app.can_view_invoice(l.invoice_id)) OR
 EXISTS(SELECT 1 FROM public.settlement_readings x JOIN public.settlements s ON s.id=x.settlement_id
 WHERE x.reading_id=p_id AND s.status='confirmed' AND app.can_view_contract(s.contract_id))))
$$;
CREATE FUNCTION app.can_view_ticket(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$ SELECT app.is_operator() OR EXISTS(SELECT 1 FROM public.tickets t WHERE t.id=p_id AND app.own_resident(t.reporter_resident_id)) $$;
CREATE FUNCTION app.can_view_notice(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT app.is_operator() OR (app.actor_role()='resident' AND EXISTS(SELECT 1 FROM public.notices n
 WHERE n.id=p_id AND n.status='published' AND (n.audience='all_residents' OR EXISTS(
 SELECT 1 FROM public.notice_recipients x WHERE x.notice_id=n.id AND app.own_resident(x.resident_id)))))
$$;
CREATE FUNCTION app.can_read_file(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM public.files f WHERE f.id=p_id AND f.state='available' AND (
 app.is_admin() OR (app.actor_role()='manager' AND f.purpose NOT IN ('financial_report','residency_export')) OR
 (app.actor_role()='resident' AND f.purpose NOT IN ('financial_report','residency_export') AND (
 f.uploaded_by_user_id=app.actor_id() OR
 EXISTS(SELECT 1 FROM public.residents r WHERE r.profile_photo_file_id=f.id AND r.user_id=app.actor_id()) OR
 EXISTS(SELECT 1 FROM public.resident_document_files d WHERE d.file_id=f.id AND app.own_resident(d.resident_id)) OR
 EXISTS(SELECT 1 FROM public.contract_document_files d WHERE d.file_id=f.id AND app.can_view_contract(d.contract_id)) OR
 EXISTS(SELECT 1 FROM public.invoices i WHERE i.pdf_file_id=f.id AND app.can_view_invoice(i.id)) OR
 EXISTS(SELECT 1 FROM public.invoice_lines l JOIN public.invoices i ON i.id=l.invoice_id JOIN public.manual_meter_readings r ON r.id=l.manual_reading_id
 WHERE r.evidence_file_id=f.id AND app.can_view_invoice(i.id)) OR
 EXISTS(SELECT 1 FROM public.payments p WHERE p.evidence_file_id=f.id AND app.can_view_invoice(p.invoice_id)) OR
 EXISTS(SELECT 1 FROM public.ticket_media t WHERE t.file_id=f.id AND app.can_view_ticket(t.ticket_id)) OR
 EXISTS(SELECT 1 FROM public.notice_files n WHERE n.file_id=f.id AND app.can_view_notice(n.notice_id))
 ))))
$$;

-- Credential tables have no direct runtime grants. Account mutations use constrained functions.
CREATE VIEW app.account_directory WITH (security_barrier=true) AS
 SELECT id,role,status,email,phone,display_name,created_at,updated_at FROM public.users
 WHERE app.is_admin() OR (app.actor_role()='manager' AND (role='resident' OR id=app.actor_id())) OR id=app.actor_id();
CREATE FUNCTION app.create_account(p_role app_role,p_email text,p_phone text,p_name text,p_password_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid;
BEGIN
 IF NOT coalesce(app.is_admin() OR (app.actor_role()='manager' AND p_role='resident'),false) THEN
 RAISE EXCEPTION 'account role creation denied' USING ERRCODE='42501'; END IF;
 IF length(p_password_hash)<20 THEN RAISE EXCEPTION 'password hash required'; END IF;
 INSERT INTO public.users(role,email,phone,display_name,password_hash) VALUES(p_role,lower(btrim(p_email)),p_phone,p_name,p_password_hash) RETURNING id INTO v_id;
 RETURN v_id;
END $$;
CREATE FUNCTION app.set_account_role(p_user uuid,p_role app_role) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'only admin may assign roles' USING ERRCODE='42501'; END IF;
 UPDATE public.users SET role=p_role,updated_at=now() WHERE id=p_user;
END $$;

CREATE FUNCTION app.reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only',TG_TABLE_NAME USING ERRCODE='42501'; END $$;
CREATE FUNCTION app.guard_contract() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF NOT app.is_operator() THEN RAISE EXCEPTION 'contract create denied' USING ERRCODE='42501'; END IF;
   IF NEW.status<>'draft' THEN RAISE EXCEPTION 'create a draft before activation'; END IF;
   NEW.created_by_user_id:=app.actor_id(); NEW.created_transaction_id:=txid_current();
 ELSE
   IF NOT app.is_admin() THEN RAISE EXCEPTION 'manager cannot modify saved contracts' USING ERRCODE='42501'; END IF;
   IF TG_OP='DELETE' THEN RETURN OLD; END IF;
   NEW.version:=OLD.version+1; NEW.updated_at:=now();
 END IF;
 PERFORM 1 FROM public.rooms WHERE id=NEW.room_id FOR UPDATE;
 IF NEW.status IN ('active','expiring','expired','settling') THEN
   IF EXISTS(SELECT 1 FROM public.reservations WHERE room_id=NEW.room_id AND status='confirmed') THEN RAISE EXCEPTION 'room reserved'; END IF;
   IF NEW.starts_on<=current_date AND EXISTS(SELECT 1 FROM public.contracts c WHERE c.room_id=NEW.room_id AND c.id<>NEW.id AND c.status IN ('active','expiring','expired','settling') AND c.starts_on<=current_date) THEN RAISE EXCEPTION 'room not released by previous contract'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.rooms WHERE id=NEW.room_id AND operational_status='available') THEN RAISE EXCEPTION 'room unavailable'; END IF;
   IF (SELECT count(*) FROM public.contract_participants WHERE contract_id=NEW.id AND is_primary_payer)<>1 THEN RAISE EXCEPTION 'exactly one primary payer required'; END IF;
   IF coalesce((SELECT sum(CASE WHEN kind='received' THEN amount_vnd ELSE -amount_vnd END) FROM public.deposit_movements WHERE contract_id=NEW.id),0)<NEW.security_deposit_required_vnd THEN RAISE EXCEPTION 'security deposit not satisfied'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contract_guard BEFORE INSERT OR UPDATE OR DELETE ON contracts FOR EACH ROW EXECUTE FUNCTION app.guard_contract();
CREATE FUNCTION app.guard_contract_child() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_contract uuid; v_created_by uuid; v_tx bigint;
BEGIN
 v_contract:=CASE WHEN TG_OP='DELETE' THEN OLD.contract_id ELSE NEW.contract_id END;
 SELECT created_by_user_id,created_transaction_id INTO v_created_by,v_tx FROM public.contracts WHERE id=v_contract FOR UPDATE;
 IF NOT (app.is_admin() OR coalesce(app.actor_role()='manager' AND TG_OP='INSERT' AND v_created_by=app.actor_id() AND v_tx=txid_current(),false)) THEN
 RAISE EXCEPTION 'manager cannot change a saved contract bundle' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND NEW.contract_id<>OLD.contract_id THEN RAISE EXCEPTION 'contract link immutable'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER participant_guard BEFORE INSERT OR UPDATE OR DELETE ON contract_participants FOR EACH ROW EXECUTE FUNCTION app.guard_contract_child();
CREATE TRIGGER contract_file_guard BEFORE INSERT OR UPDATE OR DELETE ON contract_document_files FOR EACH ROW EXECUTE FUNCTION app.guard_contract_child();
CREATE TRIGGER contract_service_guard BEFORE INSERT OR UPDATE OR DELETE ON contract_services FOR EACH ROW EXECUTE FUNCTION app.guard_contract_child();
CREATE FUNCTION app.guard_reservation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM 1 FROM public.rooms WHERE id=NEW.room_id FOR UPDATE;
 IF NEW.status='confirmed' AND (NEW.deposit_received_vnd<NEW.booking_deposit_vnd OR NEW.evidence_file_id IS NULL OR
 EXISTS(SELECT 1 FROM public.contracts WHERE room_id=NEW.room_id AND status IN ('active','expiring','expired','settling'))) THEN
 RAISE EXCEPTION 'reservation deposit/evidence or occupancy conflict'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reservation_guard BEFORE INSERT OR UPDATE ON reservations FOR EACH ROW EXECUTE FUNCTION app.guard_reservation();
CREATE FUNCTION app.guard_resident() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.users WHERE id=NEW.user_id AND role='resident') THEN RAISE EXCEPTION 'resident profile needs resident role'; END IF;
 IF TG_OP='UPDATE' AND NOT app.is_admin() AND NEW.user_id<>OLD.user_id THEN RAISE EXCEPTION 'resident account link immutable' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND app.actor_role()='resident' AND
 (to_jsonb(NEW)-ARRAY['full_name','birth_date','gender','contact_address','profile_photo_file_id','updated_at']) IS DISTINCT FROM
 (to_jsonb(OLD)-ARRAY['full_name','birth_date','gender','contact_address','profile_photo_file_id','updated_at']) THEN
 RAISE EXCEPTION 'profile field is not self editable' USING ERRCODE='42501'; END IF;
 IF NEW.profile_photo_file_id IS NOT NULL THEN
 PERFORM app.require_file(NEW.profile_photo_file_id,'profile_photo');
 IF app.actor_role()='resident' AND NOT EXISTS(SELECT 1 FROM public.files WHERE id=NEW.profile_photo_file_id AND uploaded_by_user_id=app.actor_id()) THEN RAISE EXCEPTION 'profile photo must be owned by resident' USING ERRCODE='42501'; END IF;
 END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
CREATE TRIGGER resident_guard BEFORE INSERT OR UPDATE ON residents FOR EACH ROW EXECUTE FUNCTION app.guard_resident();
CREATE FUNCTION app.guard_file() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.purpose<>OLD.purpose OR NEW.uploaded_by_user_id<>OLD.uploaded_by_user_id OR NEW.object_key<>OLD.object_key) THEN
 RAISE EXCEPTION 'file identity and purpose immutable'; END IF;
 IF TG_OP='INSERT' THEN NEW.uploaded_by_user_id:=app.actor_id(); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER file_guard BEFORE INSERT OR UPDATE ON files FOR EACH ROW EXECUTE FUNCTION app.guard_file();
CREATE FUNCTION app.require_file(p_id uuid,p_purpose file_purpose) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.files WHERE id=p_id AND purpose=p_purpose AND state='available') THEN RAISE EXCEPTION 'available evidence of correct purpose required'; END IF;
END $$;
CREATE FUNCTION app.guard_reading() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prev public.manual_meter_readings;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'readings retained for evidence'; END IF;
 IF TG_OP='UPDATE' AND (EXISTS(SELECT 1 FROM public.invoice_lines WHERE manual_reading_id=OLD.id) OR EXISTS(SELECT 1 FROM public.settlement_readings WHERE reading_id=OLD.id)) THEN RAISE EXCEPTION 'billable reading immutable'; END IF;
 PERFORM app.require_file(NEW.evidence_file_id,'meter_photo');
 IF NEW.previous_reading_id IS NOT NULL THEN
 SELECT * INTO prev FROM public.manual_meter_readings WHERE id=NEW.previous_reading_id;
 IF prev.room_id<>NEW.room_id OR prev.utility<>NEW.utility OR prev.current_value<>NEW.previous_value OR prev.read_at>NEW.read_at THEN RAISE EXCEPTION 'previous reading mismatch'; END IF;
 END IF;
 IF NEW.purpose='move_out' AND NOT EXISTS(SELECT 1 FROM public.contracts WHERE id=NEW.contract_id AND room_id=NEW.room_id) THEN RAISE EXCEPTION 'move-out contract room mismatch'; END IF;
 IF TG_OP='INSERT' THEN NEW.captured_by_user_id:=app.actor_id(); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reading_guard BEFORE INSERT OR UPDATE OR DELETE ON manual_meter_readings FOR EACH ROW EXECUTE FUNCTION app.guard_reading();

CREATE FUNCTION app.guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE paid bigint;
BEGIN
 IF TG_OP='DELETE' THEN
 IF OLD.status<>'draft' THEN RAISE EXCEPTION 'issued invoices cannot be deleted'; END IF; RETURN OLD;
 END IF;
 IF TG_OP='INSERT' AND NEW.status<>'draft' THEN RAISE EXCEPTION 'create draft invoice first'; END IF;
 IF TG_OP='UPDATE' THEN
 IF OLD.status<>'draft' AND (to_jsonb(NEW)-ARRAY['status','version','pdf_file_id']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','version','pdf_file_id']) THEN RAISE EXCEPTION 'issued invoice immutable'; END IF;
 IF OLD.status<>'draft' AND NEW.status='draft' THEN RAISE EXCEPTION 'cannot unissue invoice'; END IF;
 IF OLD.status='void' AND NEW.status<>'void' THEN RAISE EXCEPTION 'void invoice is terminal'; END IF;
 paid:=coalesce((SELECT sum(amount_vnd) FROM public.payment_allocations WHERE invoice_id=NEW.id),0);
 IF NEW.status='void' AND paid>0 THEN RAISE EXCEPTION 'cannot void payment-bearing invoice'; END IF;
 IF OLD.status='draft' AND NEW.status<>'draft' AND NEW.status<>'void' THEN
   IF NOT EXISTS(SELECT 1 FROM public.contracts WHERE id=NEW.contract_id AND status IN ('active','expiring','expired','settling')) THEN RAISE EXCEPTION 'active contract required for invoicing'; END IF;
   IF NEW.current_total_vnd<>coalesce((SELECT sum(amount_vnd) FROM public.invoice_lines WHERE invoice_id=NEW.id),0) THEN RAISE EXCEPTION 'invoice total must equal lines'; END IF;
   NEW.issued_at:=now();
 END IF;
 IF NEW.status='paid' AND paid<NEW.current_total_vnd THEN RAISE EXCEPTION 'invoice not fully paid'; END IF;
 IF NEW.status='partially_paid' AND (paid<=0 OR paid>=NEW.current_total_vnd) THEN RAISE EXCEPTION 'invalid partial payment state'; END IF;
 NEW.version:=OLD.version+1;
 END IF;
 IF NEW.pdf_file_id IS NOT NULL THEN PERFORM app.require_file(NEW.pdf_file_id,'invoice_pdf'); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER invoice_guard BEFORE INSERT OR UPDATE OR DELETE ON invoices FOR EACH ROW EXECUTE FUNCTION app.guard_invoice();
CREATE FUNCTION app.guard_invoice_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_invoice uuid; i public.invoices; r public.manual_meter_readings;
BEGIN
 v_invoice:=CASE WHEN TG_OP='DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
 SELECT * INTO i FROM public.invoices WHERE id=v_invoice FOR UPDATE;
 IF i.status<>'draft' THEN RAISE EXCEPTION 'issued invoice lines immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF TG_OP='UPDATE' AND NEW.invoice_id<>OLD.invoice_id THEN RAISE EXCEPTION 'invoice link immutable'; END IF;
 IF NEW.kind IN ('electricity','water') THEN
   IF NEW.manual_reading_id IS NULL THEN RAISE EXCEPTION 'manual reading required'; END IF;
   SELECT * INTO r FROM public.manual_meter_readings WHERE id=NEW.manual_reading_id;
   IF r.utility::text<>NEW.kind OR NOT EXISTS(SELECT 1 FROM public.contracts WHERE id=i.contract_id AND room_id=r.room_id) OR
    (r.purpose='period_close' AND r.billing_period_id<>i.billing_period_id) OR (r.purpose='move_out' AND r.contract_id<>i.contract_id) THEN RAISE EXCEPTION 'invoice reading scope mismatch'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER invoice_line_guard BEFORE INSERT OR UPDATE OR DELETE ON invoice_lines FOR EACH ROW EXECUTE FUNCTION app.guard_invoice_line();
CREATE FUNCTION app.guard_allocation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE p public.payments; i public.invoices; v_paid bigint;
BEGIN
 SELECT * INTO p FROM public.payments WHERE id=NEW.payment_id FOR UPDATE;
 SELECT * INTO i FROM public.invoices WHERE id=NEW.invoice_id FOR UPDATE;
 SELECT coalesce(sum(amount_vnd),0) INTO v_paid FROM public.payment_allocations WHERE invoice_id=i.id;
 IF p.invoice_id<>i.id OR NEW.amount_vnd>p.amount_vnd OR NEW.amount_vnd>i.current_total_vnd-v_paid OR i.status IN ('draft','void') THEN RAISE EXCEPTION 'invalid payment allocation'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER allocation_guard BEFORE INSERT ON payment_allocations FOR EACH ROW EXECUTE FUNCTION app.guard_allocation();

CREATE FUNCTION app.record_manual_payment(p_invoice uuid,p_channel payment_channel,p_amount bigint,p_received_at timestamptz,
 p_reason text,p_evidence uuid,p_request uuid,p_expected_version integer,p_external_reference text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE i public.invoices; p public.payments; v_id uuid; outstanding bigint; allocated bigint;
BEGIN
 IF NOT app.is_operator() THEN RAISE EXCEPTION 'manual payment denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO p FROM public.payments WHERE request_key=p_request;
 IF FOUND THEN
 IF p.invoice_id<>p_invoice OR p.channel<>p_channel OR p.amount_vnd<>p_amount OR p.evidence_file_id<>p_evidence OR p.received_at<>p_received_at OR p.reason<>p_reason OR p.external_reference IS DISTINCT FROM p_external_reference OR p.confirmed_by_user_id<>app.actor_id() THEN RAISE EXCEPTION 'idempotency key reused with another request'; END IF;
 RETURN p.id;
 END IF;
 SELECT * INTO i FROM public.invoices WHERE id=p_invoice FOR UPDATE;
 IF NOT FOUND OR i.status IN ('draft','void','paid') THEN RAISE EXCEPTION 'invoice not payable'; END IF;
 IF i.version<>p_expected_version THEN RAISE EXCEPTION 'stale invoice version' USING ERRCODE='40001'; END IF;
 IF p_amount<=0 OR length(btrim(p_reason))<3 THEN RAISE EXCEPTION 'invalid payment amount/reason'; END IF;
 PERFORM app.require_file(p_evidence,'payment_evidence');
 SELECT i.current_total_vnd-coalesce(sum(amount_vnd),0) INTO outstanding FROM public.payment_allocations WHERE invoice_id=i.id;
 allocated:=least(outstanding,p_amount);
 INSERT INTO public.payments(invoice_id,channel,amount_vnd,received_at,reason,evidence_file_id,external_reference,confirmed_by_user_id,request_key)
 VALUES(i.id,p_channel,p_amount,p_received_at,p_reason,p_evidence,p_external_reference,app.actor_id(),p_request) RETURNING id INTO v_id;
 IF allocated>0 THEN INSERT INTO public.payment_allocations(payment_id,invoice_id,amount_vnd) VALUES(v_id,i.id,allocated); END IF;
 IF p_amount>allocated THEN INSERT INTO public.payment_exceptions(payment_id,excess_vnd) VALUES(v_id,p_amount-allocated); END IF;
 INSERT INTO public.cash_ledger_entries(direction,amount_vnd,payment_id,category,recorded_by_user_id,occurred_at)
 VALUES('income',p_amount,v_id,'rent_and_services',app.actor_id(),p_received_at);
 UPDATE public.invoices SET status=CASE WHEN allocated=outstanding THEN 'paid'::invoice_status ELSE 'partially_paid'::invoice_status END WHERE id=i.id;
 RETURN v_id;
END $$;

CREATE FUNCTION app.record_ticket_cost(p_ticket uuid,p_contract uuid,p_responsibility text,p_amount bigint,p_evidence uuid,p_request uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE t public.tickets; v_id uuid; old_cost public.ticket_costs;
BEGIN
 IF NOT app.is_operator() THEN RAISE EXCEPTION 'ticket cost denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO old_cost FROM public.ticket_costs WHERE request_key=p_request;
 IF FOUND THEN
 IF old_cost.ticket_id<>p_ticket OR old_cost.contract_id IS DISTINCT FROM p_contract OR old_cost.responsibility<>p_responsibility OR old_cost.amount_vnd<>p_amount OR old_cost.evidence_file_id<>p_evidence THEN RAISE EXCEPTION 'cost idempotency key reused'; END IF;
 RETURN old_cost.id; END IF;
 SELECT * INTO t FROM public.tickets WHERE id=p_ticket FOR UPDATE;
 IF NOT FOUND OR p_amount<=0 OR p_responsibility NOT IN ('building','resident') THEN RAISE EXCEPTION 'invalid ticket cost'; END IF;
 PERFORM app.require_file(p_evidence,'payment_evidence');
 IF p_responsibility='resident' AND NOT EXISTS(SELECT 1 FROM public.contracts WHERE id=p_contract AND room_id=t.room_id) THEN RAISE EXCEPTION 'cost contract room mismatch'; END IF;
 INSERT INTO public.ticket_costs(ticket_id,contract_id,responsibility,amount_vnd,evidence_file_id,recorded_by_user_id,request_key)
 VALUES(p_ticket,p_contract,p_responsibility,p_amount,p_evidence,app.actor_id(),p_request) RETURNING id INTO v_id;
 IF p_responsibility='building' THEN
 INSERT INTO public.cash_ledger_entries(direction,amount_vnd,ticket_cost_id,category,recorded_by_user_id) VALUES('expense',p_amount,v_id,'repair',app.actor_id());
 ELSE
 INSERT INTO public.surcharges(contract_id,ticket_cost_id,amount_vnd) VALUES(p_contract,v_id,p_amount);
 END IF;
 RETURN v_id;
END $$;

CREATE FUNCTION app.record_contract_deposit(p_contract uuid,p_kind text,p_amount bigint,p_evidence uuid,p_request uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE d public.deposit_movements; v_id uuid; balance bigint;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'deposit administration is admin-only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO d FROM public.deposit_movements WHERE request_key=p_request;
 IF FOUND THEN
 IF d.contract_id<>p_contract OR d.kind<>p_kind OR d.amount_vnd<>p_amount OR d.evidence_file_id<>p_evidence THEN RAISE EXCEPTION 'deposit key reused'; END IF; RETURN d.id; END IF;
 PERFORM 1 FROM public.contracts WHERE id=p_contract FOR UPDATE;
 IF NOT FOUND OR p_amount<=0 OR p_kind NOT IN ('received','applied','refunded','forfeited') THEN RAISE EXCEPTION 'invalid deposit movement'; END IF;
 PERFORM app.require_file(p_evidence,'payment_evidence');
 SELECT coalesce(sum(CASE WHEN kind='received' THEN amount_vnd ELSE -amount_vnd END),0) INTO balance FROM public.deposit_movements WHERE contract_id=p_contract;
 IF p_kind<>'received' AND p_amount>balance THEN RAISE EXCEPTION 'deposit balance exceeded'; END IF;
 INSERT INTO public.deposit_movements(contract_id,kind,amount_vnd,evidence_file_id,recorded_by_user_id,request_key)
 VALUES(p_contract,p_kind,p_amount,p_evidence,app.actor_id(),p_request) RETURNING id INTO v_id;
 RETURN v_id;
END $$;

CREATE FUNCTION app.guard_surcharge() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ticket_costs WHERE id=NEW.ticket_cost_id AND contract_id=NEW.contract_id AND amount_vnd=NEW.amount_vnd AND responsibility='resident') THEN RAISE EXCEPTION 'surcharge must match approved cost'; END IF;
 IF NEW.invoice_line_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.invoice_lines l JOIN public.invoices i ON i.id=l.invoice_id WHERE l.id=NEW.invoice_line_id AND l.kind='surcharge' AND l.amount_vnd=NEW.amount_vnd AND i.contract_id=NEW.contract_id AND i.status<>'void') THEN RAISE EXCEPTION 'surcharge invoice mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER surcharge_guard BEFORE INSERT OR UPDATE ON surcharges FOR EACH ROW EXECUTE FUNCTION app.guard_surcharge();
CREATE FUNCTION app.restore_void_surcharges() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF OLD.status<>'void' AND NEW.status='void' THEN UPDATE public.surcharges SET state='unbilled',invoice_line_id=NULL WHERE invoice_line_id IN (SELECT id FROM public.invoice_lines WHERE invoice_id=NEW.id); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER restore_surcharges AFTER UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION app.restore_void_surcharges();

CREATE FUNCTION app.validate_active_participants() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c_id uuid;
BEGIN
 c_id:=((CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END)->>(CASE WHEN TG_TABLE_NAME='contracts' THEN 'id' ELSE 'contract_id' END))::uuid;
 IF EXISTS(SELECT 1 FROM public.contracts WHERE id=c_id AND status IN ('active','expiring','expired','settling')) AND
 (SELECT count(*) FROM public.contract_participants WHERE contract_id=c_id AND is_primary_payer)<>1 THEN RAISE EXCEPTION 'active contract must retain exactly one primary payer'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER active_contract_participants AFTER INSERT OR UPDATE ON contracts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.validate_active_participants();
CREATE CONSTRAINT TRIGGER active_participant_count AFTER INSERT OR UPDATE OR DELETE ON contract_participants DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.validate_active_participants();
CREATE FUNCTION app.guard_settlement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN IF OLD.status='confirmed' THEN RAISE EXCEPTION 'confirmed settlement immutable'; END IF; RETURN OLD; END IF;
 IF TG_OP='UPDATE' AND OLD.status='confirmed' THEN RAISE EXCEPTION 'confirmed settlement immutable'; END IF;
 IF NEW.status='confirmed' THEN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'admin settlement confirmation required' USING ERRCODE='42501'; END IF;
 IF NEW.calculation_snapshot IS NULL OR jsonb_typeof(NEW.calculation_snapshot)<>'object' OR NOT NEW.calculation_snapshot ?& ARRAY['depositHeldVnd','outstandingDebtVnd','utilityChargesVnd','depositAppliedVnd','refundVnd','remainingPayableVnd'] THEN RAISE EXCEPTION 'validated settlement calculation required'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(NEW.calculation_snapshot) kv WHERE kv.key IN ('depositHeldVnd','outstandingDebtVnd','utilityChargesVnd','depositAppliedVnd','refundVnd','remainingPayableVnd') AND (jsonb_typeof(kv.value)<>'number' OR kv.value::text !~ '^[0-9]+$')) THEN RAISE EXCEPTION 'settlement amounts must be non-negative integer VND'; END IF;
 NEW.confirmed_by_user_id:=app.actor_id(); NEW.confirmed_at:=now();
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER settlement_guard BEFORE INSERT OR UPDATE OR DELETE ON settlements FOR EACH ROW EXECUTE FUNCTION app.guard_settlement();
CREATE FUNCTION app.guard_pricing_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
 v_id:=((CASE WHEN TG_OP='INSERT' THEN to_jsonb(NEW) ELSE to_jsonb(OLD) END)->>(CASE WHEN TG_TABLE_NAME='tariff_tiers' THEN 'tariff_plan_id' ELSE 'id' END))::uuid;
 IF ((TG_TABLE_NAME IN ('tariff_plans','tariff_tiers')) AND EXISTS(SELECT 1 FROM public.invoice_lines l JOIN public.invoices i ON i.id=l.invoice_id WHERE l.tariff_plan_id=v_id AND i.status<>'draft')) OR
 (TG_TABLE_NAME='service_rates' AND EXISTS(SELECT 1 FROM public.invoice_lines l JOIN public.invoices i ON i.id=l.invoice_id WHERE l.service_rate_id=v_id AND i.status<>'draft')) THEN RAISE EXCEPTION 'used pricing immutable; create new effective version'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER tariff_change_guard BEFORE UPDATE OR DELETE ON tariff_plans FOR EACH ROW EXECUTE FUNCTION app.guard_pricing_change();
CREATE TRIGGER tier_change_guard BEFORE INSERT OR UPDATE OR DELETE ON tariff_tiers FOR EACH ROW EXECUTE FUNCTION app.guard_pricing_change();
CREATE TRIGGER rate_change_guard BEFORE UPDATE OR DELETE ON service_rates FOR EACH ROW EXECUTE FUNCTION app.guard_pricing_change();
CREATE FUNCTION app.guard_notification_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (to_jsonb(NEW)-'read_at') IS DISTINCT FROM (to_jsonb(OLD)-'read_at') THEN RAISE EXCEPTION 'only read timestamp is editable'; END IF; RETURN NEW;
END $$;
CREATE TRIGGER notification_read_guard BEFORE UPDATE ON notifications FOR EACH ROW EXECUTE FUNCTION app.guard_notification_update();

CREATE FUNCTION app.guard_ticket() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.assigned_user_id IS NOT NULL AND (TG_OP='INSERT' OR NEW.assigned_user_id IS DISTINCT FROM OLD.assigned_user_id) AND NOT app.assignable_user(NEW.assigned_user_id) THEN RAISE EXCEPTION 'assignee must be active admin/manager'; END IF;
 IF app.actor_role()='resident' THEN
  IF TG_OP='INSERT' THEN
   IF NOT app.own_resident(NEW.reporter_resident_id) OR NOT app.has_current_room(NEW.room_id) OR NEW.status<>'new' OR NEW.assigned_user_id IS NOT NULL THEN RAISE EXCEPTION 'resident ticket scope denied' USING ERRCODE='42501'; END IF;
  ELSE
   IF OLD.status<>'awaiting_acceptance' OR NEW.status NOT IN ('completed','reopened') OR
    (to_jsonb(NEW)-ARRAY['status','rating','feedback','version']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','rating','feedback','version']) THEN RAISE EXCEPTION 'resident may only accept or reopen own ticket' USING ERRCODE='42501'; END IF;
  END IF;
 END IF;
 IF TG_OP='INSERT' THEN
 IF NEW.status<>'new' OR NEW.rating IS NOT NULL OR NEW.feedback IS NOT NULL THEN RAISE EXCEPTION 'ticket must start new without acceptance'; END IF;
 NEW.created_by_user_id:=app.actor_id();
 ELSE
 IF app.actor_role()<>'resident' AND (NEW.rating IS DISTINCT FROM OLD.rating OR NEW.feedback IS DISTINCT FROM OLD.feedback OR NEW.status IN ('completed','reopened') AND NEW.status<>OLD.status) THEN RAISE EXCEPTION 'acceptance belongs to reporting resident' USING ERRCODE='42501'; END IF;
 NEW.version:=OLD.version+1;
 END IF;
 IF TG_OP='UPDATE' AND NEW.status<>OLD.status AND NOT (
 (OLD.status='new' AND NEW.status IN ('assigned','in_progress','cancelled')) OR
 (OLD.status='assigned' AND NEW.status IN ('in_progress','cancelled')) OR
 (OLD.status='in_progress' AND NEW.status IN ('awaiting_acceptance','cancelled')) OR
 (OLD.status='awaiting_acceptance' AND NEW.status IN ('completed','reopened','cancelled')) OR
 (OLD.status='reopened' AND NEW.status IN ('assigned','in_progress','cancelled'))
 ) THEN RAISE EXCEPTION 'invalid ticket transition'; END IF;
 RETURN NEW;
END $$;
CREATE POLICY operator_config_read ON property_settings FOR SELECT USING(app.is_operator());
CREATE POLICY operator_tariff_read ON tariff_plans FOR SELECT USING(app.is_operator());
CREATE POLICY operator_tier_read ON tariff_tiers FOR SELECT USING(app.is_operator());
CREATE POLICY operator_service_read ON services FOR SELECT USING(app.is_operator());
CREATE POLICY operator_rate_read ON service_rates FOR SELECT USING(app.is_operator());
CREATE POLICY contract_deposit_read ON deposit_movements FOR SELECT USING(app.can_view_contract(contract_id));
CREATE TRIGGER ticket_guard BEFORE INSERT OR UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION app.guard_ticket();
CREATE FUNCTION app.guard_ticket_media() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_images integer; v_videos integer;
BEGIN
 PERFORM 1 FROM public.tickets WHERE id=NEW.ticket_id FOR UPDATE;
 IF app.actor_role()='resident' AND NOT EXISTS(SELECT 1 FROM public.tickets WHERE id=NEW.ticket_id AND app.own_resident(reporter_resident_id) AND status='new') THEN RAISE EXCEPTION 'ticket media scope denied'; END IF;
 PERFORM app.require_file(NEW.file_id,CASE WHEN NEW.media_kind='image' THEN 'ticket_image'::file_purpose ELSE 'ticket_video'::file_purpose END);
 SELECT count(*) FILTER(WHERE media_kind='image'),count(*) FILTER(WHERE media_kind='video') INTO v_images,v_videos FROM public.ticket_media WHERE ticket_id=NEW.ticket_id;
 IF (NEW.media_kind='image' AND v_images>=5) OR (NEW.media_kind='video' AND (v_videos>=1 OR NEW.duration_seconds IS NULL)) THEN RAISE EXCEPTION 'ticket media limit exceeded'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ticket_media_guard BEFORE INSERT ON ticket_media FOR EACH ROW EXECUTE FUNCTION app.guard_ticket_media();
CREATE FUNCTION app.guard_settlement_reading() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN IF EXISTS(SELECT 1 FROM public.settlements WHERE id=OLD.settlement_id AND status='confirmed') THEN RAISE EXCEPTION 'confirmed settlement evidence immutable'; END IF; RETURN OLD; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.settlements s JOIN public.contracts c ON c.id=s.contract_id JOIN public.manual_meter_readings r ON r.id=NEW.reading_id
 WHERE s.id=NEW.settlement_id AND r.contract_id=c.id AND r.room_id=c.room_id AND r.utility=NEW.utility AND r.purpose='move_out' AND s.status='draft') THEN RAISE EXCEPTION 'settlement reading mismatch or finalized'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER settlement_reading_guard BEFORE INSERT OR UPDATE OR DELETE ON settlement_readings FOR EACH ROW EXECUTE FUNCTION app.guard_settlement_reading();

-- Append-only finance/history. Their insertion is done by dedicated commands/owner jobs.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['payments','payment_allocations','cash_ledger_entries','deposit_movements','ticket_costs','ticket_work_logs','notice_revisions','audit_events'] LOOP
 EXECUTE format('CREATE TRIGGER immutable_history BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION app.reject_mutation()',t);
 END LOOP;
END $$;

-- RLS is enabled on business data. The separate owner is not the runtime role;
-- owner-bound SECURITY DEFINER functions bypass RLS only for the explicit checks above.
-- FORCE RLS is intentionally not used: it would recurse through ownership helpers.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['property_settings','floors','rooms','files','residents','resident_document_files','vehicles','reservations','contracts','contract_participants','contract_document_files','deposit_movements','settlements','billing_periods','manual_meter_readings','tariff_plans','tariff_tiers','services','service_rates','contract_services','invoice_batches','invoices','invoice_lines','payments','payment_allocations','payment_exceptions','ticket_categories','tickets','ticket_media','ticket_work_logs','ticket_costs','surcharges','cash_ledger_entries','notices','notice_recipients','notice_files','notice_revisions','notifications','export_jobs','audit_events','outbox_events','settlement_readings'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
 END LOOP;
END $$;
-- Admin-only master configuration and aggregate/export resources.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['property_settings','reservations','deposit_movements','settlements','tariff_plans','tariff_tiers','services','service_rates','cash_ledger_entries','export_jobs','audit_events','outbox_events','settlement_readings'] LOOP
 EXECUTE format('CREATE POLICY admin_all ON %I FOR ALL USING(app.is_admin()) WITH CHECK(app.is_admin())',t);
 END LOOP;
END $$;
-- Operator-owned ordinary operational resources (no aggregate report grants).
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['floors','rooms','residents','resident_document_files','vehicles','billing_periods','manual_meter_readings','invoice_batches','invoices','invoice_lines','ticket_categories','tickets','ticket_media','ticket_costs','surcharges','notices','notice_recipients','notice_files','notice_revisions'] LOOP
 EXECUTE format('CREATE POLICY operator_all ON %I FOR ALL USING(app.is_operator()) WITH CHECK(app.is_operator())',t);
 END LOOP;
END $$;
CREATE POLICY contract_read ON contracts FOR SELECT USING(app.can_view_contract(id));
CREATE POLICY contract_create ON contracts FOR INSERT WITH CHECK(app.is_operator());
CREATE POLICY contract_update ON contracts FOR UPDATE USING(app.is_admin()) WITH CHECK(app.is_admin());
CREATE POLICY contract_delete ON contracts FOR DELETE USING(app.is_admin());
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['contract_participants','contract_document_files','contract_services'] LOOP
 EXECUTE format('CREATE POLICY contract_child_read ON %I FOR SELECT USING(app.can_view_contract(contract_id))',t);
 EXECUTE format('CREATE POLICY contract_child_write ON %I FOR ALL USING(app.is_admin()) WITH CHECK(app.is_operator())',t);
 -- Separate insert policy permits manager's initial bundle; trigger restricts it to the creation transaction.
 EXECUTE format('CREATE POLICY contract_child_insert ON %I FOR INSERT WITH CHECK(app.is_operator())',t);
 END LOOP;
END $$;
CREATE POLICY resident_profile_read ON residents FOR SELECT USING(app.own_resident(id));
CREATE POLICY resident_category_read ON ticket_categories FOR SELECT USING(app.actor_role()='resident' AND active);
CREATE POLICY resident_profile_update ON residents FOR UPDATE USING(app.own_resident(id)) WITH CHECK(app.own_resident(id));
CREATE POLICY resident_documents ON resident_document_files FOR SELECT USING(app.own_resident(resident_id));
CREATE POLICY resident_vehicles ON vehicles FOR SELECT USING(app.own_resident(resident_id));
CREATE POLICY resident_invoice ON invoices FOR SELECT USING(app.can_view_invoice(id));
CREATE POLICY resident_billed_reading ON manual_meter_readings FOR SELECT USING(app.can_view_reading(id));
CREATE POLICY resident_invoice_lines ON invoice_lines FOR SELECT USING(app.can_view_invoice(invoice_id));
CREATE POLICY payment_read ON payments FOR SELECT USING(app.is_operator() OR app.can_view_invoice(invoice_id));
CREATE POLICY allocation_read ON payment_allocations FOR SELECT USING(app.is_operator() OR app.can_view_invoice(invoice_id));
CREATE POLICY exception_operator ON payment_exceptions FOR SELECT USING(app.is_operator());
CREATE POLICY exception_resolution ON payment_exceptions FOR UPDATE USING(app.is_admin()) WITH CHECK(app.is_admin());
CREATE POLICY resident_ticket_read ON tickets FOR SELECT USING(app.own_resident(reporter_resident_id));
CREATE POLICY resident_ticket_create ON tickets FOR INSERT WITH CHECK(app.own_resident(reporter_resident_id) AND app.has_current_room(room_id));
CREATE POLICY resident_ticket_accept ON tickets FOR UPDATE USING(app.own_resident(reporter_resident_id)) WITH CHECK(app.own_resident(reporter_resident_id));
CREATE POLICY resident_ticket_media_read ON ticket_media FOR SELECT USING(app.can_view_ticket(ticket_id));
CREATE POLICY resident_ticket_media_create ON ticket_media FOR INSERT WITH CHECK(app.can_view_ticket(ticket_id));
CREATE POLICY ticket_log_read ON ticket_work_logs FOR SELECT USING(app.can_view_ticket(ticket_id));
CREATE POLICY notice_read ON notices FOR SELECT USING(app.can_view_notice(id));
CREATE POLICY notice_file_read ON notice_files FOR SELECT USING(app.can_view_notice(notice_id));
CREATE POLICY file_read ON files FOR SELECT USING(app.can_read_file(id) OR (uploaded_by_user_id=app.actor_id() AND purpose NOT IN ('financial_report','residency_export')));
CREATE POLICY file_insert ON files FOR INSERT WITH CHECK(app.is_admin() OR (app.actor_role()='manager' AND purpose NOT IN ('financial_report','residency_export')) OR (app.actor_role()='resident' AND purpose IN ('profile_photo','ticket_image','ticket_video')));
CREATE POLICY file_update ON files FOR UPDATE USING(app.is_admin() OR (uploaded_by_user_id=app.actor_id() AND purpose NOT IN ('financial_report','residency_export'))) WITH CHECK(app.is_admin() OR uploaded_by_user_id=app.actor_id());
CREATE POLICY own_notifications ON notifications FOR SELECT USING(recipient_user_id=app.actor_id() AND app.actor_role() IS NOT NULL);
CREATE POLICY own_notification_read ON notifications FOR UPDATE USING(recipient_user_id=app.actor_id() AND app.actor_role() IS NOT NULL) WITH CHECK(recipient_user_id=app.actor_id());

CREATE VIEW app.invoice_balances WITH (security_invoker=true) AS
 SELECT i.id,i.contract_id,i.invoice_number,i.current_total_vnd,
 coalesce(a.paid_vnd,0)::bigint AS paid_vnd,(i.current_total_vnd-coalesce(a.paid_vnd,0))::bigint AS outstanding_vnd,i.due_on,i.status
 FROM public.invoices i LEFT JOIN (SELECT invoice_id,sum(amount_vnd) AS paid_vnd FROM public.payment_allocations GROUP BY invoice_id) a ON a.invoice_id=i.id;
CREATE VIEW app.room_matrix WITH (security_invoker=true) AS
 SELECT r.id,r.floor_id,r.code,r.display_name,
 CASE WHEN r.operational_status='maintenance' THEN 'maintenance'
 WHEN EXISTS(SELECT 1 FROM public.contracts c WHERE c.room_id=r.id AND c.status IN ('active','expiring','expired','settling') AND c.starts_on<=current_date AND c.ends_on<=current_date+30) THEN 'expiring'
 WHEN EXISTS(SELECT 1 FROM public.contracts c WHERE c.room_id=r.id AND c.status IN ('active','expiring','expired','settling') AND c.starts_on<=current_date) THEN 'occupied'
 WHEN EXISTS(SELECT 1 FROM public.reservations x WHERE x.room_id=r.id AND x.status='confirmed') OR EXISTS(SELECT 1 FROM public.contracts c WHERE c.room_id=r.id AND c.status IN ('active','expiring','expired','settling') AND c.starts_on>current_date) THEN 'reserved'
 ELSE 'vacant' END AS display_status,
 EXISTS(SELECT 1 FROM public.contracts c WHERE c.room_id=r.id AND c.status IN ('active','expiring','expired','settling') AND c.starts_on<=current_date AND c.ends_on<current_date) AS is_contract_overdue
 FROM public.rooms r WHERE app.is_operator() AND r.operational_status<>'inactive';
CREATE FUNCTION app.monthly_financial_report(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'financial reports are admin-only' USING ERRCODE='42501'; END IF;
 IF p_to<p_from THEN RAISE EXCEPTION 'invalid report range'; END IF;
 RETURN jsonb_build_object('from',p_from,'to',p_to,
 'invoicedVnd',coalesce((SELECT sum(current_total_vnd) FROM public.invoices WHERE status NOT IN ('draft','void') AND issued_at>=p_from AND issued_at<p_to+1),0),
 'allocatedCollectionsVnd',coalesce((SELECT sum(amount_vnd) FROM public.payment_allocations WHERE allocated_at>=p_from AND allocated_at<p_to+1),0),
 'receivedVnd',coalesce((SELECT sum(amount_vnd) FROM public.cash_ledger_entries WHERE direction='income' AND occurred_at>=p_from AND occurred_at<p_to+1),0),
 'expenseVnd',coalesce((SELECT sum(amount_vnd) FROM public.cash_ledger_entries WHERE direction='expense' AND occurred_at>=p_from AND occurred_at<p_to+1),0));
END $$;

CREATE FUNCTION app.record_cash_entry(p_direction text,p_amount bigint,p_note text,p_evidence uuid,p_request uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid; old_entry public.cash_ledger_entries;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'manual cash ledger entry is admin-only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO old_entry FROM public.cash_ledger_entries WHERE request_key=p_request;
 IF FOUND THEN
 IF old_entry.direction<>p_direction OR old_entry.amount_vnd<>p_amount OR old_entry.note IS DISTINCT FROM p_note OR old_entry.evidence_file_id IS DISTINCT FROM p_evidence THEN RAISE EXCEPTION 'ledger request key reused'; END IF;
 RETURN old_entry.id; END IF;
 IF p_direction NOT IN ('income','expense') OR p_amount<=0 OR length(btrim(p_note))<3 THEN RAISE EXCEPTION 'invalid ledger entry'; END IF;
 IF p_evidence IS NOT NULL THEN PERFORM app.require_file(p_evidence,'payment_evidence'); END IF;
 INSERT INTO public.cash_ledger_entries(direction,amount_vnd,category,note,evidence_file_id,request_key,recorded_by_user_id)
 VALUES(p_direction,p_amount,'manual',p_note,p_evidence,p_request,app.actor_id()) RETURNING id INTO v_id;
 RETURN v_id;
END $$;

CREATE FUNCTION app.record_ticket_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 INSERT INTO public.ticket_work_logs(ticket_id,actor_user_id,from_status,to_status,note)
 VALUES(NEW.id,app.actor_id(),CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.status END,NEW.status,NULL);
 RETURN NEW;
END $$;
CREATE TRIGGER ticket_history AFTER INSERT OR UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION app.record_ticket_history();
CREATE FUNCTION app.record_notice_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF NEW.status='published' OR (TG_OP='UPDATE' AND OLD.status='published') THEN
 INSERT INTO public.notice_revisions(notice_id,version,content_snapshot,actor_user_id) VALUES(NEW.id,NEW.version,to_jsonb(NEW),app.actor_id());
 END IF; RETURN NEW;
END $$;
CREATE FUNCTION app.guard_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.author_user_id:=app.actor_id();
 ELSE NEW.version:=OLD.version+1; END IF;
 IF NEW.status='published' AND NEW.published_at IS NULL THEN NEW.published_at:=now(); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER notice_guard BEFORE INSERT OR UPDATE ON notices FOR EACH ROW EXECUTE FUNCTION app.guard_notice();
CREATE TRIGGER notice_history AFTER INSERT OR UPDATE ON notices FOR EACH ROW EXECUTE FUNCTION app.record_notice_revision();

CREATE FUNCTION app.audit_success() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_row jsonb; v_id uuid;
BEGIN
 v_row:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
 v_id:=(v_row->>'id')::uuid;
 INSERT INTO public.audit_events(actor_user_id,actor_role,action,target_type,target_id,result,request_id,metadata)
 VALUES(app.actor_id(),app.actor_role(),lower(TG_OP),TG_TABLE_NAME,v_id,'success',coalesce(nullif(current_setting('app.request_id',true),'')::uuid,gen_random_uuid()),'{}');
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['users','contracts','contract_participants','residents','manual_meter_readings','invoices','payments','payment_allocations','cash_ledger_entries','deposit_movements','settlements','tickets','ticket_costs','notices','export_jobs'] LOOP
 EXECUTE format('CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION app.audit_success()',t);
 END LOOP;
END $$;

CREATE FUNCTION app.update_own_display_name(p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF app.actor_role() IS NULL THEN RAISE EXCEPTION 'authenticated active account required' USING ERRCODE='42501'; END IF;
 IF length(btrim(p_name))<1 THEN RAISE EXCEPTION 'display name required'; END IF;
 UPDATE public.users SET display_name=btrim(p_name),updated_at=now() WHERE id=app.actor_id();
END $$;
CREATE FUNCTION app.set_account_status(p_user uuid,p_status account_status) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'account status is admin-only' USING ERRCODE='42501'; END IF;
 UPDATE public.users SET status=p_status,updated_at=now() WHERE id=p_user;
END $$;
CREATE FUNCTION app.guard_exception_resolution() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.id<>OLD.id OR NEW.payment_id<>OLD.payment_id OR NEW.excess_vnd<>OLD.excess_vnd THEN RAISE EXCEPTION 'payment excess identity/amount immutable'; END IF;
 IF OLD.state='resolved' THEN RAISE EXCEPTION 'resolved exception immutable'; END IF;
 IF NEW.state='resolved' THEN
 IF length(btrim(coalesce(NEW.resolution_note,'')))<3 THEN RAISE EXCEPTION 'resolution note required'; END IF;
 NEW.resolved_by_user_id:=app.actor_id();NEW.resolved_at:=now();
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER exception_resolution_guard BEFORE UPDATE ON payment_exceptions FOR EACH ROW EXECUTE FUNCTION app.guard_exception_resolution();
CREATE TRIGGER exception_resolution_audit AFTER UPDATE ON payment_exceptions FOR EACH ROW EXECUTE FUNCTION app.audit_success();

-- No implicit access, particularly to helper functions or credentials.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
COMMIT;
