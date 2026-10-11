-- Identity subset of 0001_initial.sql; citext is loaded by the PGlite helper.
CREATE EXTENSION IF NOT EXISTS citext;
CREATE TYPE user_status AS ENUM ('invited','active','suspended','disabled');
CREATE TYPE tenant_status AS ENUM ('trial','active','suspended','closed');
CREATE TYPE membership_status AS ENUM ('invited','active','revoked');
CREATE TABLE public.users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email citext UNIQUE, phone text UNIQUE,
 password_hash text NOT NULL, display_name text NOT NULL, status user_status NOT NULL DEFAULT 'invited',
 email_verified_at timestamptz, phone_verified_at timestamptz, last_login_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(email IS NOT NULL OR phone IS NOT NULL)
);
CREATE TABLE public.tenants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, legal_name text NOT NULL,
 display_name text NOT NULL, status tenant_status NOT NULL DEFAULT 'trial',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
 is_system boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.tenant_memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
 role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
 status membership_status NOT NULL DEFAULT 'invited', created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,user_id)
);
CREATE INDEX tenant_memberships_user_id_idx ON public.tenant_memberships(user_id);
CREATE SCHEMA app;
CREATE FUNCTION app.current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('app.current_tenant_id',true),'')::uuid
$$;
ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_memberships_tenant_isolation ON public.tenant_memberships FOR ALL
 USING(tenant_id=(SELECT app.current_tenant_id())) WITH CHECK(tenant_id=(SELECT app.current_tenant_id()));
CREATE TABLE public.facilities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
 code text NOT NULL, name text NOT NULL, address text NOT NULL, timezone text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
 billing_close_day smallint NOT NULL DEFAULT 1 CHECK(billing_close_day BETWEEN 1 AND 28),
 billing_close_time time NOT NULL DEFAULT '23:59', due_days smallint NOT NULL DEFAULT 5 CHECK(due_days>=0),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,code)
);
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities FORCE ROW LEVEL SECURITY;
CREATE POLICY facilities_tenant_isolation ON public.facilities FOR ALL
 USING(tenant_id=(SELECT app.current_tenant_id())) WITH CHECK(tenant_id=(SELECT app.current_tenant_id()));
