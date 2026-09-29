# HKDN Apartment Management Domain

Shared vocabulary for the apartment-management domain. These terms keep contracts, money and room status unambiguous across the system.

## Current implementation baseline

- **Workspace:** pnpm + Turborepo monorepo gồm `apps/api`, `apps/worker`, `apps/admin`, `apps/resident`, `packages/contracts` và `packages/database`.
- **Runtime:** `docker compose up -d --build` chạy PostgreSQL 16, Redis, Mosquitto, migration runner, NestJS API/Worker, Admin Portal và Resident Portal.
- **Local endpoints:** Admin `http://127.0.0.1:3000`, Resident `http://127.0.0.1:3001`, API `http://127.0.0.1:4000`, Worker health `http://127.0.0.1:4001/health/ready`.
- **Local database:** PostgreSQL chỉ bind tại `127.0.0.1:5432`; database chính là `hkdn_db`, schema `public`. DBeaver phải kết nối database `hkdn_db`, không phải `postgres` hoặc `hkdn_test`.
- **Migrations:** `0001_initial.sql` là physical schema/RLS cố định; `0002_contact_verification_challenge.sql` tạo durable contact-verification challenge và audit trail. Migration runner ghi lịch sử vào `schema_migrations`.
- **Tenant isolation:** mọi truy cập bảng tenant-owned phải dùng `runInTenantTransaction` với `VerifiedTenantContext`. PostgreSQL RLS deny-by-default khi `app.current_tenant_id` không được thiết lập.
- **Quality gates:** `pnpm lint`, `pnpm test`, `pnpm test:integration`, và `pnpm build` hiện đều pass khi có PostgreSQL test database cho integration test.

## Property and occupancy

**Tenant**:
A landlord organization or property operator whose facilities and data are isolated from every other tenant.
_Avoid_: Landlord account, customer account

**Facility**:
One managed building or property site within a tenant, with its own rooms, operating schedule and price configuration.
_Avoid_: Tenant, apartment room

**Room**:
A rentable unit located on one facility floor.
_Avoid_: Facility, contract

**Room operational status**:
The room's physical availability state, such as available or under maintenance. Reservation, occupancy and expiry are derived occupancy conditions, not independently maintained room states.
_Avoid_: Matrix status, lease status

**Resident**:
An identified person with a Resident Portal account who can participate in a rental contract.
_Avoid_: User, tenant

**Contract participant**:
A resident named on a rental contract as its representative or co-resident.
_Avoid_: Resident account, guest

**Primary payer**:
The single contract participant responsible for that contract's invoices and security deposit.
_Avoid_: Co-payer, room owner

**Reservation**:
A time-bound hold of one room backed by a booking deposit before a rental contract is activated.
_Avoid_: Active contract, security deposit

## Metering and billing

**Meter reading**:
A measured electricity or water value taken from a meter, whether automatically or manually.
_Avoid_: Telemetry, invoice snapshot

**Meter snapshot**:
An immutable meter reading frozen for a billing-period close or move-out settlement.
_Avoid_: Latest reading, telemetry

**Telemetry**:
High-frequency operational measurements emitted by a meter, such as power, voltage and cumulative consumption. It is not itself a billable snapshot.
_Avoid_: Meter snapshot, billable reading

**Invoice**:
An issued, immutable request for payment for one contract and billing period, with line values preserved at issuance.
_Avoid_: Payment, cash ledger entry

**Payment**:
Money received through a banking/webhook or authorized manual channel, recorded independently before it is allocated to an invoice.
_Avoid_: Invoice, reconciliation

**Overpayment exception**:
The unallocated excess when one payment exceeds the invoice amount. It remains pending management review and is never automatically converted into credit or a deposit.
_Avoid_: Automatic credit, room balance

**Security deposit**:
Money held against a rental contract to cover authorized settlement obligations; it is not an ordinary invoice payment or an automatic destination for overpayments.
_Avoid_: Booking deposit, credit balance
