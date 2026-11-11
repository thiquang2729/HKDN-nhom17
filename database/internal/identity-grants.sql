-- Private Identity pool ONLY, separate from public API business connection.
-- Deployer provisions this role with its own secret. It is not a product/business role.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='hkdn_internal_identity' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication)
 THEN RAISE EXCEPTION 'Provision restricted hkdn_internal_identity first'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND relowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_identity'))
 THEN RAISE EXCEPTION 'Identity pool must not own tables'; END IF;
 IF pg_has_role('hkdn_internal_runtime','hkdn_internal_identity','MEMBER') OR pg_has_role('hkdn_internal_identity','hkdn_internal_runtime','MEMBER')
 THEN RAISE EXCEPTION 'Identity and business pool roles must not inherit each other'; END IF;
END $$;
GRANT USAGE ON SCHEMA public,app TO hkdn_internal_identity;
GRANT SELECT (id,role,status,email,phone,display_name,password_hash,email_verified_at,phone_verified_at,created_at,updated_at) ON public.users TO hkdn_internal_identity;
GRANT UPDATE (email,phone,password_hash,email_verified_at,phone_verified_at,updated_at) ON public.users TO hkdn_internal_identity;
GRANT SELECT,INSERT,UPDATE ON public.refresh_sessions,public.contact_verification_challenges TO hkdn_internal_identity;
-- No role/status update, account creation, business-table DML, or app command grants.
-- Verification code/password checks and session/challenge binding are Identity-service responsibilities.
