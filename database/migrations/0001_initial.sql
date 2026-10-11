-- HKDN initial physical schema.
-- Apply once to an empty PostgreSQL 16+ database using a role allowed to create
-- schemas, extensions, types, tables, policies and indexes.

begin;

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists btree_gist;

create schema if not exists app;

create or replace function app.current_tenant_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.current_tenant_id', true), '')::uuid
$$;

create or replace function app.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create type user_status as enum ('invited', 'active', 'suspended', 'disabled');
create type tenant_status as enum ('trial', 'active', 'suspended', 'closed');
create type membership_status as enum ('invited', 'active', 'revoked');
create type room_operational_status as enum ('available', 'maintenance', 'inactive');
create type reservation_status as enum ('draft', 'confirmed', 'expired', 'cancelled', 'converted');
create type contract_status as enum ('draft', 'pending_deposit', 'active', 'expiring', 'expired', 'settling', 'terminated', 'cancelled');
create type participant_role as enum ('representative', 'co_resident');
create type meter_utility_type as enum ('electricity', 'water');
create type meter_status as enum ('active', 'offline', 'retired');
create type reading_source as enum ('iot', 'manual', 'estimated');
create type snapshot_purpose as enum ('period_close', 'move_out', 'manual_fallback');
create type snapshot_status as enum ('pending', 'succeeded', 'fallback_required', 'failed');
create type tariff_kind as enum ('electricity', 'water');
create type service_billing_basis as enum ('per_room', 'per_resident', 'per_vehicle');
create type billing_period_status as enum ('open', 'closing', 'ready_to_invoice', 'invoiced', 'closed');
create type invoice_batch_status as enum ('queued', 'running', 'completed', 'completed_with_exceptions', 'failed');
create type invoice_status as enum ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void', 'settled');
create type invoice_line_type as enum ('rent', 'electricity', 'water', 'service', 'carried_debt', 'surcharge', 'settlement');
create type surcharge_status as enum ('unbilled', 'billed', 'cancelled');
create type payment_channel as enum ('bank_webhook', 'bank_manual', 'cash');
create type payment_status as enum ('received', 'allocated', 'pending_review', 'reversed');
create type exception_status as enum ('pending', 'resolved', 'cancelled');
create type access_credential_type as enum ('biometric', 'card', 'pin');
create type access_state as enum ('pending', 'active', 'revoked', 'failed');
create type device_command_status as enum ('pending', 'dispatched', 'succeeded', 'retrying', 'dead_letter', 'cancelled');
create type ticket_status as enum ('new', 'assigned', 'in_progress', 'awaiting_acceptance', 'reopened', 'completed', 'cancelled');
create type notice_status as enum ('draft', 'scheduled', 'published', 'withdrawn', 'expired');
create type file_sensitivity as enum ('normal', 'personal', 'restricted');

-- Platform identity. These are intentionally not tenant-owned tables.
create table users (
  id uuid primary key default gen_random_uuid(),
  email citext unique,
  phone text unique,
  password_hash text not null,
  display_name text not null,
  status user_status not null default 'invited',
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

create table refresh_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);
create index refresh_sessions_user_id_idx on refresh_sessions(user_id);

create table tenants (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  legal_name text not null,
  display_name text not null,
  status tenant_status not null default 'trial',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

create table role_permissions (
  role_id uuid not null references roles(id) on delete cascade,
  permission_code text not null,
  primary key (role_id, permission_code)
);

create table tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  user_id uuid not null references users(id) on delete restrict,
  role_id uuid not null references roles(id) on delete restrict,
  status membership_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index tenant_memberships_user_id_idx on tenant_memberships(user_id);

-- Tenant & facilities.
create table facilities (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  code text not null,
  name text not null,
  address text not null,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  billing_close_day smallint not null default 1 check (billing_close_day between 1 and 28),
  billing_close_time time not null default '23:59',
  due_days smallint not null default 5 check (due_days >= 0),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table floors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  name text not null,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facility_id, sort_order)
);
create index floors_tenant_facility_idx on floors(tenant_id, facility_id);

create table rooms (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  floor_id uuid not null references floors(id) on delete restrict,
  code text not null,
  display_name text not null,
  room_type text,
  area_sqm numeric(8,2) check (area_sqm > 0),
  capacity smallint not null default 1 check (capacity > 0),
  power_threshold_w integer check (power_threshold_w > 0),
  operational_status room_operational_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facility_id, code)
);
create index rooms_tenant_facility_status_idx on rooms(tenant_id, facility_id, operational_status);
create index rooms_floor_id_idx on rooms(floor_id);

create table room_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  category text not null,
  name text not null,
  serial_number text,
  quantity integer not null default 1 check (quantity > 0),
  condition_note text,
  lifecycle_status text not null default 'active' check (lifecycle_status in ('active', 'maintenance', 'retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, serial_number)
);
create index room_assets_tenant_room_idx on room_assets(tenant_id, room_id);

create table facility_staff_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  membership_id uuid not null references tenant_memberships(id) on delete restrict,
  responsibility text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (facility_id, membership_id, responsibility)
);
create index facility_staff_assignments_tenant_membership_idx on facility_staff_assignments(tenant_id, membership_id) where active;

create table payment_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  provider_code text not null,
  bank_code text not null,
  account_name text not null,
  encrypted_account_number bytea not null,
  account_number_lookup_hash bytea not null,
  qr_template_config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index payment_accounts_active_facility_idx on payment_accounts(facility_id) where active;

-- Object-storage metadata. Explicit junction tables below prevent polymorphic FKs.
create table files (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  bucket text not null,
  object_key text not null,
  content_type text not null,
  byte_size bigint not null check (byte_size > 0),
  sha256 bytea not null check (octet_length(sha256) = 32),
  sensitivity file_sensitivity not null default 'normal',
  upload_state text not null default 'pending' check (upload_state in ('pending', 'available', 'quarantined', 'deleted')),
  uploaded_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket, object_key)
);
create index files_tenant_sensitivity_idx on files(tenant_id, sensitivity);

-- Resident, reservation and contract lifecycle.
create table residents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  user_id uuid not null references users(id) on delete restrict,
  legal_name text not null,
  date_of_birth date,
  encrypted_national_id bytea not null,
  national_id_lookup_hash bytea not null,
  national_id_key_version smallint not null default 1,
  residency_status text not null default 'active' check (residency_status in ('active', 'inactive', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, national_id_lookup_hash),
  unique (tenant_id, user_id)
);
create index residents_tenant_name_idx on residents(tenant_id, legal_name);

create table resident_identity_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  resident_id uuid not null references residents(id) on delete restrict,
  document_type text not null default 'national_id',
  front_file_id uuid not null references files(id) on delete restrict,
  back_file_id uuid not null references files(id) on delete restrict,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'verified', 'rejected')),
  verified_by_user_id uuid references users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (front_file_id <> back_file_id)
);
create index resident_identity_documents_tenant_resident_idx on resident_identity_documents(tenant_id, resident_id);

create table resident_vehicles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  resident_id uuid not null references residents(id) on delete restrict,
  vehicle_type text not null check (vehicle_type in ('motorcycle', 'car', 'bicycle', 'other')),
  plate_number_encrypted bytea,
  plate_number_lookup_hash bytea,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, plate_number_lookup_hash)
);
create index resident_vehicles_tenant_resident_idx on resident_vehicles(tenant_id, resident_id) where active;

create table reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  representative_resident_id uuid not null references residents(id) on delete restrict,
  expected_check_in_date date not null,
  signing_deadline_at timestamptz not null,
  deposit_amount_vnd bigint not null check (deposit_amount_vnd > 0),
  status reservation_status not null default 'draft',
  confirmed_at timestamptz,
  expires_at timestamptz,
  created_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (signing_deadline_at > created_at)
);
create unique index reservations_active_room_idx on reservations(room_id) where status in ('draft', 'confirmed');
create index reservations_tenant_deadline_idx on reservations(tenant_id, signing_deadline_at) where status = 'confirmed';

create table reservation_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  reservation_id uuid not null references reservations(id) on delete restrict,
  amount_vnd bigint not null check (amount_vnd > 0),
  payment_method payment_channel not null,
  evidence_file_id uuid references files(id) on delete restrict,
  received_at timestamptz not null,
  confirmed_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index reservation_payments_tenant_reservation_idx on reservation_payments(tenant_id, reservation_id);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  reservation_id uuid unique references reservations(id) on delete restrict,
  contract_number text not null,
  starts_on date not null,
  ends_on date not null,
  check_in_at timestamptz,
  check_out_at timestamptz,
  billing_cycle_months smallint not null default 1 check (billing_cycle_months in (1, 3, 6, 12)),
  rent_amount_vnd bigint not null check (rent_amount_vnd >= 0),
  required_deposit_vnd bigint not null check (required_deposit_vnd >= 0),
  status contract_status not null default 'draft',
  activated_at timestamptz,
  terminated_at timestamptz,
  created_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, contract_number),
  check (ends_on > starts_on),
  check (check_out_at is null or check_in_at is null or check_out_at >= check_in_at)
);
alter table contracts add constraint contracts_no_active_room_overlap
  exclude using gist (room_id with =, daterange(starts_on, ends_on, '[)') with &&)
  where (status in ('active', 'expiring', 'expired', 'settling'));
create index contracts_tenant_status_end_idx on contracts(tenant_id, status, ends_on);
create index contracts_room_id_idx on contracts(room_id);

create table contract_participants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  resident_id uuid not null references residents(id) on delete restrict,
  role participant_role not null,
  is_primary_payer boolean not null default false,
  starts_on date not null,
  ends_on date,
  created_at timestamptz not null default now(),
  unique (contract_id, resident_id),
  check (ends_on is null or ends_on >= starts_on)
);
create unique index contract_participants_one_primary_payer_idx on contract_participants(contract_id) where is_primary_payer and ends_on is null;
create index contract_participants_tenant_resident_idx on contract_participants(tenant_id, resident_id) where ends_on is null;

create table contract_vehicles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  resident_vehicle_id uuid not null references resident_vehicles(id) on delete restrict,
  starts_on date not null,
  ends_on date,
  created_at timestamptz not null default now(),
  unique (contract_id, resident_vehicle_id),
  check (ends_on is null or ends_on >= starts_on)
);
create index contract_vehicles_tenant_contract_idx on contract_vehicles(tenant_id, contract_id) where ends_on is null;

create table contract_charges (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  charge_type text not null check (charge_type in ('rent', 'fixed_service')),
  description text not null,
  amount_vnd bigint not null check (amount_vnd >= 0),
  billing_frequency_months smallint not null default 1 check (billing_frequency_months in (1, 3, 6, 12)),
  effective_from date not null,
  effective_to date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from)
);
create index contract_charges_tenant_contract_active_idx on contract_charges(tenant_id, contract_id) where active;

create table contract_deposits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null unique references contracts(id) on delete restrict,
  required_amount_vnd bigint not null check (required_amount_vnd >= 0),
  received_amount_vnd bigint not null default 0 check (received_amount_vnd >= 0),
  applied_amount_vnd bigint not null default 0 check (applied_amount_vnd >= 0),
  refunded_amount_vnd bigint not null default 0 check (refunded_amount_vnd >= 0),
  status text not null default 'pending' check (status in ('pending', 'held', 'settled', 'refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (applied_amount_vnd + refunded_amount_vnd <= received_amount_vnd)
);

create table handovers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  direction text not null check (direction in ('check_in', 'check_out')),
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'void')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contract_id, direction)
);

create table handover_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  handover_id uuid not null references handovers(id) on delete restrict,
  room_asset_id uuid references room_assets(id) on delete set null,
  asset_name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  condition_note text,
  created_at timestamptz not null default now()
);
create index handover_items_tenant_handover_idx on handover_items(tenant_id, handover_id);

create table handover_item_files (
  tenant_id uuid not null references tenants(id) on delete restrict,
  handover_item_id uuid not null references handover_items(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  primary key (handover_item_id, file_id)
);
create index handover_item_files_tenant_item_idx on handover_item_files(tenant_id, handover_item_id);

create table contract_files (
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  document_type text not null check (document_type in ('contract_pdf', 'signed_contract', 'other')),
  created_at timestamptz not null default now(),
  primary key (contract_id, file_id)
);
create index contract_files_tenant_contract_idx on contract_files(tenant_id, contract_id);

create table move_out_settlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null unique references contracts(id) on delete restrict,
  deposit_applied_vnd bigint not null default 0 check (deposit_applied_vnd >= 0),
  damage_charge_vnd bigint not null default 0 check (damage_charge_vnd >= 0),
  unpaid_invoice_vnd bigint not null default 0 check (unpaid_invoice_vnd >= 0),
  refund_vnd bigint not null default 0 check (refund_vnd >= 0),
  amount_due_vnd bigint not null default 0 check (amount_due_vnd >= 0),
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'settled', 'cancelled')),
  confirmed_by_user_id uuid references users(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not (refund_vnd > 0 and amount_due_vnd > 0))
);

-- Metering and billing configuration.
create table meters (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  utility_type meter_utility_type not null,
  provider_code text,
  provider_device_id text,
  serial_number text,
  measurement_unit text not null default 'kwh',
  status meter_status not null default 'active',
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_code, provider_device_id)
);
create unique index meters_active_room_utility_idx on meters(room_id, utility_type) where status = 'active';
create index meters_tenant_last_seen_idx on meters(tenant_id, last_seen_at) where status = 'active';

create table meter_readings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_id uuid not null references meters(id) on delete restrict,
  value numeric(16,3) not null check (value >= 0),
  read_at timestamptz not null,
  source reading_source not null,
  quality_status text not null default 'accepted' check (quality_status in ('accepted', 'rejected', 'estimated')),
  captured_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (meter_id, read_at, source)
);
create index meter_readings_tenant_meter_time_idx on meter_readings(tenant_id, meter_id, read_at desc);

create table meter_reading_files (
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_reading_id uuid not null references meter_readings(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  primary key (meter_reading_id, file_id)
);
create index meter_reading_files_tenant_reading_idx on meter_reading_files(tenant_id, meter_reading_id);

create table billing_periods (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  due_at timestamptz not null,
  status billing_period_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facility_id, starts_at),
  check (ends_at > starts_at),
  check (due_at >= ends_at)
);
create index billing_periods_tenant_facility_status_idx on billing_periods(tenant_id, facility_id, status);

create table meter_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_id uuid not null references meters(id) on delete restrict,
  billing_period_id uuid references billing_periods(id) on delete restrict,
  purpose snapshot_purpose not null,
  meter_reading_id uuid references meter_readings(id) on delete restrict,
  value numeric(16,3),
  frozen_at timestamptz,
  status snapshot_status not null default 'pending',
  created_at timestamptz not null default now(),
  check ((status = 'succeeded' and value is not null and frozen_at is not null) or status <> 'succeeded'),
  check ((purpose = 'move_out') or billing_period_id is not null)
);
create unique index meter_snapshots_final_scope_idx on meter_snapshots(meter_id, billing_period_id, purpose)
  where status = 'succeeded' and purpose <> 'move_out';
create index meter_snapshots_tenant_period_idx on meter_snapshots(tenant_id, billing_period_id, status);

create table meter_snapshot_attempts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_snapshot_id uuid not null references meter_snapshots(id) on delete restrict,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  result text not null check (result in ('pending', 'succeeded', 'timeout', 'offline', 'failed')),
  provider_response jsonb,
  error_code text
);
create index meter_snapshot_attempts_tenant_snapshot_idx on meter_snapshot_attempts(tenant_id, meter_snapshot_id, requested_at desc);

create table move_out_settlement_snapshots (
  tenant_id uuid not null references tenants(id) on delete restrict,
  move_out_settlement_id uuid not null references move_out_settlements(id) on delete restrict,
  meter_snapshot_id uuid not null references meter_snapshots(id) on delete restrict,
  primary key (move_out_settlement_id, meter_snapshot_id)
);
create index move_out_settlement_snapshots_tenant_settlement_idx on move_out_settlement_snapshots(tenant_id, move_out_settlement_id);

create table energy_alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  meter_id uuid not null references meters(id) on delete restrict,
  alert_type text not null check (alert_type in ('overload', 'offline')),
  observed_at timestamptz not null,
  threshold_value numeric(16,3),
  observed_value numeric(16,3),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index energy_alerts_tenant_open_idx on energy_alerts(tenant_id, observed_at desc) where status in ('open', 'acknowledged');

create table meter_telemetry (
  id bigint generated always as identity,
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_id uuid not null references meters(id) on delete restrict,
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  provider_sequence bigint,
  voltage_v numeric(10,3),
  current_a numeric(10,3),
  power_w numeric(12,3),
  cumulative_kwh numeric(16,3),
  primary key (observed_at, id),
  unique (meter_id, observed_at, provider_sequence)
) partition by range (observed_at);
create table meter_telemetry_default partition of meter_telemetry default;
create index meter_telemetry_meter_time_idx on meter_telemetry(meter_id, observed_at desc);
create index meter_telemetry_tenant_time_idx on meter_telemetry(tenant_id, observed_at desc);

create table energy_rollups (
  tenant_id uuid not null references tenants(id) on delete restrict,
  meter_id uuid not null references meters(id) on delete restrict,
  bucket_start timestamptz not null,
  granularity text not null check (granularity in ('hour', 'day')),
  consumption_kwh numeric(16,3) not null default 0,
  peak_power_w numeric(12,3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (meter_id, bucket_start, granularity)
);
create index energy_rollups_tenant_bucket_idx on energy_rollups(tenant_id, bucket_start desc);

create table tariff_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  kind tariff_kind not null,
  name text not null,
  effective_from date not null,
  effective_to date,
  vat_basis_points integer not null default 0 check (vat_basis_points between 0 and 10000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from)
);
alter table tariff_plans add constraint tariff_plans_no_overlap
  exclude using gist (facility_id with =, kind with =, daterange(effective_from, coalesce(effective_to, 'infinity'::date), '[]') with &&)
  where (active);

create table tariff_tiers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  tariff_plan_id uuid not null references tariff_plans(id) on delete restrict,
  sequence smallint not null check (sequence > 0),
  consumption_from numeric(16,3) not null check (consumption_from >= 0),
  consumption_to numeric(16,3),
  unit_price_vnd bigint not null check (unit_price_vnd >= 0),
  created_at timestamptz not null default now(),
  unique (tariff_plan_id, sequence),
  check (consumption_to is null or consumption_to > consumption_from)
);
create index tariff_tiers_tenant_plan_idx on tariff_tiers(tenant_id, tariff_plan_id, sequence);

create table service_catalogs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  code text not null,
  name text not null,
  billing_basis service_billing_basis not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facility_id, code)
);

create table service_rates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  service_catalog_id uuid not null references service_catalogs(id) on delete restrict,
  effective_from date not null,
  effective_to date,
  unit_amount_vnd bigint not null check (unit_amount_vnd >= 0),
  vat_basis_points integer not null default 0 check (vat_basis_points between 0 and 10000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from)
);
alter table service_rates add constraint service_rates_no_overlap
  exclude using gist (service_catalog_id with =, daterange(effective_from, coalesce(effective_to, 'infinity'::date), '[]') with &&)
  where (active);

create table contract_services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  service_catalog_id uuid not null references service_catalogs(id) on delete restrict,
  effective_from date not null,
  effective_to date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contract_id, service_catalog_id),
  check (effective_to is null or effective_to >= effective_from)
);
create index contract_services_tenant_contract_idx on contract_services(tenant_id, contract_id) where active;

-- Invoice and payment records.
create table invoice_batches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  billing_period_id uuid not null references billing_periods(id) on delete restrict,
  status invoice_batch_status not null default 'queued',
  requested_by_user_id uuid references users(id) on delete set null,
  eligible_count integer not null default 0 check (eligible_count >= 0),
  pending_meter_count integer not null default 0 check (pending_meter_count >= 0),
  started_at timestamptz,
  completed_at timestamptz,
  error_summary text,
  created_at timestamptz not null default now()
);
create index invoice_batches_tenant_period_idx on invoice_batches(tenant_id, billing_period_id, created_at desc);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  billing_period_id uuid not null references billing_periods(id) on delete restrict,
  invoice_batch_id uuid references invoice_batches(id) on delete restrict,
  payment_account_id uuid references payment_accounts(id) on delete restrict,
  invoice_number text not null,
  issued_at timestamptz,
  due_at timestamptz not null,
  currency_code text not null default 'VND' check (currency_code = 'VND'),
  subtotal_vnd bigint not null default 0 check (subtotal_vnd >= 0),
  tax_vnd bigint not null default 0 check (tax_vnd >= 0),
  total_vnd bigint not null default 0 check (total_vnd >= 0),
  paid_vnd bigint not null default 0 check (paid_vnd >= 0),
  outstanding_vnd bigint not null default 0 check (outstanding_vnd >= 0),
  status invoice_status not null default 'draft',
  vietqr_reference text not null unique,
  vietqr_payload text,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, invoice_number),
  unique (contract_id, billing_period_id),
  check (total_vnd = subtotal_vnd + tax_vnd),
  check (outstanding_vnd = total_vnd - paid_vnd)
);
create index invoices_tenant_status_due_idx on invoices(tenant_id, status, due_at) where status in ('issued', 'partially_paid', 'overdue');
create index invoices_tenant_facility_issued_idx on invoices(tenant_id, facility_id, issued_at desc);

create table invoice_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  invoice_id uuid not null references invoices(id) on delete restrict,
  line_type invoice_line_type not null,
  description text not null,
  quantity numeric(16,3) not null check (quantity >= 0),
  unit_price_vnd bigint not null check (unit_price_vnd >= 0),
  amount_vnd bigint not null check (amount_vnd >= 0),
  source_type text,
  source_id uuid,
  pricing_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (amount_vnd = round(quantity * unit_price_vnd)::bigint)
);
create index invoice_lines_tenant_invoice_idx on invoice_lines(tenant_id, invoice_id);

create table invoice_files (
  tenant_id uuid not null references tenants(id) on delete restrict,
  invoice_id uuid not null references invoices(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  document_type text not null default 'invoice_pdf' check (document_type in ('invoice_pdf', 'other')),
  created_at timestamptz not null default now(),
  primary key (invoice_id, file_id)
);
create index invoice_files_tenant_invoice_idx on invoice_files(tenant_id, invoice_id);

create table surcharges (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_id uuid not null references contracts(id) on delete restrict,
  source_type text not null,
  source_id uuid,
  description text not null,
  amount_vnd bigint not null check (amount_vnd > 0),
  status surcharge_status not null default 'unbilled',
  invoice_id uuid references invoices(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'billed') = (invoice_id is not null))
);
create index surcharges_tenant_contract_unbilled_idx on surcharges(tenant_id, contract_id) where status = 'unbilled';

create table payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  provider_code text not null,
  provider_event_id text not null,
  provider_transaction_id text,
  signature_valid boolean not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null default 'received' check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  sanitized_payload jsonb not null,
  unique (provider_code, provider_event_id)
);
create index payment_webhook_events_tenant_status_idx on payment_webhook_events(tenant_id, processing_status, received_at);

create table payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  invoice_id uuid references invoices(id) on delete restrict,
  webhook_event_id uuid unique references payment_webhook_events(id) on delete restrict,
  provider_code text,
  provider_transaction_id text,
  channel payment_channel not null,
  amount_vnd bigint not null check (amount_vnd > 0),
  received_at timestamptz not null,
  payer_reference text,
  status payment_status not null default 'received',
  evidence_file_id uuid references files(id) on delete restrict,
  recorded_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index payments_tenant_invoice_idx on payments(tenant_id, invoice_id, received_at desc);
create unique index payments_provider_transaction_idx on payments(provider_code, provider_transaction_id)
  where provider_code is not null and provider_transaction_id is not null;

create table payment_allocations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  payment_id uuid not null unique references payments(id) on delete restrict,
  invoice_id uuid not null references invoices(id) on delete restrict,
  allocated_amount_vnd bigint not null check (allocated_amount_vnd > 0),
  allocated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index payment_allocations_tenant_invoice_idx on payment_allocations(tenant_id, invoice_id);

create table payment_exceptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  payment_id uuid not null unique references payments(id) on delete restrict,
  invoice_id uuid not null references invoices(id) on delete restrict,
  exception_type text not null check (exception_type in ('overpayment', 'unmatched')),
  amount_vnd bigint not null check (amount_vnd > 0),
  status exception_status not null default 'pending',
  resolution_note text,
  resolved_by_user_id uuid references users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'resolved') = (resolved_at is not null))
);
create index payment_exceptions_tenant_pending_idx on payment_exceptions(tenant_id, created_at) where status = 'pending';

create table cash_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  direction text not null check (direction in ('income', 'expense')),
  category text not null,
  amount_vnd bigint not null check (amount_vnd > 0),
  occurred_at timestamptz not null,
  source_type text,
  source_id uuid,
  counterparty_name text,
  note text,
  created_by_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index cash_ledger_entries_tenant_facility_time_idx on cash_ledger_entries(tenant_id, facility_id, occurred_at desc);

-- Access control.
create table access_devices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  provider_code text not null,
  provider_device_id text not null,
  name text not null,
  location text,
  connectivity_status text not null default 'unknown' check (connectivity_status in ('online', 'offline', 'unknown')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_code, provider_device_id)
);

create table access_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  resident_id uuid not null references residents(id) on delete restrict,
  credential_type access_credential_type not null,
  provider_subject_reference text not null,
  encrypted_metadata bytea,
  key_version smallint,
  state access_state not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, credential_type, provider_subject_reference)
);
create index access_credentials_tenant_resident_idx on access_credentials(tenant_id, resident_id);

create table access_entitlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  contract_participant_id uuid not null references contract_participants(id) on delete restrict,
  access_credential_id uuid not null references access_credentials(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  effective_from timestamptz not null,
  effective_to timestamptz,
  state access_state not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contract_participant_id, access_credential_id, facility_id),
  check (effective_to is null or effective_to >= effective_from)
);
create index access_entitlements_tenant_state_idx on access_entitlements(tenant_id, state) where state in ('pending', 'active');

create table device_commands (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  access_device_id uuid not null references access_devices(id) on delete restrict,
  access_entitlement_id uuid references access_entitlements(id) on delete restrict,
  command_type text not null check (command_type in ('grant', 'revoke')),
  priority smallint not null default 50 check (priority between 1 and 100),
  idempotency_key text not null unique,
  status device_command_status not null default 'pending',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz,
  last_error text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index device_commands_dispatch_idx on device_commands(priority asc, next_attempt_at asc, created_at asc) where status in ('pending', 'retrying');

create table access_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references tenants(id) on delete restrict,
  access_device_id uuid not null references access_devices(id) on delete restrict,
  provider_event_id text not null,
  observed_at timestamptz not null,
  result text not null check (result in ('granted', 'denied')),
  provider_subject_reference text,
  resident_id uuid references residents(id) on delete set null,
  room_id uuid references rooms(id) on delete set null,
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (access_device_id, provider_event_id)
);
create index access_events_tenant_time_idx on access_events(tenant_id, observed_at desc);
create index access_events_denied_idx on access_events(access_device_id, observed_at desc) where result = 'denied';

create table security_alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  access_device_id uuid references access_devices(id) on delete restrict,
  access_event_id bigint references access_events(id) on delete restrict,
  alert_type text not null check (alert_type in ('repeated_denial', 'restricted_hour_access', 'pending_revocation')),
  severity text not null check (severity in ('warning', 'critical')),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  triggered_at timestamptz not null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index security_alerts_tenant_open_idx on security_alerts(tenant_id, triggered_at desc) where status in ('open', 'acknowledged');

-- Maintenance and communication.
create table ticket_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  name text not null,
  default_urgency text not null default 'normal' check (default_urgency in ('low', 'normal', 'high', 'emergency')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  facility_id uuid not null references facilities(id) on delete restrict,
  room_id uuid not null references rooms(id) on delete restrict,
  reporter_resident_id uuid not null references residents(id) on delete restrict,
  category_id uuid not null references ticket_categories(id) on delete restrict,
  assigned_membership_id uuid references tenant_memberships(id) on delete set null,
  urgency text not null check (urgency in ('low', 'normal', 'high', 'emergency')),
  status ticket_status not null default 'new',
  description text not null,
  resident_rating smallint check (resident_rating between 1 and 5),
  resident_feedback text,
  completed_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_tenant_facility_status_idx on tickets(tenant_id, facility_id, status, created_at desc);
create index tickets_assignee_open_idx on tickets(assigned_membership_id, created_at desc) where status in ('assigned', 'in_progress', 'awaiting_acceptance');

create table ticket_media (
  tenant_id uuid not null references tenants(id) on delete restrict,
  ticket_id uuid not null references tickets(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  media_kind text not null check (media_kind in ('image', 'video')),
  sort_order smallint not null default 1 check (sort_order > 0),
  created_at timestamptz not null default now(),
  primary key (ticket_id, file_id)
);
create index ticket_media_tenant_ticket_idx on ticket_media(tenant_id, ticket_id, sort_order);
create unique index ticket_media_one_video_idx on ticket_media(ticket_id) where media_kind = 'video';

create table ticket_work_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  ticket_id uuid not null references tickets(id) on delete restrict,
  actor_user_id uuid references users(id) on delete set null,
  from_status ticket_status,
  to_status ticket_status not null,
  note text,
  created_at timestamptz not null default now()
);
create index ticket_work_logs_tenant_ticket_idx on ticket_work_logs(tenant_id, ticket_id, created_at);

create table ticket_costs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  ticket_id uuid not null references tickets(id) on delete restrict,
  responsibility text not null check (responsibility in ('building', 'resident')),
  amount_vnd bigint not null check (amount_vnd > 0),
  evidence_file_id uuid references files(id) on delete restrict,
  surcharge_id uuid unique references surcharges(id) on delete restrict,
  cash_ledger_entry_id uuid unique references cash_ledger_entries(id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((responsibility = 'resident' and surcharge_id is not null and cash_ledger_entry_id is null)
      or (responsibility = 'building' and cash_ledger_entry_id is not null and surcharge_id is null))
);
create index ticket_costs_tenant_ticket_idx on ticket_costs(tenant_id, ticket_id);

create table maintenance_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  room_asset_id uuid not null references room_assets(id) on delete restrict,
  frequency_months smallint not null check (frequency_months > 0),
  last_completed_on date,
  next_due_on date not null,
  responsible_membership_id uuid references tenant_memberships(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index maintenance_plans_tenant_due_idx on maintenance_plans(tenant_id, next_due_on) where active;

create table maintenance_executions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  maintenance_plan_id uuid not null references maintenance_plans(id) on delete restrict,
  performed_on date not null,
  performed_by_user_id uuid references users(id) on delete set null,
  result_note text,
  cost_vnd bigint not null default 0 check (cost_vnd >= 0),
  cash_ledger_entry_id uuid unique references cash_ledger_entries(id) on delete restrict,
  next_due_on date not null,
  created_at timestamptz not null default now()
);
create index maintenance_executions_tenant_plan_idx on maintenance_executions(tenant_id, maintenance_plan_id, performed_on desc);

create table notices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  author_user_id uuid not null references users(id) on delete restrict,
  title text not null,
  body text not null,
  importance text not null default 'normal' check (importance in ('normal', 'emergency')),
  status notice_status not null default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or published_at is null or expires_at > published_at)
);
create index notices_tenant_published_idx on notices(tenant_id, published_at desc) where status = 'published';

create table notice_targets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  notice_id uuid not null references notices(id) on delete restrict,
  facility_id uuid references facilities(id) on delete restrict,
  target_type text not null check (target_type in ('tenant', 'facility')),
  created_at timestamptz not null default now(),
  check ((target_type = 'tenant' and facility_id is null) or (target_type = 'facility' and facility_id is not null)),
  unique nulls not distinct (notice_id, facility_id)
);
create index notice_targets_tenant_facility_idx on notice_targets(tenant_id, facility_id);

create table notice_files (
  tenant_id uuid not null references tenants(id) on delete restrict,
  notice_id uuid not null references notices(id) on delete restrict,
  file_id uuid not null references files(id) on delete restrict,
  primary key (notice_id, file_id)
);
create index notice_files_tenant_notice_idx on notice_files(tenant_id, notice_id);

create table notice_deliveries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  notice_id uuid not null references notices(id) on delete restrict,
  recipient_user_id uuid not null references users(id) on delete restrict,
  channel text not null check (channel in ('in_app', 'push', 'email', 'zns')),
  queued_at timestamptz not null default now(),
  sent_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  failure_reason text,
  unique (notice_id, recipient_user_id, channel)
);
create index notice_deliveries_tenant_recipient_idx on notice_deliveries(tenant_id, recipient_user_id, queued_at desc);

create table notification_preferences (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  user_id uuid not null references users(id) on delete restrict,
  channel text not null check (channel in ('push', 'email', 'zns')),
  category text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id, channel, category)
);

-- Immutable integration and audit records.
create table audit_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references tenants(id) on delete restrict,
  actor_user_id uuid references users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  result text not null check (result in ('succeeded', 'denied', 'failed')),
  request_id uuid,
  correlation_id uuid,
  ip_address inet,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index audit_events_tenant_time_idx on audit_events(tenant_id, occurred_at desc);
create index audit_events_target_idx on audit_events(tenant_id, target_type, target_id, occurred_at desc);

create table outbox_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  aggregate_type text not null,
  aggregate_id uuid not null,
  event_type text not null,
  payload jsonb not null,
  occurred_at timestamptz not null default now(),
  published_at timestamptz,
  failed_at timestamptz,
  publish_attempts integer not null default 0 check (publish_attempts >= 0),
  last_error text
);
create index outbox_events_unpublished_idx on outbox_events(occurred_at) where published_at is null;

create table integration_receipts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete restrict,
  provider_code text not null,
  direction text not null check (direction in ('inbound', 'outbound')),
  external_id text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null check (processing_status in ('received', 'processed', 'failed', 'ignored')),
  metadata jsonb not null default '{}'::jsonb,
  unique (provider_code, direction, external_id)
);

-- Keep updated_at database-owned for mutable records.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'users', 'tenants', 'tenant_memberships', 'facilities', 'floors', 'rooms', 'room_assets',
    'payment_accounts', 'residents', 'resident_vehicles', 'reservations', 'contracts',
    'contract_charges', 'contract_deposits', 'handovers', 'move_out_settlements', 'meters', 'billing_periods',
    'energy_rollups', 'tariff_plans', 'service_catalogs', 'service_rates', 'contract_services',
    'invoices', 'access_devices', 'access_credentials', 'access_entitlements', 'device_commands',
    'tickets', 'maintenance_plans', 'notices', 'notification_preferences'
  ] loop
    execute format('create trigger %I before update on %I for each row execute function app.touch_updated_at()', table_name || '_touch_updated_at', table_name);
  end loop;
end $$;

-- RLS is deny-by-default when a verified transaction tenant context is absent.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'tenant_memberships', 'facilities', 'floors', 'rooms', 'room_assets', 'facility_staff_assignments',
    'payment_accounts', 'files', 'residents', 'resident_identity_documents', 'resident_vehicles',
    'reservations', 'reservation_payments', 'contracts', 'contract_participants', 'contract_vehicles',
    'contract_charges', 'contract_deposits', 'handovers', 'handover_items', 'handover_item_files', 'contract_files', 'move_out_settlements', 'meters', 'meter_readings', 'meter_reading_files',
    'billing_periods', 'meter_snapshots', 'meter_snapshot_attempts', 'move_out_settlement_snapshots', 'energy_alerts', 'meter_telemetry',
    'energy_rollups', 'tariff_plans', 'tariff_tiers', 'service_catalogs', 'service_rates',
    'contract_services', 'invoice_batches', 'invoices', 'invoice_lines', 'invoice_files', 'surcharges',
    'payment_webhook_events', 'payments', 'payment_allocations', 'payment_exceptions',
    'cash_ledger_entries', 'access_devices', 'access_credentials', 'access_entitlements',
    'device_commands', 'access_events', 'security_alerts', 'ticket_categories', 'tickets', 'ticket_media',
    'ticket_work_logs', 'ticket_costs', 'maintenance_plans', 'maintenance_executions', 'notices', 'notice_files',
    'notice_targets', 'notice_deliveries', 'notification_preferences', 'audit_events',
    'outbox_events', 'integration_receipts'
  ] loop
    execute format('alter table %I enable row level security', table_name);
    execute format('alter table %I force row level security', table_name);
    execute format(
      'create policy %I on %I for all using (tenant_id = (select app.current_tenant_id())) with check (tenant_id = (select app.current_tenant_id()))',
      table_name || '_tenant_isolation', table_name
    );
  end loop;
end $$;

-- No application or anonymous role receives implicit table/function access.
-- Deployment grants the least required privileges to the dedicated API/worker roles.
revoke all on all tables in schema public from public;
revoke all on all sequences in schema public from public;
revoke all on all functions in schema app from public;

commit;
