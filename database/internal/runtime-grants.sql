-- Run by the database owner after 0001_internal.sql.
-- A deployer creates hkdn_internal_runtime with its own credentials; no password is seeded.
-- Runtime MUST NOT own tables/functions and MUST be NOSUPERUSER NOBYPASSRLS.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='hkdn_internal_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication)
 THEN RAISE EXCEPTION 'Create a dedicated NOSUPERUSER NOBYPASSRLS runtime role first'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND relowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_runtime'))
 THEN RAISE EXCEPTION 'Runtime must not own application tables'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='app'::regnamespace AND proowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_runtime'))
 OR EXISTS(SELECT 1 FROM pg_namespace WHERE nspname IN ('app','public') AND nspowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_runtime'))
 THEN RAISE EXCEPTION 'Runtime must not own helper functions or schemas'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND pg_has_role((SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_runtime'),relowner,'MEMBER'))
 THEN RAISE EXCEPTION 'Runtime must not inherit object-owner roles'; END IF;
END $$;
GRANT USAGE ON SCHEMA public,app TO hkdn_internal_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO hkdn_internal_runtime;
GRANT SELECT ON app.account_directory,app.ticket_assignees,app.invoice_balances,app.room_matrix TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.property_settings TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.floors TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.rooms TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.files TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.residents TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.resident_document_files TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.vehicles TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.reservations TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.contracts TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.contract_participants TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.contract_document_files TO hkdn_internal_runtime;
GRANT SELECT ON public.deposit_movements TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.settlements TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.billing_periods TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.manual_meter_readings TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.tariff_plans TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.tariff_tiers TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.services TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.service_rates TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.contract_services TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.invoice_batches TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.invoices TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.invoice_lines TO hkdn_internal_runtime;
GRANT SELECT ON public.payments TO hkdn_internal_runtime;
GRANT SELECT ON public.payment_allocations TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.payment_exceptions TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ticket_categories TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.tickets TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ticket_media TO hkdn_internal_runtime;
GRANT SELECT ON public.ticket_work_logs TO hkdn_internal_runtime;
GRANT SELECT ON public.ticket_costs TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.surcharges TO hkdn_internal_runtime;
GRANT SELECT ON public.cash_ledger_entries TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notices TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notice_recipients TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notice_files TO hkdn_internal_runtime;
GRANT SELECT ON public.notice_revisions TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notifications TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.export_jobs TO hkdn_internal_runtime;
GRANT SELECT ON public.audit_events TO hkdn_internal_runtime;
GRANT SELECT ON public.outbox_events TO hkdn_internal_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.settlement_readings TO hkdn_internal_runtime;
REVOKE INSERT,DELETE ON public.notifications FROM hkdn_internal_runtime;
REVOKE INSERT,DELETE ON public.payment_exceptions FROM hkdn_internal_runtime;
