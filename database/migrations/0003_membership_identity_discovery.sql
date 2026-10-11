-- Apply through the authoritative deployment migration runner before starting API.
-- Identity discovery precedes tenant selection. The application supplies a verified
-- canonical user ID as transaction-local context, never a caller-provided ID.
begin;

-- The runner records its ledger after this transaction commits. A crash in that
-- gap must allow a safe retry; replace only our own policy, atomically.
drop policy if exists tenant_memberships_identity_discovery on public.tenant_memberships;
create policy tenant_memberships_identity_discovery
  on public.tenant_memberships
  for select
  using (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);

-- Existing tenant-isolation policy, FORCE RLS and all write checks stay intact.
-- This policy grants neither table privileges nor access to other tenant tables.
commit;
