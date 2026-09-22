# HKDN Database

This directory contains the authoritative PostgreSQL design for the initial release. It complements the logical ERD in [`../.spec/design/06-database-erd.md`](../.spec/design/06-database-erd.md).

## Migration ownership

- The application will use Prisma for ordinary type-safe queries and migration orchestration.
- [`migrations/0001_initial.sql`](migrations/0001_initial.sql) is intentionally SQL-first because Prisma cannot fully express PostgreSQL RLS, partial indexes, exclusion constraints, partitioned telemetry, and transaction-local tenant context.
- Execute migrations only through the deployment pipeline against an empty development database first. Do not apply this initial migration to a populated database.

## Security contract

Every tenant-owned table has a non-null `tenant_id`, RLS enabled and RLS forced. Before accessing tenant data, API and worker transactions must set a verified context:

```sql
begin;
select set_config('app.current_tenant_id', '<verified-tenant-uuid>', true);
-- tenant-scoped work
commit;
```

`app.current_tenant_id()` returns `NULL` when the setting is absent; RLS therefore denies access by default. The application database role must not have `BYPASSRLS`; platform administration requires a separately controlled flow.

The migration revokes implicit `PUBLIC` access. A later deployment/bootstrap step must grant only the needed table, sequence and `app.current_tenant_id()` privileges to dedicated API and worker roles; it must not grant direct access to telemetry partitions.

## UUIDs, files and telemetry

- The migration uses `pgcrypto` UUID defaults for compatibility with standard PostgreSQL images. When the runtime/database baseline is upgraded to support UUIDv7, create a dedicated migration; do not alter existing identifiers.
- `files` contains object-storage metadata only. The bytes remain in S3-compatible storage.
- `meter_telemetry` is range-partitioned by `observed_at`. A default partition is created for safe ingestion; the worker must create future monthly partitions and drop expired partitions according to the retention policy.
