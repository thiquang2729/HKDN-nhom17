# Handoff — Tiến độ & Bàn giao tích hợp (HKDN)

Tài liệu này ghi nhận các phần đã hoàn thành theo quy tắc bàn giao trong `docs/TWO_DEVELOPER_PLAN.md` (endpoint/DTO/event, trạng thái dữ liệu, test đã chạy, dependency còn thiếu và bước tích hợp tiếp theo).

---

## 2026-11-24 — Bên B (Nhánh `thi`): Đồng bộ `/api/v1`, cập nhật phân công 2 người, xây Database & Backend API modular

### 1. Tài liệu & Quy ước đã cập nhật
- **`docs/TWO_DEVELOPER_PLAN.md`**: Viết lại theo phân công mới:
  - **Bên A**: Phòng, Cư dân, Đặt cọc giữ phòng, Hợp đồng, Quyết toán trả phòng, Quản trị hệ thống (Người dùng, Cấu hình cơ sở, Files, Nhật ký, Xuất cư trú) + Resident (Tài khoản, Hợp đồng).
  - **Bên B**: Điện nước, Cấu hình đơn giá & dịch vụ, Hóa đơn/PDF, Thu tiền, Công nợ, Yêu cầu sửa chữa (Ticket), Thông báo tòa nhà, **Thu chi (Sổ quỹ) và Báo cáo tháng** (`FR.07.1.1`) + Resident (Hóa đơn, Ticket, Bảng tin).
  - Chốt 4 điểm nối chính giữa A và B cùng stack **MySQL + Prisma + `/api/v1` modular monolith**.
- **Đồng bộ `/api/v2` → `/api/v1`** toàn repo:
  - `.spec/api/openapi.yaml`, `packages/api-client/src/index.ts`, `apps/api/src/app.ts`, `apps/api/src/app.test.ts`
  - `docs/PROJECT_STRUCTURE.md`, `docs/CONTEXT.md`, `.spec/design/01-architecture-decisions.md`, `.spec/design/07-api-architecture.md`, `verification/PROJECT_BOOTSTRAP.md`, `TAI_LIEU_TONG_HOP.md`
  - Các chuỗi thông báo mock trong `apps/web/src/features/admin/**`.

### 2. Database & Migration (MySQL + Prisma)
- **Schema:** `database/schema.prisma`
- **Migration mới:** `database/migrations/202611240001_person_b_operations_finance/migration.sql`
- **14 bảng mới** (cô lập theo `tenantId`, khóa ngoại composite `[id, tenantId]`, `CHECK` constraints):
  - `TariffPlan`, `TariffTier`, `ServiceItem`, `ServiceRate`
  - `BillingPeriod`, `MeterReading`
  - `Invoice`, `InvoiceLine`
  - `Payment` (unique `(tenantId, idempotencyKey)`), `DebtReminder`, `CashLedgerEntry`
  - `Ticket`, `TicketWorkLog`
  - `Notice`, `NoticeRead`
  - `OutboxJob` (unique `(tenantId, idempotencyKey)`)
- **Trạng thái dữ liệu:** Đã chạy `prisma validate`, `prisma generate` và **`npm run db:migrate`** thành công trên MySQL local.

### 3. Backend API (`/api/v1`) & Public Interfaces cho Bên A
- **Nền tảng dùng chung:** `apps/api/src/portal/context.ts` — cung cấp `actor`, `context`, `mutate` (khóa `Organization FOR UPDATE`), `audit`, và bảng quyền đầy đủ cho `landlord` (`admin`), `manager`, `resident`.
- **Mount vào `/api/v1`:** `apps/api/src/portal/app.ts` (nâng JSON limit lên `2mb` để hỗ trợ ảnh minh chứng).
- **Các module đã tạo trong `apps/api/src/modules/`:**
  - **`pricing`** (`pricing.domain.ts`, `pricing.schemas.ts`, `pricing.routes.ts`, `index.ts`)
    - Endpoints: `GET/POST/PATCH /api/v1/me/pricing/tariffs`, `GET/POST/PATCH /api/v1/me/pricing/services`, `POST /api/v1/me/pricing/services/:id/rates`
    - Quy tắc: chỉ `landlord` (`admin`) được sửa; chặn sửa trực tiếp biểu giá đã dùng trên hóa đơn (`usedOnIssuedInvoice = true`).
    - Public helper: `calculateUtilityCharge`, `calculateProratedAmount`, `roundVnd`, `validateTierContinuity`.
  - **`utilities`** (`utilities.schemas.ts`, `utilities.routes.ts`, `index.ts`)
    - Endpoints: `GET/POST /api/v1/me/billing-periods`, `GET/POST/PATCH /api/v1/me/meter-readings`
    - Quy tắc: chỉ số mới ≥ chỉ số trước, khóa chỉnh sửa sau khi lập hóa đơn (`lockedForBilling = true`).
    - **Public interface cho Bên A (Quyết toán A6):** `getLatestRoomReadings(db, tenantId, roomId)`.
  - **`billing`** (`billing.schemas.ts`, `billing.routes.ts`, `index.ts`)
    - Endpoints: `GET /api/v1/me/invoices/preflight`, `POST /api/v1/me/invoices/batch`, `GET /api/v1/me/invoices`, `GET /api/v1/me/invoices/:id`, `GET /api/v1/me/invoices/:id/pdf`, `GET /api/v1/me/resident/invoices`
    - Quy tắc: đóng băng chỉ số điện/nước và đánh dấu biểu giá/dịch vụ đã dùng; hiển thị `priorDebtDisplayVnd` từ hóa đơn cũ chưa trả mà không cộng trùng vào `currentTotalVnd`; tạo `OutboxJob` (`invoice_pdf`).
  - **`payments`** (`payments.domain.ts`, `payments.schemas.ts`, `payments.routes.ts`, `index.ts`)
    - Endpoints: `POST /api/v1/me/invoices/:id/payments`, `PATCH /api/v1/me/payments/:id/resolve-excess` *(admin)*, `GET /api/v1/me/debts`, `POST /api/v1/me/debts/reminders`, `GET/POST /api/v1/me/cash-ledger` *(admin)*, `GET /api/v1/me/reports/monthly` *(admin)*
    - Quy tắc: bắt buộc `idempotencyKey` + `expectedVersion`, phân bổ partial/full/excess (tiền thừa chờ admin xử lý, không tự gạch hóa đơn khác), tự động ghi phiếu thu vào `CashLedgerEntry`, tạo `OutboxJob` (`debt_reminder`).
    - **Public interface cho Bên A (Quyết toán A6):** `getContractOutstandingDebt(db, tenantId, contractId)`.
  - **`tickets`** (`tickets.schemas.ts`, `tickets.routes.ts`, `index.ts`)
    - Endpoints: `GET/PATCH /api/v1/me/tickets`, `GET/POST /api/v1/me/resident/tickets`, `POST /api/v1/me/resident/tickets/:id/acceptance`
    - Quy tắc: cư dân chỉ gửi cho phòng có hợp đồng hiệu lực và nghiệm thu (`completed`/`reopened`) khi trạng thái là `awaiting_acceptance`; khi gán chi phí `expense`, tự ghi phiếu chi sửa chữa vào `CashLedgerEntry`.
  - **`communications`** (`communications.schemas.ts`, `communications.routes.ts`, `index.ts`)
    - Endpoints: `GET/POST/PATCH /api/v1/me/notices`, `POST /api/v1/me/notices/:id/withdraw`, `GET /api/v1/me/resident/notices`, `POST /api/v1/me/resident/notices/:id/read`, `GET /api/v1/me/jobs`
    - Quy tắc: hỗ trợ đối tượng nhận (`all_residents` / `floor` / `rooms`), tăng `revision` khi sửa, tạo `OutboxJob` (`notice_delivery`).
- **Audit events đã ghi:** `pricing.tariff.*`, `pricing.service.*`, `billing.period.created`, `utilities.reading.*`, `billing.invoice.issued`, `payments.recorded`, `payments.excess.resolved`, `debts.reminder.sent`, `ledger.entry.created`, `tickets.*`, `notices.*`.

### 4. Kiểm thử đã chạy
- `npm run db:validate`: **Pass**
- `npm run db:generate`: **Pass**
- `npm run typecheck` (`@hkdn/api` + `@hkdn/web`): **Pass (0 lỗi)**
- `npm test` (`vitest run`): **Pass — 3/3 test files, 14/14 tests** (gồm `pricing.domain.test.ts` và `payments.domain.test.ts`)
- `npm run build -w @hkdn/api`: **Pass**
- Ghi chú lint: toàn bộ code mới trong `apps/api/src/modules/**` và `apps/api/src/portal/context.ts` **0 lỗi ESLint**; còn 3 lỗi `no-irregular-whitespace` có sẵn ở `apps/web/src/ported/admin/components/room-rental-contract.tsx` (thuộc phần Bên A).

### 5. Dependency còn thiếu & Bước tích hợp tiếp theo
1. **Integration test trên MySQL thật:** bổ sung kịch bản kiểm thử các endpoint Bên B vào `tools/test-portal.mjs` và chạy `npm run test:mysql`.
2. **Nối Frontend Admin Bên B vào API thật:** thay `admin-sample-store.tsx` bằng gọi `/api/v1/me/...` cho các trang `meter-readings`, `settings` (pricing/services), `invoices`, `debts`, `cash-ledger`, `reports`.
3. **Xây UI còn thiếu của Bên B:**
   - Admin UI: **Yêu cầu sửa chữa (Ticket/Kanban)** và **Thông báo tòa nhà (Bảng tin)**.
   - Resident UI: **Hóa đơn/PDF/ảnh minh chứng**, **Yêu cầu sửa chữa & nghiệm thu**, **Bảng tin & thông báo**.
4. **Worker xử lý `OutboxJob`:** bổ sung runner xử lý nền cho `invoice_pdf`, `debt_reminder`, `notice_delivery` và hỗ trợ `residency_export` cho Bên A.
