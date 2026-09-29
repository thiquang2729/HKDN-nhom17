-- Identity & Access: durable, non-tenant verification challenges.
-- `contact` is stored for delivery/verification; verification codes are never stored.
begin;

create type contact_verification_channel as enum ('email', 'sms');
create type contact_verification_audit_action as enum ('requested', 'attempted', 'verified', 'expired', 'rate_limited');

create table contact_verification_challenges (
  id uuid primary key default gen_random_uuid(),
  contact text not null,
  channel contact_verification_channel not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  failed_attempt_count smallint not null default 0 check (failed_attempt_count >= 0),
  max_attempts smallint not null default 5 check (max_attempts between 1 and 10),
  requested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (used_at is null or used_at >= created_at)
);

create index contact_verification_challenges_active_contact_idx
  on contact_verification_challenges (contact, channel, created_at desc)
  where used_at is null;

create table contact_verification_challenge_audit_events (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid references contact_verification_challenges(id) on delete set null,
  contact text not null,
  channel contact_verification_channel not null,
  action contact_verification_audit_action not null,
  occurred_at timestamptz not null default now(),
  request_fingerprint_hash text,
  metadata jsonb not null default '{}'::jsonb
);

create index contact_verification_challenge_audit_contact_idx
  on contact_verification_challenge_audit_events (contact, channel, occurred_at desc);

-- These are platform Identity tables: registration precedes tenant membership,
-- therefore tenant RLS must not be attached. Access is granted explicitly by
-- the deployment role bootstrap, like users and refresh_sessions.
revoke all on contact_verification_challenges, contact_verification_challenge_audit_events from public;

commit;
