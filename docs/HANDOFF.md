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

---

## 2026-11-24 (Cập nhật 2) — Bên B: Hoàn thiện vertical slice Chỉ số điện nước (`FR.01.3.1`) & Hóa đơn thu phí / Gạch nợ (`FR.02.1.1`, `FR.02.4.1`)

### 1. Chỉ số điện nước thủ công (`FR.01.3.1`) — Backend + Tests + Nối UI
- **Backend (`apps/api/src/modules/utilities/`):**
  - Tách domain logic vào `utilities.domain.ts` (`computeConsumption`, `validateReadingPurpose`, `validatePreviousReadingLink`, `buildReadingEtag`, `buildUtilityMonthlySeries`).
  - Bắt buộc `evidenceDataUrl` (JPEG/PNG/WebP base64 `<= 1.5MB`) khi tạo chỉ số; bắt buộc `auditNote` khi sửa chỉ số chưa chốt.
  - Bổ sung endpoints hỗ trợ vận hành:
    - `GET /api/v1/me/billing-periods/:id`
    - `GET /api/v1/me/meter-readings/options` (phòng active, kỳ tính phí, hợp đồng chưa thanh lý)
    - `GET /api/v1/me/meter-readings/latest?roomId=&utility=` (gợi ý chỉ số liền trước)
    - `GET /api/v1/me/meter-readings/summary` (chuỗi sản lượng theo tháng + đếm đã chốt/chờ lập hóa đơn)
    - `GET /api/v1/me/meter-readings/:id` (kèm `ETag`)
  - `PATCH /api/v1/me/meter-readings/:id`: hỗ trợ `If-Match` (`412`), chặn sửa khi `lockedForBilling` hoặc đã gắn `InvoiceLine` (`409`), chặn đổi `currentValue` nếu đã có bản ghi kỳ sau nối tiếp `previousReadingId` (`409`).
- **Frontend (`/admin/meter-readings`):**
  - Tạo `apps/web/src/features/admin/lib/utilities-api.ts`; nối `meter-readings-page.tsx` và `manual-reading-dialog.tsx` sang `/api/v1` khi đăng nhập (giữ fallback preview khi chưa đăng nhập).
  - Cập nhật `evidence-upload-field.tsx` sinh ảnh PNG hợp lệ cho nút ảnh mẫu; chuyển toàn bộ thông báo sang `toast.add(...)` (`apps/web/src/components/ui/toast.tsx`, vị trí trên-giữa).

### 2. Hóa đơn thu phí (`FR.02.1.1`) & Gạch nợ thanh toán thủ công (`FR.02.4.1`) — Backend + Tests + Nối UI
- **Backend (`apps/api/src/modules/billing/` & `apps/api/src/modules/payments/`):**
  - Tách domain logic vào `billing.domain.ts` (`deriveInvoiceStatus` hỗ trợ trạng thái cuối `void`, `canVoidInvoice`, `buildInvoiceEtag`, `buildInvoiceNumber`, `buildReconciliationSeries`).
  - Nâng cấp `GET /api/v1/me/invoices/preflight` (kiểm tra `tariffsReady`, `missingTariffs`, tính `estimatedTotalVnd`).
  - Thêm `GET /api/v1/me/invoices/summary`: phân quyền chặt theo `docs/ROLES.md` — **`manager` chỉ nhận `counts`**, tuyệt đối không có `reconciliationSeries` / tổng doanh thu; **`admin` (`landlord`)** nhận đủ số liệu đối soát.
  - Thêm `POST /api/v1/me/invoices/:id/void`: kiểm tra `If-Match` (`412`), chỉ hủy khi chưa có thanh toán (`409`), mở khóa chỉ số điện/nước nếu không còn hóa đơn hợp lệ khác tham chiếu, ghi audit `billing.invoice.voided`.
  - Chuẩn hóa `POST /api/v1/me/invoices/:id/payments`: kiểm tra `idempotencyKey` (replay `200` nếu cùng payload, `409` nếu khác payload), chặn thu tiền hóa đơn `void` (`409`), kiểm tra `If-Match` (`412`) + `expectedVersion` (`409`), trả `ETag` phiên bản mới.
  - Cư dân (`GET /me/resident/invoices`, `GET /me/invoices/:id/pdf`) bị chặn xem hóa đơn `draft` và hóa đơn người khác; loại trừ `void`/`draft` khỏi `priorDebtDisplayVnd` và `getContractOutstandingDebt`.
- **Frontend (`/admin/invoices`):**
  - Tạo `apps/web/src/features/admin/lib/billing-api.ts`; nối `invoices-page.tsx`, `invoice-batch-dialog.tsx`, `invoice-detail-sheet.tsx`, `manual-payment-dialog.tsx` sang `/api/v1` (tương thích ngược với `debts-page.tsx`), hỗ trợ In/Tải PDF, Hủy hóa đơn (Void), Xử lý tiền thừa (Admin) và `toast.add(...)`.

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 7/7 test files, 35/35 tests** (bổ sung `utilities.domain.test.ts`, `utilities.routes.test.ts`, `billing.domain.test.ts`, `billing.routes.test.ts`).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ file tạo/sửa: **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- Khởi động lại `@hkdn/api` (`npm run dev -w @hkdn/api`) để nạp các route mới (`/me/meter-readings/options|latest|summary`, `/me/invoices/summary`, `/me/invoices/:id/void`).
- Tiếp theo: nâng cấp & nối UI thật cho **Công nợ & Nhắc nợ (`/admin/debts`)**, **Sổ quỹ thu chi (`/admin/cash-ledger`)**, **Báo cáo tháng (`/admin/reports`)**, **Đơn giá & Dịch vụ (`/admin/settings`)**, **Ticket (`/admin/tickets`)**, và **Thông báo (`/admin/notices`)**.

---

## 2026-11-24 (Cập nhật 3) — Bên B: Hoàn thiện vertical slice Công nợ & Nhắc nợ (`FR.02.3.1`)

### 1. Backend module Công nợ (`apps/api/src/modules/debts/`)
- Tách riêng khỏi `payments.routes.ts` thành module độc lập `apps/api/src/modules/debts/` và mount vào `apps/api/src/portal/app.ts`.
- **Domain logic (`debts.domain.ts`):**
  - `deriveDebtStatus` (`overdue` | `partially_paid` | `issued`) & `sortDebtItems` (ưu tiên quá hạn → số ngày quá hạn giảm dần → số tiền nợ giảm dần).
  - `buildDebtSummary`: phân quyền chặt theo `docs/ROLES.md` mục 4 — **`manager` chỉ nhận số đếm vận hành** (`unpaidCount`, `overdueCount`, `partialCount`, `issuedCount`), **không trả tổng tiền nợ toàn cơ sở**; **`admin` (`landlord`)** nhận đủ `totalOutstandingVnd`, `totalOverdueVnd`, `partialRemainingVnd`, `pendingExcessCount`.
  - `canRemindInvoice`: chặn gửi nhắc nợ cho hóa đơn `void`, `draft` hoặc đã thanh toán đủ (`outstandingVnd <= 0`).
- **API Endpoints (`debts.routes.ts` & `debts.schemas.ts`):**
  - `GET /api/v1/me/debts` (`debts.read`): loại trừ hóa đơn `void`/`draft`, hỗ trợ lọc `status`, `overdueOnly`, `roomId`, `search`, trả kèm `reminderCount`, `lastRemindedAt`, `hasPendingExcess`, `pendingExcessVnd`.
  - `GET /api/v1/me/resident/debts` (`resident.invoices.read`): cư dân chỉ xem công nợ của chính mình gắn về hóa đơn gốc.
  - `GET /api/v1/me/debts/reminders` (`debts.read`): lịch sử gửi nhắc nợ (lọc theo `invoiceId`, `limit`).
  - `POST /api/v1/me/debts/reminders` (`debts.remind`): hỗ trợ nhắc nợ **đơn lẻ** (`invoiceId`), **danh sách chọn** (`invoiceIds`) và **nhắc nợ hàng loạt theo phạm vi** (`scope: 'overdue' | 'all_unpaid'`); hỗ trợ `Idempotency-Key` (replay `200` không nhân bản), ghi `DebtReminder`, đẩy `OutboxJob` (`debt_reminder`) và ghi audit `debts.reminder.sent`.
  - `GET /api/v1/me/payment-exceptions` (`payments.excess.resolve` — **Admin only**, chặn `manager`/`resident` `403`): danh sách khoản thu thừa chờ Admin xử lý (`resolved=false|true|all`).

### 2. Frontend (`/admin/debts`)
- Tạo `apps/web/src/features/admin/lib/debts-api.ts` và bổ sung `fetchInvoiceByIdApi` vào `apps/web/src/features/admin/lib/billing-api.ts`.
- Nối `apps/web/src/features/admin/pages/debts-page.tsx` sang `/api/v1/me/debts` & `/api/v1/me/debts/reminders` khi đã đăng nhập (giữ fallback preview khi chưa đăng nhập):
  - Hiển thị `<Skeleton />` lúc tải, nút **Tải lại**, hiển thị số lần & thời điểm nhắc nợ gần nhất trên từng dòng.
  - Hộp thoại gửi nhắc nợ hỗ trợ chọn kênh (`Trong ứng dụng` / `Email cư dân`), gửi đơn lẻ hoặc theo lô quá hạn kèm `Idempotency-Key` và `<Spinner />`.
  - Bấm xem hóa đơn gốc tải trực tiếp `GET /me/invoices/:id` vào `InvoiceDetailSheet` (hỗ trợ In/PDF, Void, Xử lý tiền thừa); bấm **Thu tiền** gọi `ManualPaymentDialog` ở `liveMode`.
  - Chuyển toàn bộ thông báo trang sang `toast.add(...)` (bỏ `InlineActionFeedback`).

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 9/9 test files, 43/43 tests** (bổ sung `debts.domain.test.ts`, `debts.routes.test.ts`).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 11 file tạo/sửa: **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- Khởi động lại `@hkdn/api` (`npm run dev -w @hkdn/api`) để nạp các endpoint mới (`/me/debts`, `/me/resident/debts`, `/me/debts/reminders`, `/me/payment-exceptions`).
- Tiếp theo: nâng cấp & nối UI thật cho **Sổ quỹ thu chi (`/admin/cash-ledger`)**, **Báo cáo tháng (`/admin/reports`)**, **Đơn giá & Dịch vụ (`/admin/settings`)**, **Ticket (`/admin/tickets`)**, và **Thông báo (`/admin/notices`)**.

---

## 2026-11-24 (Cập nhật 4) — Bên B: Hoàn thiện vertical slice Sổ quỹ thu chi (`FR.09.4.1`)

### 1. Backend module Sổ quỹ thu chi (`apps/api/src/modules/cash-ledger/`)
- Tách riêng khỏi `payments.routes.ts` thành module độc lập `apps/api/src/modules/cash-ledger/` (`cash-ledger.domain.ts`, `cash-ledger.schemas.ts`, `cash-ledger.routes.ts`, `index.ts`) và mount vào `apps/api/src/portal/app.ts`.
- **Phân quyền chặt theo `docs/ROLES.md` & `FR.09.4.1`:** toàn bộ endpoint yêu cầu `ledger.manage` (**chỉ `admin` / `landlord`**; `manager` và `resident` bị chặn `403`).
- **Domain logic (`cash-ledger.domain.ts`):**
  - `normalizeDirection` (hỗ trợ cả `in`/`out` và `income`/`expense` theo OpenAPI).
  - `deriveSourceKind` (`payment` | `ticket` | `adjustment` | `manual`), `buildCashLedgerSummary`, `buildMonthlyCashFlowSeries` (chuỗi dòng tiền liên tục ≥ 6 tháng cho biểu đồ).
  - `buildOffsettingEntrySpec`: tạo đặc tả bút toán bù trừ ngược chiều, chặn số tiền bù trừ vượt quá bút toán gốc (`422`).
- **API Endpoints (`cash-ledger.routes.ts`):**
  - `GET /api/v1/me/cash-ledger`: hỗ trợ lọc `direction`, `source`, `from`, `to`, `search`; trả kèm `summary`, `monthlySeries` và `entries`.
  - `POST /api/v1/me/cash-ledger`: ghi bút toán thu/chi thủ công (append-only, không chạm công nợ hóa đơn), hỗ trợ `Idempotency-Key` (replay `200`, lệch payload `409`), ghi audit `ledger.entry.created`.
  - `POST /api/v1/me/cash-ledger/:id/adjust`: lập bút toán bù trừ ngược chiều (append-only, giữ nguyên bút toán gốc), hỗ trợ `Idempotency-Key`, ghi audit `ledger.entry.adjusted`.
  - Chặn tường minh `PUT`/`PATCH`/`DELETE /api/v1/me/cash-ledger/:id` trả `405` để bảo toàn tính append-only.
- **Gia cố `tickets.routes.ts`:** kiểm tra `sourceTicketId` đã tồn tại trong `CashLedgerEntry` trước khi ghi chi phí sửa chữa để đảm bảo ghi đúng 1 lần theo `FR.09.4.1`.

### 2. Frontend (`/admin/cash-ledger`)
- Tạo `apps/web/src/features/admin/lib/cash-ledger-api.ts` và nâng cấp `apps/web/src/features/admin/components/cash-entry-dialog.tsx` hỗ trợ `liveMode` + `Idempotency-Key` + `<Spinner />`.
- Nối `apps/web/src/features/admin/pages/cash-ledger-page.tsx` sang `/api/v1/me/cash-ledger` khi đã đăng nhập (giữ fallback preview khi chưa đăng nhập):
  - Hiển thị `<Skeleton />` lúc tải, nút **Tải lại**, ô tìm kiếm, biểu đồ cột 6 tháng từ `monthlySeries` thật, `<Badge variant="outline">` phân loại nguồn (`Hóa đơn`, `Sửa chữa`, `Bù trừ`, `Thủ công`).
  - Bổ sung thao tác **Bù trừ** trên từng dòng gọi `POST /me/cash-ledger/:id/adjust` kèm `Idempotency-Key` và `<Spinner />`.
  - Chuyển toàn bộ thông báo sang `toast.add(...)` (bỏ `InlineActionFeedback`).

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 11/11 test files, 54/54 tests** (bổ sung `cash-ledger.domain.test.ts`, `cash-ledger.routes.test.ts`).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 12 file tạo/sửa: **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- Khởi động lại `@hkdn/api` (`npm run dev -w @hkdn/api`) để nạp module `/me/cash-ledger` và `/me/cash-ledger/:id/adjust`.
- Tiếp theo: nâng cấp & nối UI thật cho **Báo cáo tháng (`/admin/reports`)**, **Đơn giá & Dịch vụ (`/admin/settings`)**, **Ticket (`/admin/tickets`)**, và **Thông báo (`/admin/notices`)**.

---

## 2026-11-24 (Cập nhật 5) — Bên B: Hoàn thiện vertical slice Thông báo & Bảng tin (`FR.06.1.1` + `FR.06.2.1`)

### 1. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611240002_notices_full_lifecycle/`)
- Mở rộng bảng `Notice`: bổ sung `importance` (`normal` | `emergency`), `createdAt`, `withdrawnById`, `withdrawnByName`, `withdrawalReason`; đổi `status` mặc định sang `draft` và `publishedAt` cho phép `NULL` khi là bản nháp.
- Thêm 3 bảng mới chuẩn hóa vòng đời thông báo:
  - `NoticeRecipient`: gán danh sách cư dân mục tiêu khi `targetScope = 'selected_residents'` (`@@unique([noticeId, residentId])`).
  - `NoticeAttachment`: lưu tệp đính kèm (`evidenceCode`, `fileName`, `dataUrl`, `byteSize`).
  - `NoticeRevision`: lưu snapshot từng phiên bản phát hành/chỉnh sửa (`version`, `title`, `body`, `importance`, `targetScope`, `changeNote`, `actorId`, `actorName`, `occurredAt`).
- Đã chạy `npm run db:validate` (**Pass**) và `npm run db:migrate` áp dụng thành công migration `202611240002_notices_full_lifecycle` và `202611240003_notice_schedule_window` (`visibleFrom`, `expiresAt` + index) vào MySQL `hkdn_db`.

### 2. Backend module Thông báo (`apps/api/src/modules/communications/`)
- Bổ sung `communications.domain.ts` (pure logic): `matchesNoticeTarget`, các guard vòng đời (`canEditNotice`, `canPublishNotice`, `canWithdrawNotice`, `canDeleteDraftNotice`), kiểm tra khung lịch hiển thị/hết hạn (`isNoticeVisibleToResidentAt`, `isNoticeExpiredAt`), `buildNoticeRecipientsReadList`, `summarizeNotices`, `sortResidentNoticesNewestFirst`.
- **Hẹn lịch hiển thị & tự động thu hồi:** hỗ trợ `visibleFrom` (ẩn trên bảng tin cư dân cho tới khi đến giờ bắt đầu) và `expiresAt` (tự động chuyển `status = 'withdrawn'`, `withdrawnByName = 'Hệ thống (tự động)'`, ghi audit `notices.auto_withdrawn` khi đến thời điểm hết hạn).
- Nâng cấp `communications.schemas.ts` & `communications.routes.ts` theo `FR.06.1.1`, `FR.06.2.1` và `docs/ROLES.md` (**Admin & Manager** có `notices.read`/`notices.manage`; **Resident** bị chặn `403` ở API quản trị và chỉ gọi `/me/resident/notices*`):
  - `GET /api/v1/me/notices`: lọc `status`, `importance`, `search`; trả kèm `summary` và `residentDirectory` (cư dân đang hoạt động + phòng/tầng hiện tại).
  - `GET /api/v1/me/notices/:id`: chi tiết thông báo kèm tiến độ đọc theo từng cư dân, tệp đính kèm và lịch sử phiên bản.
  - `POST /api/v1/me/notices`: tạo bản nháp (`publishImmediately: false`) hoặc phát hành ngay (`publishImmediately: true`); kiểm tra danh sách cư dân mục tiêu thuộc đúng cơ sở, ghi `NoticeRevision` v1, tạo `OutboxJob` (`notice_delivery`) và ghi audit.
  - `POST /api/v1/me/notices/:id/publish`: phát hành bản nháp (chặn `409` nếu không phải `draft`), tạo revision v1 + `OutboxJob` + audit `notices.published`.
  - `PATCH /api/v1/me/notices/:id`: sửa bản nháp (giữ nguyên version) hoặc chỉnh sửa thông báo đã phát hành (tăng `revision`, lưu snapshot `NoticeRevision` kèm `changeNote`, đẩy `OutboxJob` mới); chặn `409` nếu đã thu hồi.
  - `POST /api/v1/me/notices/:id/withdraw`: thu hồi thông báo đang phát hành kèm lý do bắt buộc (`reason` >= 3 ký tự), ghi `withdrawnAt`/`withdrawnByName`/`withdrawalReason` + audit `notices.withdrawn`.
  - `DELETE /api/v1/me/notices/:id`: chỉ cho phép xóa bản nháp chưa có lịch sử phiên bản/lượt đọc (`409` với thông báo đã phát hành/thu hồi).
  - `GET /api/v1/me/resident/notices`, `GET /api/v1/me/resident/notices/:id`, `POST /api/v1/me/resident/notices/:id/read`: chỉ trả thông báo `published` khớp phạm vi người nhận (ẩn nháp/thu hồi/thông báo của cư dân khác trả `404`), xếp mới nhất, kèm `unreadCount`, giữ nguyên `readAt` lần đọc đầu tiên (idempotent).

### 3. Frontend (`/admin/notices`)
- Tạo `apps/web/src/features/admin/lib/notices-api.ts` nối toàn bộ thao tác CRUD, phát hành, chỉnh sửa phiên bản, thu hồi, xóa nháp sang `/api/v1/me/notices`.
- Nâng cấp `apps/web/src/features/admin/components/notice-composer-dialog.tsx`: nhận `residentDirectory` thật từ API (thay `SAMPLE_RESIDENT_DIRECTORY`), thêm công tắc `<Switch />` **Hẹn lịch hiển thị & tự thu hồi** (chọn ngày giờ bắt đầu hiện và ngày giờ hết hạn tự thu hồi), hiển thị `<Spinner />` khi lưu nháp / phát hành / lưu phiên bản mới.
- Hiển thị badge lịch (`Hẹn ...`, `Hết ...`) trên bảng `notices-page.tsx` và dòng **Lịch hiển thị** trong `notice-detail-sheet.tsx`.
- Nối `apps/web/src/features/admin/pages/notices-page.tsx` sang API thật: bỏ `<SampleDataNotice />` và `useAdminSampleStore()`, bổ sung `<Skeleton />` lúc tải, trạng thái lỗi kèm nút **Thử lại**, nút **Làm mới**, `<Spinner />` khi thu hồi và phản hồi bằng `toast.add(...)`.

### 4. Kiểm thử đã chạy
- `npm run db:validate` & `npm run db:migrate`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 13/13 test files, 63/63 tests** (bổ sung `communications.domain.test.ts`, `communications.routes.test.ts` gồm test lịch hiển thị và tự động thu hồi).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 3 file frontend tạo/sửa: **Pass (0 lỗi)**.

### 5. Lưu ý tích hợp & Bước tiếp theo
- **Khởi động lại server API** (`npm run dev -w @hkdn/api`) để nạp Prisma Client mới (schema đã mở rộng 3 bảng `NoticeRecipient`, `NoticeAttachment`, `NoticeRevision`) và các endpoint mới. Nếu trước đó bị khóa file DLL trên Windows khi chạy `prisma generate`, chạy lại `npm run db:generate` sau khi dừng `npm run dev` rồi khởi động lại.
- Tiếp theo: nối mục bảng tin ở cổng cư dân (`/resident`) sang `/me/resident/notices`, và tiếp tục các slice còn lại: **Báo cáo tháng (`/admin/reports`)**, **Đơn giá & Dịch vụ (`/admin/settings`)**, **Ticket (`/admin/tickets`)**.

---

## 2026-11-24 (Cập nhật 6) — Bên B: Hoàn thiện Backend module Sự cố sửa chữa / Ticket (`FR.05.1.1` + `FR.05.2.1`)

### 1. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611240004_tickets_full_lifecycle/`)
- Mở rộng bảng `Ticket`:
  - Cho phép `residentId` nhận `NULL` để hỗ trợ Admin/Manager tạo yêu cầu vận hành cho cả phòng trống hoặc phòng đang có cư dân.
  - Bổ sung `contractId` (liên kết hợp đồng hiệu lực/chưa thanh lý để gắn phụ thu sửa chữa), `version` (khóa lạc quan + `ETag`), `externalContractorNote` (thông tin thợ ngoài — không tạo role technician), `surchargeStatus` (`none` | `unbilled` | `billed`), `surchargeInvoiceId`, `reportedById`/`reportedByName`/`reportedByRole`, `cancelledReason`, và index `(tenantId, contractId, surchargeStatus)`.
- Thêm bảng `TicketAttachment` (`mediaKind`: `image` | `video`, `evidenceCode`, `fileName`, `mimeType`, `dataUrl`, `byteSize`, `durationSeconds` có `CHECK` `<= 30` giây).
- Đã chạy `npm run db:validate` (**Pass**) và `npm run db:migrate` áp dụng thành công migration `202611240004_tickets_full_lifecycle` vào MySQL `hkdn_db`.

### 2. Backend module Sự cố sửa chữa (`apps/api/src/modules/tickets/`)
- **Domain logic thuần (`tickets.domain.ts`):**
  - `buildTicketEtag`, `parseIfMatchVersion`, `checkTicketVersionMatch`: kiểm tra version chặt qua `If-Match` (`412`) và `expectedVersion` (`409`).
  - `canOperatorTransition`: kiểm soát luồng Kanban (`new` / `reopened` → `assigned` / `in_progress` → `awaiting_acceptance` / `cancelled`), **chặn tuyệt đối** Admin/Manager tự đặt `completed`/`reopened` hoặc sửa ticket đã kết thúc (`completed`/`cancelled`).
  - `canResidentAcceptOrReopen`: chỉ cho phép cư dân nghiệm thu/xử lý lại khi ở trạng thái `awaiting_acceptance`.
  - `validateTicketAttachments`: giới hạn tối đa **5 ảnh** (`JPEG/PNG/WebP`) và **1 video ≤ 30 giây** (`MP4/WebM`) theo `FR.05.1.1`.
  - `validateCostUpdate`: chặn ghi đè chi phí đã hạch toán sang `CashLedgerEntry` (`409`) hoặc phụ thu đã lập hóa đơn (`409`); bắt buộc có hợp đồng hiệu lực khi phân bổ `surcharge` (`409`); không sửa hóa đơn cũ.
  - `summarizeTickets`: chỉ trả số đếm vận hành & điểm đánh giá trung bình, **không trả tổng tiền/sổ quỹ** để tuân thủ `docs/ROLES.md` cho `manager`.
- **API Endpoints (`tickets.routes.ts` & `tickets.schemas.ts`):**
  - `GET /api/v1/me/ticket-assignees` (`tickets.read`): danh sách nhân sự xử lý (`admin`/`manager` đang hoạt động).
  - `GET /api/v1/me/tickets` (`tickets.read`): danh sách sự cố lọc theo `status`, `priority`, `roomId`, `assigneeId`, `search`; trả kèm `summary`, `assignees`, `rooms`.
  - `GET /api/v1/me/tickets/:id` (`tickets.read`): chi tiết sự cố kèm header `ETag`.
  - `POST /api/v1/me/tickets` (`tickets.manage`): Admin/Manager tạo yêu cầu vận hành (tự gắn hợp đồng/cư dân nếu phòng đang thuê; tự chuyển `assigned` nếu có `assigneeId`), tạo `OutboxJob` (`ticket_notification`) và audit `tickets.created`.
  - `PATCH /api/v1/me/tickets/:id` (`tickets.manage`): phân công, chuyển Kanban, cập nhật thợ ngoài, ghi nhận chi phí (`expense` ghi đúng 1 phiếu chi `CashLedgerEntry` theo `sourceTicketId`; `surcharge` gắn `surchargeStatus = 'unbilled'` vào hợp đồng), tự động ghi `TicketWorkLog` cho mọi thay đổi, tăng `version`, trả `ETag`.
  - `POST /api/v1/me/tickets/:id/work-logs` (`tickets.manage`): ghi thêm nhật ký công việc, tăng `version`, ghi audit `tickets.work_log.added`.
  - `POST /api/v1/me/tickets/:id/costs` (`tickets.manage`): endpoint hạch toán chi phí sửa chữa chuyên biệt (theo OpenAPI `/tickets/{id}/costs`), tăng `version`, ghi audit `tickets.cost.recorded`.
  - `GET /api/v1/me/resident/tickets` & `GET /api/v1/me/resident/tickets/:id` (`resident.tickets.manage`): chỉ trả ticket thuộc chính cư dân đang đăng nhập (chống IDOR trả `404`).
  - `POST /api/v1/me/resident/tickets` (`resident.tickets.manage`): cư dân gửi báo hỏng cho phòng đang có hợp đồng chưa thanh lý (`active`/`expiring`/`expired`/`settling`), tạo `OutboxJob` (`ticket_notification`), trả `201` + `ETag`.
  - `POST /api/v1/me/resident/tickets/:id/acceptance` (`resident.tickets.manage`): cư dân nghiệm thu (`completed` kèm đánh giá 1–5 sao) hoặc yêu cầu xử lý lại (`reopened` bắt buộc ghi lý do ≥ 3 ký tự, không chấm sao), kiểm tra `If-Match`/`expectedVersion`, ghi audit `tickets.completed` / `tickets.reopened`.
- **Public Interface (`apps/api/src/modules/tickets/index.ts`):**
  - Export `getContractUnbilledTicketSurcharges(db, tenantId, contractId)` phục vụ Billing & Quyết toán trả phòng (A6) lấy phụ thu sửa chữa chưa lập hóa đơn.
- **CORS (`apps/api/src/portal/app.ts`):** bổ sung `ETag` vào `exposedHeaders` để trình duyệt đọc được phiên bản tài nguyên.

### 3. Kiểm thử đã chạy
- `npm run db:validate` & `npm run db:migrate`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 15/15 test files, 72/72 tests** (bổ sung `tickets.domain.test.ts` và `tickets.routes.test.ts`).
- `npx eslint` trên toàn bộ 6 file trong `apps/api/src/modules/tickets/`: **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- **Khởi động lại server API** (`npm run dev -w @hkdn/api`) để nạp Prisma Client mới (`Ticket` mở rộng + `TicketAttachment`). Nếu trên Windows gặp lỗi `EPERM` khóa file `query_engine-windows.dll.node` khi chạy `npm run db:generate`, dừng tiến trình API đang chạy rồi chạy lại `npm run db:generate`.
- **Bước tiếp theo:** nối UI Admin (`/admin/tickets`) và Cổng cư dân (`/resident`) sang các endpoint `/api/v1/me/tickets*` và `/api/v1/me/resident/tickets*`.

---

## 2026-11-25 — Bên B: Nối Frontend Admin Sự cố & sửa chữa (`/admin/tickets`) với Backend `/api/v1/me/tickets` (`FR.05.1.1` + `FR.05.2.1`)

### 1. API Client & Hỗ trợ Media
- **`apps/web/src/features/admin/lib/tickets-api.ts`**:
  - Nối các endpoint quản trị: `GET /api/v1/me/tickets`, `GET /api/v1/me/tickets/:id`, `POST /api/v1/me/tickets`, `PATCH /api/v1/me/tickets/:id` (kèm header `If-Match` và `expectedVersion`), `POST /api/v1/me/tickets/:id/work-logs` (kèm `If-Match` và `expectedVersion`).
  - Chuẩn hóa lỗi qua `TicketsApiError` và helper `isTicketConflictError` để tách rõ xung đột phiên bản (`409` / `412`) khỏi lỗi thường.
- **`apps/web/src/features/admin/components/evidence-preview-dialog.tsx`**:
  - Mở rộng `PreviewEvidenceItem` thêm `mediaKind?: 'image' | 'video'`, hỗ trợ xem trước trực tiếp tệp video (`<video controls>`) bên cạnh ảnh hiện trạng.
- **`apps/api/src/portal/app.ts`**:
  - Nâng giới hạn JSON body từ `2mb` lên `10mb` để tương thích khi gửi nhiều ảnh/video đính kèm theo `FR.05.1.1`.

### 2. Frontend Admin (`/admin/tickets`)
- **`apps/web/src/features/admin/pages/tickets-page.tsx`**:
  - Gỡ hoàn toàn `useAdminSampleStore` và dữ liệu mẫu; tải danh sách sự cố, nhân sự phụ trách (`assignees`) và danh sách phòng (`rooms`) trực tiếp từ `GET /api/v1/me/tickets`.
  - Hỗ trợ trạng thái tải (`<Skeleton />`), lỗi kèm nút **Thử lại**, nút **Làm mới**, chuyển trạng thái nhanh trên Kanban & bảng danh sách (`PATCH /me/tickets/:id`) có `<Spinner />` và tự động làm mới lại danh sách khi gặp lỗi xung đột `409`/`412`.
  - Phản hồi thao tác qua `toast.add(...)`; chỉ hiển thị chỉ số vận hành & điểm đánh giá trung bình, không hiển thị tổng chi phí/sổ quỹ toàn cơ sở (tuân thủ `docs/ROLES.md` cho `manager`).
- **`apps/web/src/features/admin/components/ticket-composer-dialog.tsx`**:
  - Nối form tạo yêu cầu vận hành sang `POST /api/v1/me/tickets` với danh sách phòng và nhân sự thật từ API, hỗ trợ đính kèm ảnh hiện trạng và hiển thị `<Spinner />` khi gửi.
- **`apps/web/src/features/admin/components/ticket-detail-sheet.tsx`**:
  - Nối tab **Xử lý & chi phí** sang `PATCH /api/v1/me/tickets/:id` và tab **Nhật ký** sang `POST /api/v1/me/tickets/:id/work-logs`.
  - Khóa các nút chuyển trạng thái không hợp lệ theo luồng `ALLOWED_OPERATOR_TRANSITIONS` (không cho Admin/Manager tự đặt `completed`/`reopened`, không quay ngược trạng thái sai luồng).
  - Xử lý **stale-state conflict (`409` / `412`)**: giữ nguyên nội dung người dùng đang nhập và hiển thị nút **Tải bản mới nhất** (`GET /api/v1/me/tickets/:id`) để rà soát trước khi lưu lại.
  - Hiển thị danh sách tệp đính kèm có phân biệt ảnh/video (kèm thời lượng giây) và mở xem trước qua `EvidencePreviewDialog`.

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 15/15 test files, 72/72 tests**
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 6 file frontend & backend liên quan (`tickets-api.ts`, `tickets-page.tsx`, `ticket-detail-sheet.tsx`, `ticket-composer-dialog.tsx`, `evidence-preview-dialog.tsx`, `app.ts`): **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- Khởi động lại `@hkdn/api` (`npm run dev -w @hkdn/api`) để nạp giới hạn JSON `10mb` và Prisma Client mới nhất.
- Cổng cư dân (`/resident`) chưa nối phần Ticket trong đợt này theo yêu cầu — sẽ triển khai ở bước tiếp theo cùng các mục khác của Cổng cư dân (`/me/resident/tickets*`, `/me/resident/notices*`, `/me/resident/invoices`).
- Các trang Admin Bên B tiếp theo cần nối API thật: **Báo cáo tháng (`/admin/reports`)** và **Đơn giá & Dịch vụ (`/admin/settings`)**.


---

## 2026-11-25 (Cập nhật 2) — Bên B: Hoàn thiện Backend & nối Frontend Báo cáo quản trị (`/admin/reports`, `FR.07.1.1` / `A11`)

### 1. Backend module Báo cáo quản trị (`apps/api/src/modules/reports/`)
- Tách riêng khỏi `apps/api/src/modules/payments/payments.routes.ts` thành module độc lập `apps/api/src/modules/reports/` (`reports.schemas.ts`, `reports.domain.ts`, `reports.routes.ts`, `index.ts`) và mount vào `apps/api/src/portal/app.ts` (bổ sung `Content-Disposition` vào CORS `exposedHeaders`).
- **Phân quyền chặt theo `docs/ROLES.md` & `FR.07.1.1`:** toàn bộ endpoint yêu cầu `reports.read` (**chỉ `admin` / `landlord`**; `manager` và `resident` bị chặn `403` trên tất cả route tổng hợp và xuất file).
- **Domain logic thuần (`reports.domain.ts`):**
  - `buildOccupancyReport`: tính `totalRooms`, `occupiedRooms`, `availableRooms`, `maintenanceRooms`, `occupancyRate` (`0..1`), `occupancyRatePct` (loại trừ phòng `inactive`).
  - `buildFinancialSummary`: loại trừ hóa đơn `draft`/`void`; tách rõ `invoicedVnd`, `allocatedCollectionsVnd`, `receivedVnd`, `pendingExcessVnd`/`pendingExcessCount`, `outstandingVnd`, `overdueVnd`/`overdueInvoiceCount`, `collectionRatePct`; loại trừ bút toán tiền cọc (`isDepositLedgerEntry`) khỏi doanh thu/thu sổ quỹ thông thường (`depositExcludedVnd`); tách riêng `repairExpenseVnd`.
  - `buildRevenueBreakdown`, `buildBillingReconciliationSeries`, `buildCashFlowSeries`, `buildUtilityConsumptionSeries` (điện/nước từ chỉ số nhập tay kèm đánh dấu `isPeak` động), `buildRoomPerformanceBreakdown`, và `buildReportCsv` (UTF-8 BOM mở chuẩn trên Excel).
- **API Endpoints (`reports.routes.ts`):**
  - `GET /api/v1/me/reports/monthly`: báo cáo tổng hợp đầy đủ, hỗ trợ lọc `from`, `to` (kiểm tra `from <= to` trả `422`), `floor`, `roomId` (`404` nếu phòng không thuộc cơ sở).
  - `GET /api/v1/me/reports/occupancy`: báo cáo lấp đầy theo chuẩn OpenAPI `/reports/occupancy`.
  - `GET /api/v1/me/reports/export?format=csv|pdf`: xuất file CSV (`text/csv; charset=utf-8` kèm UTF-8 BOM) hoặc payload in PDF báo cáo, ghi audit `reports.exported.csv` / `reports.exported.pdf` vào `AuditEvent`.

### 2. Frontend Admin (`/admin/reports`)
- Tạo `apps/web/src/features/admin/lib/reports-api.ts` (kèm `ReportsApiError`, `fetchMonthlyReportApi`, `downloadReportCsvApi`, `fetchReportPdfPayloadApi`, `openPrintableReportPdf`).
- Nâng cấp `apps/web/src/features/admin/components/utility-consumption-chart.tsx`: hiển thị mốc đỉnh tiêu thụ điện động theo `isPeak` từ dữ liệu API thay vì hardcode `T7/26`.
- Nối `apps/web/src/features/admin/pages/reports-page.tsx` hoàn toàn sang `/api/v1/me/reports/*`:
  - Gỡ bỏ `SampleDataNotice` và toàn bộ dữ liệu mẫu (`sample-portal-data.ts`).
  - Bổ sung thanh lọc **Từ ngày**, **Đến ngày**, **Tầng**, **Phòng** và nút đặt lại; xử lý rõ trạng thái `403`, `<Skeleton />` lúc tải, lỗi kèm nút **Thử lại**, `<Spinner />` khi làm mới/xuất file và `toast.add(...)`.
  - Hiển thị đủ 2 tầng chỉ số (Lấp đầy, Lập hóa đơn, Đã phân bổ / Thực thu / Tiền thừa chờ xử lý, Công nợ & Quá hạn; Thu sổ quỹ không tính cọc, Chi vận hành & sửa chữa, Dòng tiền ròng, Điện/Nước thủ công), 4 biểu đồ (Đối soát Phát hành vs Đã phân bổ, Cơ cấu loại phí, Dòng tiền Thu–Chi sổ quỹ, Tiêu thụ Điện & Nước thủ công) và bảng **Tổng hợp theo phòng** có phân trang (`TablePagination`).
  - Nối thật 2 nút **Xuất Excel (CSV)** và **Tải báo cáo PDF**.

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 17/17 test files, 79/79 tests** (bổ sung `reports.domain.test.ts` và `reports.routes.test.ts`, kiểm chứng chặn `403` với `manager`/`resident`, lọc tầng/ngày/phòng, loại trừ `void`/`draft`/tiền cọc và xuất CSV/PDF có ghi audit).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 11 file backend & frontend tạo/sửa: **Pass (0 lỗi)**.

### 4. Lưu ý tích hợp & Bước tiếp theo
- Khởi động lại `@hkdn/api` (`npm run dev -w @hkdn/api`) để nạp module `reports` mới (`/me/reports/monthly`, `/me/reports/occupancy`, `/me/reports/export`).
- Các trang Admin Bên B còn lại cần nối API thật: **Đơn giá & Dịch vụ (`/admin/settings`)**.
- Cổng cư dân (`/resident`): Hóa đơn (`/me/resident/invoices`), Sự cố sửa chữa (`/me/resident/tickets*`), Bảng tin (`/me/resident/notices*`).

---

## 2026-11-25 (Cập nhật 3) — Thiết kế lại giao diện Nhân sự (`/admin/accounts`, `F04`) & đổi nhãn menu

### 1. Thay đổi Điều hướng & Route
- **`apps/web/src/features/admin/navigation/admin-navigation.ts`**:
  - Đổi nhãn menu từ **Tài khoản** → **Nhân sự** (giữ nguyên đường dẫn chính `/admin/accounts`, mã màn hình `F04`, quyền hiển thị `admin` & `manager`).
- **`apps/web/src/ported/routes.tsx`**:
  - Thay trang legacy `ported/admin/app/(admin)/staff/page` bằng `StaffPage` mới tại `apps/web/src/features/admin/pages/staff-page.tsx` (vẫn giữ redirect `/admin/staff` → `/admin/accounts`).

### 2. Frontend Nhân sự mới (`staff-api.ts` & `staff-page.tsx`)
- **`apps/web/src/features/admin/lib/staff-api.ts`**:
  - Tách API client nối thẳng các endpoint `/api/v1/me/tenant-memberships/*` hiện có (`members`, `roles`, `facilities`, `invitations`, `PATCH/DELETE /members/:id`), không sửa Backend.
- **`apps/web/src/features/admin/pages/staff-page.tsx`**:
  - Thiết kế lại toàn bộ bằng component chuẩn theo `AGENTS.md` và `docs/DESIGN.md`: `Alert`, `AlertDialog`, `Badge`, `Button`, `Card`, `Dialog`, `DropdownMenu`, `Field`, `Input`, `Select`, `Separator`, `Sheet`, `Skeleton`, `Spinner`, `Switch`, `Table`, `ToggleGroup`, `toast`, `StatusIndicator`, `TablePagination`.
  - Bố cục gồm: header 1 hành động chính Navy (**Thêm nhân sự** khi `canManage = true`, nhãn `Chỉ xem` cho `manager`), thanh 4 chỉ số tóm tắt (`Tổng nhân sự`, `Đang hoạt động`, `Chờ lời mời`, `Đình chỉ / Thu hồi`), thanh tìm kiếm + lọc trạng thái + lọc vai trò, bảng phân trang, `Sheet` chi tiết nhân sự bên phải, `Dialog` thêm/sửa nhân sự (chọn cơ sở bằng `<Switch />`), và `AlertDialog` xác nhận thu hồi quyền (thay `window.confirm`).

### 3. Kiểm thử đã chạy
- `npm run typecheck -w @hkdn/web`: **Pass**
- `npx eslint apps/web/src/features/admin/lib/staff-api.ts apps/web/src/features/admin/pages/staff-page.tsx apps/web/src/features/admin/navigation/admin-navigation.ts apps/web/src/ported/routes.tsx`: **Pass (0 lỗi)**
- `npm run build -w @hkdn/web`: **Pass**

### 4. Lưu ý tích hợp
- Dùng nguyên các endpoint `/api/v1/me/tenant-memberships/*` đang chạy ở `@hkdn/api`, không cần migration hay khởi động lại API.

---

## 2026-11-25 (Cập nhật 4) — Hoàn thiện Backend & nối Frontend Cấu hình cơ sở (`/admin/settings`, `A01 / B05` — `FR.09.2.1` + `FR.09.3.1`)

### 1. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611250001_property_settings_and_floors/`)
- Mở rộng bảng `Organization`: bổ sung `timezone` (mặc định `Asia/Ho_Chi_Minh`), `billingCloseDay` (`CHECK 1..28`, mặc định `25`), `dueDays` (`CHECK 0..60`, mặc định `5`), `updatedAt`.
- Thêm bảng `Floor` (`tenantId`, `name`, `sortOrder`, `createdAt`, `updatedAt`, unique `(tenantId, sortOrder)` và `(tenantId, name)`).
- Đã chạy `npm run db:validate` (**Pass**) và `npm run db:migrate` áp dụng thành công vào MySQL `hkdn_db`.

### 2. Backend (`apps/api/src/modules/settings/` & `apps/api/src/modules/pricing/`)
- **Module mới `settings` (`A01 / FR.09.2.1`):**
  - Thêm quyền `settings.read` (`admin` + `manager`) và `settings.manage` (**chỉ `admin`**) trong `apps/api/src/portal/context.ts`; mount `createSettingsRouter` vào `apps/api/src/portal/app.ts`.
  - Endpoints:
    - `GET /api/v1/me/property-settings` (`settings.read`) & `PATCH /api/v1/me/property-settings` (`settings.manage`, audit `settings.property.updated`).
    - `GET /api/v1/me/floors` (`settings.read`, tự động đồng bộ các tầng đang có từ `Room.floor` kèm đếm số phòng đang hoạt động).
    - `POST /api/v1/me/floors`, `PATCH /api/v1/me/floors/:id`, `DELETE /api/v1/me/floors/:id` (`settings.manage`): chặn đổi `sortOrder` hoặc xóa tầng khi đang có phòng gắn (`409`), ghi audit `settings.floor.*`.
- **Gia cố module `pricing` (`B05 / FR.09.3.1`):**
  - Bổ sung `hasEffectiveDateOverlap` và `validateMethodTiers` (kiểm tra `fixed` đúng 1 bậc `[0, ∞)`, `tiered` nối tiếp không chồng).
  - Chặn chồng khoảng hiệu lực (`409`) khi tạo/sửa `TariffPlan` cùng loại tiện ích và `ServiceRate` cùng dịch vụ.
  - Bổ sung `DELETE /api/v1/me/pricing/tariffs/:id`, `DELETE /api/v1/me/pricing/services/:id`, `PATCH/DELETE /api/v1/me/pricing/services/:id/rates/:rateId` — chặn sửa/xóa mọi bản ghi đã dùng trên hóa đơn phát hành (`usedOnIssuedInvoice = true` → `409`), chặn `403` với `manager`/`resident`.

### 3. Frontend Admin (`/admin/settings`)
- Tạo `apps/web/src/features/admin/lib/settings-api.ts` nối toàn bộ 2 tab sang `/api/v1/me/property-settings`, `/api/v1/me/floors`, `/api/v1/me/pricing/tariffs`, `/api/v1/me/pricing/services`.
- Nối hoàn toàn 7 file UI bỏ `SampleDataNotice`, `InlineActionFeedback` và `useAdminSampleStore`:
  - `settings-page.tsx`, `floor-dialog.tsx`
  - `pricing-management-panel.tsx`, `tariff-plan-dialog.tsx`, `tariff-tiers-sheet.tsx`, `service-dialog.tsx`, `service-rates-sheet.tsx`
- Dùng chuẩn component theo `AGENTS.md`: `Tabs`, `Card`, `Table`, `Field`, `Select`, `DatePicker`, `Switch`, `ToggleGroup`, `Badge`, `StatusIndicator`, `Dialog`, `Sheet`, `AlertDialog`, `Alert`, `Skeleton`, `Spinner`, `TablePagination`, `toast.add`.

### 4. Kiểm thử đã chạy
- `npm run db:validate` & `npm run db:migrate`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 20/20 test files, 89/89 tests** (bổ sung `settings.domain.test.ts`, `settings.routes.test.ts`, `pricing.routes.test.ts`).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 18 file backend & frontend tạo/sửa: **Pass (0 lỗi)**.

### 5. Lưu ý tích hợp & Bước tiếp theo
- **Khởi động lại `@hkdn/api`** (`npm run dev -w @hkdn/api`) để nạp Prisma Client mới (`Organization.timezone/billingCloseDay/dueDays`, `Floor`) và các route `/me/property-settings`, `/me/floors`, `/me/pricing/*`. Nếu trước đó server dev đang giữ khóa DLL trên Windows lúc `db:generate`, dừng server dev và chạy lại `npm run db:generate` rồi khởi động lại.
- Toàn bộ các trang Admin Bên B đã nối API thật; phần còn lại chính là **Cổng cư dân (`/resident`)**: Hóa đơn (`/me/resident/invoices`), Sự cố sửa chữa (`/me/resident/tickets*`), Bảng tin (`/me/resident/notices*`).

---

## 2026-11-25 (Cập nhật 5) — Xử lý dứt điểm 9 lỗi Critical (`C1`–`C9`) phần Admin của Người B

### 1. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611250002_person_b_critical_fixes/`)
- **`Invoice` (`C2`):** thêm `activeSlotKey String? @db.VarChar(80)` (`@@unique([tenantId, activeSlotKey])`), chuyển `@@unique([tenantId, billingPeriodId, contractId])` thành `@@index` để cho phép phát hành lại hóa đơn mới sau khi hủy (`void` → đặt `activeSlotKey = null`) mà vẫn khóa chặt tối đa 1 hóa đơn đang hiệu lực cho mỗi `(billingPeriodId, contractId)`.
- **`InvoiceLine` (`C3`):** thêm `sourceTicketId String? @db.Char(36)` + FK `SetNull` tới `Ticket` để truy vết dòng phụ thu sửa chữa và trả về `unbilled` khi hủy hóa đơn.
- **`Payment` (`C5`):** thêm `excessResolutionKind`, `excessResolvedAt`, `excessResolvedById`, `excessResolvedByName` để lưu vết bất biến việc xử lý tiền thừa.
- **`CashLedgerEntry` (`C6`):** thêm `adjustedFromId String? @db.Char(36)` và `idempotencyKey String? @db.VarChar(128)` (`@@unique([tenantId, idempotencyKey])`) để lưu Idempotency bền vững trong MySQL và kiểm soát tổng bù trừ theo bút toán gốc.
- Đã chạy `npm run db:validate` (**Pass**) và `npm run db:migrate` áp dụng thành công vào MySQL `hkdn_db`.

### 2. Backend (`@hkdn/api`) — Sửa `C1` đến `C9`
- **`C1` — Đổi biểu giá điện/nước & đơn giá dịch vụ theo thời hiệu (`pricing.domain.ts`, `pricing.routes.ts`):**
  - Bổ sung `subtractOneDayIso`; khi tạo biểu giá/mức giá dịch vụ mới có `validFrom > oldValidFrom`, tự động đóng `validTo = subtractOneDayIso(newValidFrom)` cho phiên bản đang mở (`validTo === null`) trong cùng transaction.
  - Cho phép `PATCH` cập nhật duy nhất trường `validTo` trên bản ghi đã `usedOnIssuedInvoice = true` (vẫn chặn `409` nếu đổi mức giá, bậc thang hoặc `validFrom`).
- **`C2` — Mở khóa 3 tầng sau khi hủy hóa đơn (`utilities.routes.ts`, `billing.domain.ts`, `billing.routes.ts`):**
  - `utilities.routes.ts`: `invoiceLine.count` loại trừ `invoice: { status: { not: 'void' } }`, cho phép sửa lại chỉ số điện/nước ngay sau khi hóa đơn bị `void`.
  - `billing.routes.ts`: `preflight` và `batch` loại trừ hóa đơn `void`; khi `void` xóa `activeSlotKey = null`; khi phát hành lại tự tăng hậu tố `-R2`, `-R3` cho `invoiceNumber` không bị đụng unique key.
- **`C3` — Nối phụ thu sửa chữa từ `Ticket` vào hóa đơn (`billing.routes.ts`):**
  - `preflight` & `batch` tự động lấy các `Ticket` có `surchargePayer = 'resident'`, `surchargeStatus = 'unbilled'`, `surchargeVnd > 0` của hợp đồng để sinh `InvoiceLine` (`kind = 'surcharge'`, `sourceTicketId`) và cập nhật `surchargeStatus = 'billed'`, `surchargeInvoiceId`; khi `void` hóa đơn tự hoàn `surchargeStatus = 'unbilled'`, `surchargeInvoiceId = null`.
- **`C4` — Phòng ở ghép ≥ 2 hợp đồng & ranh giới ngày kết thúc hợp đồng (`billing.domain.ts`, `billing.routes.ts`):**
  - Đổi điều kiện lọc hợp đồng sang nửa mở `endsOn: { gt: period.startsOn }` (hợp đồng kết thúc đúng ngày đầu kỳ không bị tính nhầm sang kỳ mới).
  - Bổ sung `splitSharedRoomAmountVnd` chia đều chi phí điện, nước và dịch vụ `per_room` cho các hợp đồng cùng phòng (phần dư làm tròn cộng vào slot đầu), kèm hậu tố `-S1`, `-S2` cho `invoiceNumber` để không vỡ batch cả tòa nhà.
- **`C5` — Xử lý tiền thừa hoàn quỹ & chặn gọi lặp (`payments.schemas.ts`, `payments.routes.ts`):**
  - Chặn `409` nếu `payment.excessResolved === true`; hỗ trợ `resolutionKind` (`refund` mặc định hoặc `external_settled`), lưu người/thời điểm xử lý và tự động ghi bút toán chi hoàn tiền thừa (`direction = 'out'`, `sourcePaymentId`) vào `CashLedgerEntry` trong cùng transaction.
- **`C6` — Sổ quỹ: chặn bù trừ vượt gốc / đệ quy / bút toán tự động & Idempotency lưu DB (`cash-ledger.domain.ts`, `cash-ledger.routes.ts`):**
  - Thay `idempotencyCache` trên RAM bằng cột `idempotencyKey` trong DB.
  - Bổ sung `canAdjustLedgerEntry`: chặn `409` khi bù trừ bút toán tự động từ Hóa đơn/Ticket, bù trừ chồng lên dòng bù trừ, hoặc tổng bù trừ vượt số tiền gốc còn lại; `buildCashLedgerSummary` và `buildMonthlyCashFlowSeries` trừ trực tiếp dòng bù trừ vào vế gốc thay vì thổi phồng cả Tổng thu lẫn Tổng chi.
- **`C7` — Báo cáo tháng đúng mốc cắt `to` & khớp hoàn thừa/bù trừ (`reports.routes.ts`, `reports.domain.ts`):**
  - Tính `paidAsOfCutoffByInvoice` tại mốc `filters.to`, loại bỏ fallback sai sang `inv.paidVnd` khi `payments` trong kỳ bằng rỗng, trừ tiền thừa đã hoàn (`excessVnd` khi `excessResolutionKind === 'refund'`) khỏi thực thu `receivedVnd`, và đồng bộ cách cộng sổ quỹ khi có bút toán bù trừ.
- **`C8` — Outbox Worker chạy nền thật sự (`apps/api/src/modules/outbox/`, `server.ts`, `app.ts`, `communications.routes.ts`):**
  - Xây dựng `outbox.worker.ts` + `outbox.routes.ts`: xử lý `invoice_pdf`, `debt_reminder`, `notice_delivery` (tôn trọng `visibleFrom`), `ticket_notification` với retry tối đa `MAX_OUTBOX_ATTEMPTS = 3` trước khi chuyển `failed`, kèm quét thu hồi thông báo hết hạn nguyên tử (`sweepExpiredPublishedNotices`).
  - Gắn `startOutboxWorker` vào `apps/api/src/portal/server.ts` và thêm `POST /api/v1/me/jobs/process`, `POST /api/v1/me/jobs/:id/retry` cho `admin`.
- **`C9` — Đính kèm PDF/ảnh an toàn, xem trước PDF & sửa thông báo nhiều tệp (`app.ts`, `communications.schemas.ts`, `cash-ledger.schemas.ts`):**
  - Nâng giới hạn JSON body lên `20mb` và trần chuỗi base64 lên `7_000_000` ký tự (đủ cho tệp 5 MB), đồng thời ép regex chặt `^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$` để chặn mọi URL ngoài / `javascript:` / SVG XSS.

### 3. Frontend Admin (`@hkdn/web`)
- **`tariff-plan-dialog.tsx` & `service-rates-sheet.tsx` (`C1`):** tự gợi ý ngày `validFrom` lớn hơn phiên bản đang mở để đóng nối tiếp mượt mà.
- **`cash-ledger-api.ts` & `cash-ledger-page.tsx` (`C6`):** đồng bộ cờ `canAdjust` / `remainingAdjustableVnd`, ẩn nút **Bù trừ** trên các dòng tự động hoặc dòng bù trừ.
- **`evidence-upload-field.tsx`, `evidence-preview-dialog.tsx`, `notice-composer-dialog.tsx` (`C9`):**
  - Đọc `FileReader.readAsDataURL` đầy đủ cho cả `application/pdf` (trước đây bỏ rỗng làm rớt tệp PDF), tắt mặc định nút ảnh mẫu thử nghiệm (`allowSample = false`).
  - Hỗ trợ xem trước PDF qua `<iframe>` + nút tải xuống và lọc whitelist scheme an toàn trong `EvidencePreviewDialog`.
  - Hỗ trợ quản lý danh sách tối đa 10 tệp đính kèm trong `NoticeComposerDialog`, giữ nguyên toàn bộ các tệp thứ 2..10 khi mở chỉnh sửa thông báo.

### 4. Kiểm thử đã chạy
- `npm run db:validate` & `npm run db:migrate`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run build -w @hkdn/api`: **Pass**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 21/21 test files, 95/95 tests** (bổ sung `outbox.worker.test.ts` và các kịch bản test hồi quy cho `C1`–`C9`).
- `npm run typecheck -w @hkdn/web` & `npm run build -w @hkdn/web`: **Pass**
- `npx eslint` trên toàn bộ 32 file backend & frontend tạo/sửa: **Pass (0 lỗi)**.

### 5. Lưu ý vận hành
- Dừng tiến trình dev `@hkdn/api` (nếu đang chạy), chạy `npm run db:generate` để cập nhật DLL Prisma trên Windows rồi khởi động lại `npm run dev -w @hkdn/api` để kích hoạt schema mới và `OutboxWorker`.


---

## 2026-11-26 — Xử lý dứt điểm toàn bộ nhóm lỗi High (`H1`–`H18`) phần Admin & điểm nối Bên A/B

### 1. Các quyết định nghiệp vụ đã chốt với User
1. **Phạm vi liên thông Bên A (`H3`, `H18`):** Sửa xuyên suốt cả phần chạm Bên A — loại bỏ các role thừa (`staff`, `accountant`, `technician`, `security`) khỏi `portal-auth.ts`, chuẩn hóa đồng nhất `admin`/`landlord`, và nối kiểm tra chặn chấm dứt hợp đồng khi còn công nợ hóa đơn, phụ thu sửa chữa chưa lập hóa đơn hoặc thiếu chỉ số điện/nước `move_out`.
2. **Dịch vụ theo hợp đồng (`H6`):** Tạo bảng `ContractService` (`contractId`, `serviceId`, `quantity`) kèm API/UI đăng ký dịch vụ trên từng hợp đồng; khi phát hành hóa đơn chỉ thu đúng dịch vụ và số lượng đã đăng ký (dịch vụ `per_room` tự chia đều giữa các hợp đồng cùng phòng có đăng ký).
3. **Đổi/hủy chi phí sửa chữa `expense` trên Ticket (`H15`):** Tự động ghi bút toán bù trừ ngược chiều (append-only, gắn `adjustedFromId` và `sourceTicketSeq`) vào `CashLedgerEntry` ngay trong cùng transaction khi hủy ticket hoặc đổi loại/số tiền chi phí từ `expense` sang `surcharge`/`none`/mức mới.
4. **Phạm vi người nhận thông báo (`H17`):** Nâng cấp Frontend `NoticeComposerDialog` hỗ trợ đủ 4 phạm vi (`all_residents`, `selected_residents`, `floor`, `rooms`) khớp 100% với Backend và bảo toàn `targetFilter` khi mở chỉnh sửa.

### 2. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611260001_person_b_high_fixes/`)
- **Bảng mới `ContractService` (`H6`):** lưu đăng ký dịch vụ theo hợp đồng (`tenantId`, `contractId`, `serviceId`, `quantity >= 1`), `@@unique([tenantId, contractId, serviceId])`, FK composite về `Contract` và `ServiceItem`.
- **`MeterReading` (`H9`):** thêm `updatedById`, `updatedByName`, `updatedAt` để lưu vết người chỉnh sửa chỉ số mà không ghi đè người nhập ban đầu (`actorId`/`actorName`).
- **`Payment` (`H10`):** thêm `@@unique([tenantId, externalReference])` chặn ghi thu trùng cùng mã giao dịch ngân hàng ở tầng CSDL.
- **`CashLedgerEntry` (`H10`, `H15`):** thêm `sourceTicketSeq Int?`, `@@unique([tenantId, sourcePaymentId, direction])` và `@@unique([tenantId, sourceTicketId, sourceTicketSeq])` bảo đảm chống ghi đúp sổ quỹ tự động đồng thời cho phép chuỗi bù trừ append-only theo thứ tự trên cùng một Ticket.
- Đã chạy `npm run db:validate` (**Pass**) và `prisma migrate deploy` áp dụng thành công vào MySQL `hkdn_db`.

### 3. Backend (`@hkdn/api`) — Chi tiết khắc phục `H1`–`H18`
- **Phân quyền & Chuẩn hóa Role (`H1`, `H2`, `H3`):**
  - `apps/api/src/portal/context.ts`: bổ sung `isAdminRole` (chấp nhận cả `'admin'` và `'landlord'`), `normalizeProductRole` (chỉ nhận `admin`/`manager`/`resident`), `toVietnamDateIso` & `toVietnamMonthKey` (`Asia/Ho_Chi_Minh`), tách quyền riêng `'billing.void'` và `'billing.periods.manage'` chỉ cấp cho `admin`.
  - `utilities.routes.ts`: khóa `POST /api/v1/me/billing-periods` cho `admin` (kiểm tra quyền trước khi parse schema); ẩn chuỗi `series` toàn tòa trong `GET /api/v1/me/meter-readings/summary` đối với `manager`; trả thêm `schedule: { billingCloseDay, dueDays }` trong `/me/meter-readings/options`.
  - `billing.routes.ts` & `billing.schemas.ts`: khóa `POST /api/v1/me/invoices/:id/void` cho `admin` + bắt buộc `If-Match` hợp lệ (`412` nếu thiếu); ẩn `estimatedTotalVnd`, `rentAmountVnd`, `unbilledSurchargeVnd` trong `GET /api/v1/me/invoices/preflight` đối với `manager`; bổ sung phân trang `page`/`pageSize` cho `GET /api/v1/me/invoices`.
  - `debts.routes.ts` & `debts.schemas.ts`: ẩn `hasPendingExcess`/`pendingExcessVnd` đối với `manager`; bổ sung phân trang `page`/`pageSize` cho `GET /api/v1/me/debts`.
- **Dịch vụ hợp đồng, Bậc thang, Lẻ kỳ & Xuất PDF (`H6`, `H7`, `H8`):**
  - `pricing.domain.ts`, `pricing.schemas.ts`, `pricing.routes.ts`: bắt buộc bậc cuối của biểu giá bậc thang phải có `toQuantity === null`; bổ sung lớp phòng thủ trong `calculateUtilityCharge` không bao giờ miễn phí phần vượt bậc cuối; bổ sung `computePeriodProration` tính tỷ lệ ngày ở thực tế trong kỳ và chia ngưỡng bậc thang theo tỷ lệ ngày lẻ kỳ; thêm endpoints `GET /api/v1/me/contracts/:contractId/services` (`contract.read`) và `PUT /api/v1/me/contracts/:contractId/services` (`contract.manage`).
  - `portal/validation.ts` & `portal/app.ts`: hỗ trợ truyền `services` khi tạo hợp đồng (`POST /api/v1/me/rooms/:roomId/residents`) và trả danh sách dịch vụ đăng ký trong `GET /api/v1/me/contracts`.
  - `billing.routes.ts` & `billing.pdf.ts` (mới): chỉ tính phí các dịch vụ có trong `ContractService` theo đúng `quantity` (chia đều dịch vụ `per_room` khi nhiều hợp đồng cùng phòng cùng đăng ký); tách từng bậc thang thành các dòng `InvoiceLine` độc lập kèm giải trình khoảng bậc; áp dụng tính tiền lẻ kỳ (`proration`) cho tiền phòng, bậc thang điện/nước và dịch vụ tháng; hỗ trợ tải trực tiếp file nhị phân `%PDF-1.4` qua `GET /api/v1/me/invoices/:id/pdf?format=pdf`.
- **Chuỗi chỉ số & Chống ghi thu trùng (`H9`, `H10`, `H12`):**
  - `utilities.routes.ts`: chặn truyền `previousReadingId` trỏ về kỳ cũ bỏ qua bản ghi mới nhất của phòng (`409`); ghi `updatedById`, `updatedByName`, `updatedAt` khi chỉnh sửa chỉ số.
  - `payments.routes.ts`: kiểm tra trùng `externalReference` trong phạm vi `tenantId` (`409`); đối chiếu toàn diện payload (`invoiceId`, `amountVnd`, `channel`, `externalReference`, `reason`, `evidenceCode`) trên `idempotencyKey`; chặn thu tiền trên hóa đơn `draft` (`409`); bắt buộc header `If-Match` hợp lệ (từ chối rỗng hoặc `*` với `412`). (`H12` đã lưu DB bền vững qua cột `CashLedgerEntry.idempotencyKey`).
- **Báo cáo tháng, Ticket, Thông báo & Quyết toán (`H13`–`H18`):**
  - `reports.domain.ts`, `reports.routes.ts`, `cash-ledger.routes.ts`: tự động truy vết bút toán gốc qua chuỗi `adjustedFromId` (`enrichWithLedgerChain`) để nhận diện đúng bù trừ tiền cọc (không bị rơi vào chi vận hành) và tính `depositExcludedVnd` ròng; tính tỷ lệ lấp đầy theo khoảng `[from, to]`; giữ nguyên chi phí sửa chữa `sourceTicketId` của phòng khi lọc theo Tầng/Phòng; cắt ngày/tháng theo múi giờ `Asia/Ho_Chi_Minh`; đồng bộ gom nhóm biểu đồ đối soát theo `issuedAt`; giữ 24 tháng **mới nhất** (`slice(-maxMonths)`); chống CSV Formula Injection (`=`, `+`, `-`, `@`).
  - `tickets.domain.ts`, `tickets.schemas.ts`, `tickets.routes.ts`: tự động sinh bút toán bù trừ `adjustedFromId` trong `CashLedgerEntry` khi đổi chi phí `expense` hoặc hủy ticket (`H15`) và reset phụ thu `unbilled` về `'none'` khi hủy ticket; bắt buộc `durationSeconds` cho video, kiểm tra magic bytes nhị phân (JPEG/PNG/WebP/MP4/WebM), đối chiếu `byteSize` thực tế và đọc trực tiếp thời lượng từ box `mvhd` của MP4 trên server, nâng trần payload hỗ trợ đủ **5 ảnh (5 MB/ảnh) + 1 video ≤ 30s (15 MB)** (`H16`).
  - **Cập nhật chữ ký 3 Public Interfaces Quyết toán (`H18`):**
    - `getLatestRoomReadings(tx, actor, tenantId, roomId, { purpose?: 'move_out' | 'period_close', contractId?: string })`
    - `getContractOutstandingDebt(tx, actor, tenantId, contractId)`
    - `getContractUnbilledTicketSurcharges(tx, actor, tenantId, contractId)`
    - Cả 3 nhận `Prisma.TransactionClient | PrismaClient`, kiểm tra quyền `actor` (`admin`/`landlord`/`manager` đang `active`), và đã được nối trực tiếp vào `PATCH /api/v1/me/contracts/:id/terminate` và `POST /api/v1/me/rooms/:roomId/terminate` trong `apps/api/src/portal/app.ts` (chặn `409` nếu còn nợ hóa đơn, còn phụ thu sửa chữa chưa lập hóa đơn, hoặc chưa chốt đủ chỉ số điện & nước `move_out`, đồng thời khóa `lockedForBilling = true` các chỉ số `move_out` khi hoàn tất chấm dứt).

### 4. Frontend (`@hkdn/web`) — Chi tiết khắc phục `H1`–`H18`
- **Đồng bộ cơ sở, Role & Điều hướng (`H3`, `H4`, `H5`):**
  - Tạo `apps/web/src/features/admin/lib/tenant-context.ts` làm nguồn chân lý duy nhất để chuẩn hóa role và chọn `tenantId` trên `AdminLayout` cùng toàn bộ 9 API clients (`settings-api`, `staff-api`, `billing-api`, `debts-api`, `cash-ledger-api`, `reports-api`, `tickets-api`, `notices-api`, `utilities-api`) và `contracts-page.tsx` (tự động đồng bộ `localStorage` khi trống hoặc lệch membership).
  - `portal-auth.ts`, `admin-layout.tsx`, `routes.tsx`, `admin-navigation.ts`: chỉ cho phép `admin`/`landlord`/`manager` có membership hợp lệ vào cổng Admin (chặn tài khoản không có membership); redirect `/admin/organizations` về `/admin/settings`; mở `/admin/settings` ở chế độ chỉ xem cho `manager` (`H5`).
- **Ẩn thao tác/số liệu vượt quyền `manager` (`H1`, `H2`):**
  - `meter-readings-page.tsx`: ẩn nút **Tạo kỳ tháng này** và biểu đồ tiêu thụ toàn tòa đối với `manager`; tính chu kỳ kỳ tính phí theo đúng `billingCloseDay` & `dueDays` của cơ sở.
  - `invoice-detail-sheet.tsx`, `invoices-page.tsx`, `invoice-batch-dialog.tsx`: ẩn nút **Hủy hóa đơn** và cột tiền dự kiến đối với `manager`.
- **Dịch vụ hợp đồng, In PDF an toàn & Xử lý tiền thừa (`H6`, `H8`, `H11`):**
  - `contracts-page.tsx`: bổ sung chọn dịch vụ & số lượng đăng ký khi tạo hợp đồng mới và cập nhật dịch vụ đăng ký trong Sheet chi tiết hợp đồng cho `admin`.
  - `billing-api.ts`: thay hoàn toàn `document.write` + `noopener` bằng `escapeHtml` toàn bộ trường dữ liệu + mở qua `Blob` URL (`openPrintableInvoicePdf`) và hỗ trợ tải file PDF nhị phân (`downloadInvoicePdfFileApi`), triệt tiêu XSS và lỗi tab trắng trên trình duyệt hiện đại.
  - `debts-page.tsx`: gọi `fetchPaymentExceptionsApi('false')` cho `admin` và hiển thị khu vực **Khoản thu thừa chờ xử lý** để hoàn tiền / xác nhận đối trừ trực tiếp ngay trên trang Công nợ.
- **Ticket Media & Phạm vi Thông báo (`H16`, `H17`):**
  - `ticket-composer-dialog.tsx`: hỗ trợ đính kèm tối đa **5 ảnh (≤ 5 MB/ảnh) + 1 video ≤ 30 giây (≤ 15 MB)** có đo thời lượng video tự động trên trình duyệt trước khi gửi.
  - `notice-composer-dialog.tsx`, `notices-page.tsx`, `notice-detail-sheet.tsx`, `notices-api.ts`, `sample-portal-data.ts`: hỗ trợ đầy đủ 4 phạm vi người nhận (`Toàn cơ sở`, `Theo tầng`, `Theo phòng`, `Chọn cư dân`) và giữ nguyên `targetFilter` khi mở chỉnh sửa.

### 5. Kiểm thử đã chạy
- `npm run db:validate` & `prisma migrate deploy`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run typecheck -w @hkdn/web`: **Pass (0 lỗi)**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 21/21 test files, 96/96 tests** (đã cập nhật và bổ sung kịch bản kiểm thử hồi quy cho `H1`, `H2`, `H6`, `H7`, `H8`, `H9`, `H10`, `H13`, `H15`, `H16`, `H18`).
- `npx eslint` trên toàn bộ 53 file Backend & Frontend tạo/sửa: **Pass (0 lỗi, 0 cảnh báo)**.
- `npm run build -w @hkdn/api` & `npm run build -w @hkdn/web`: **Pass**.

---

## 2026-11-26 (Cập nhật 2) — Xử lý dứt điểm toàn bộ nhóm lỗi Medium (`M1`–`M11`) & Low (`L2`)

### 1. Các quyết định nghiệp vụ đã chốt với User
1. **`L1` (Nghiệm thu `completed` trên Ticket):** Giữ `rating` (1–5 sao) là **tùy chọn** khi cư dân nghiệm thu hoàn tất, không ép bắt buộc chấm sao.
2. **`M2` (`AdminSampleStoreProvider` & dữ liệu mẫu):** Gỡ hẳn `AdminSampleStoreProvider`, `SampleDataNotice`, `previewRole` và toàn bộ nhánh fallback dữ liệu mẫu runtime; vận hành 100% qua API thật (`/api/v1`) dưới sự bảo vệ của `PortalSessionGate`.
3. **`M9` (Phân công & trạng thái Kanban của Ticket):** Tự chuyển `new -> assigned` khi gán nhân sự hoặc thợ ngoài; bắt buộc có nhân sự đang hoạt động (`User.status = 'active'`) hoặc ghi chú thợ ngoài đối với các trạng thái xử lý (`assigned`, `in_progress`, `awaiting_acceptance`); chặn gỡ trắng người phụ trách khi đang ở trạng thái xử lý nếu không có người thay thế hoặc thợ ngoài.

### 2. Database Schema & Migration (`database/schema.prisma`, `database/migrations/202611260002_person_b_medium_fixes/`)
- **`ServiceItem` & `ServiceRate` (`M3`):** thêm `version Int @default(1)` và `updatedAt DateTime @default(now()) @updatedAt` để phục vụ kiểm soát đồng thời `ETag` / `If-Match`.
- **`Notice` (`M3`, `M11`):** thêm `lockVersion Int @default(1)` và `recipientSnapshotted Boolean @default(false)`.
- **`NoticeRecipient` (`M11`):** thêm các cột đóng băng thông tin người nhận tại thời điểm phát hành: `userId String? @db.Char(36)`, `residentName String? @db.VarChar(120)`, `roomCode String? @db.VarChar(40)`, `floor Int?`.
- **`NoticeRead` (`M11`):** thêm `readRevision Int @default(1)` để theo dõi trạng thái đã đọc theo từng phiên bản (`Notice.revision`) của thông báo.
- Đã chạy `npm run db:validate` (**Pass**) và `npm run db:migrate` áp dụng thành công trên MySQL `hkdn_db`.

### 3. Backend (`@hkdn/api`) — Chi tiết khắc phục `M3`, `M4`, `M6`–`M11`, `L2`
- **Kiểm soát đồng thời `ETag` / `If-Match` (`M3`):**
  - `pricing.domain.ts` & `pricing.routes.ts`: phát hành `ETag` (`W/"tp-..."`, `W/"svc-..."`, `W/"sr-..."`), kiểm tra `If-Match` (`412` khi xung đột phiên bản hoặc gửi `*`) và tăng `version` trên toàn bộ thao tác `PATCH`/`DELETE` của `TariffPlan`, `ServiceItem`, `ServiceRate`.
  - `utilities.routes.ts`: gắn `etag` vào từng bản ghi chỉ số trả về và từ chối `If-Match: *` hoặc lệch phiên bản (`412`) trên `PATCH /api/v1/me/meter-readings/:id`.
  - `communications.domain.ts` & `communications.routes.ts`: phát hành `ETag` (`W/"ntc-${id}-v${lockVersion}"`), kiểm tra `If-Match` (`412`) và tăng `lockVersion` trên `PATCH /api/v1/me/notices/:id`, `POST /api/v1/me/notices/:id/publish`, `POST /api/v1/me/notices/:id/withdraw`, `DELETE /api/v1/me/notices/:id` (và trong `sweepExpiredPublishedNotices`).
- **Ràng buộc biểu giá & dịch vụ (`M4`):**
  - `pricing.routes.ts`: chặn thay đổi `billingBasis` (`409`) khi dịch vụ đã có mức giá gắn cờ `usedOnIssuedInvoice = true`.
  - `pricing.domain.ts`: bắt buộc phương thức `tiered` phải có **tối thiểu 2 bậc**; kiểm tra trùng `position` tường minh trước khi kiểm tra tính liên tục bậc thang để trả thông điệp lỗi chính xác.
- **Tách ảnh base64 khỏi API danh sách, phân trang & chặn trùng `move_out` (`M6`, `M7`):**
  - `utilities.schemas.ts` & `utilities.routes.ts`: bổ sung phân trang `page`/`pageSize` cho `GET /api/v1/me/meter-readings`, loại bỏ cột `evidenceDataUrl` khỏi truy vấn danh sách (`evidencePreviewUrl: null`), chỉ trả ảnh đầy đủ ở `GET /api/v1/me/meter-readings/:id`; chặn ghi trùng chỉ số `move_out` cho cùng `(tenantId, roomId, contractId, utility)` (`409`).
  - `billing.routes.ts`: tách `evidenceDataUrl` của chỉ số điện/nước và phiếu thu khỏi `GET /api/v1/me/invoices` (`invoiceListInclude`), chỉ tải đầy đủ ảnh chứng từ ở `GET /api/v1/me/invoices/:id` và `/pdf`.
- **Hợp đồng hiện hành & điều phối Ticket (`M8`, `M9`):**
  - `tickets.routes.ts`: bổ sung điều kiện `startsOn <= hôm nay` (`pickCurrentStartedContract`) ở mọi điểm tra cứu hợp đồng của phòng/cư dân để không bao giờ gắn nhầm sự cố hay phụ thu sang hợp đồng tương lai chưa nhận phòng (`M8`).
  - Kiểm tra `User.status = 'active'` khi tải danh sách và khi gán người xử lý; tự chuyển trạng thái `new -> assigned` khi có người phụ trách/thợ ngoài; trả `422` nếu chuyển sang `assigned` / `in_progress` / `awaiting_acceptance` mà trống cả `assigneeId` lẫn `externalContractorNote`, hoặc gỡ trắng người phụ trách khi đang ở các trạng thái này (`M9`).
- **Thông báo: `GET` idempotent, đóng băng người nhận & tính lại đã đọc theo phiên bản (`M10`, `M11`):**
  - `communications.routes.ts` & `outbox.worker.ts`: gỡ hoàn toàn ghi DB `autoWithdrawExpiredNotices` khỏi các handler `GET` (giữ `GET` an toàn/idempotent, không bao giờ ghi trùng `AuditEvent` khi nhiều người mở cùng lúc; hiển thị trạng thái hiệu lực hết hạn ngay lập tức và để `OutboxWorker.sweepExpiredPublishedNotices` cập nhật DB + ghi `notices.auto_withdrawn` nguyên tử một lần).
  - `communications.domain.ts` & `communications.routes.ts`: bắt buộc cư dân phải có phòng đang thuê thực tế (`roomCode !== null`) mới được nhận thông báo ở mọi phạm vi kể cả `all_residents`; đóng băng danh sách cư dân mục tiêu (`NoticeRecipient` + `recipientSnapshotted = true`) ngay khi phát hành/cập nhật thông báo để số liệu lịch sử không biến động khi cư dân chuyển đi/đến; đối chiếu `NoticeRead.readRevision >= Notice.revision` để tự động tính lại trạng thái chưa đọc khi ban quản lý phát hành bản sửa đổi mới (`v2`, `v3`, ...).
- **Bảo vệ xuất CSV (`L2`):**
  - `reports.domain.ts`: mở rộng `csvEscape` trung hòa cả chuỗi có khoảng trắng/tab/carriage-return đứng trước ký tự công thức Excel (`=`, `+`, `-`, `@`).

### 4. Frontend (`@hkdn/web`) — Chi tiết khắc phục `M1`–`M5`, `M7`, `M9`, `L2`
- **Tự động gia hạn phiên làm việc 15 phút (`M5`):**
  - `apps/web/src/features/admin/lib/tenant-context.ts` & `PortalSessionGate.tsx`: bổ sung `refreshPortalSession` và wrapper `fetchWithSessionRefresh` đồng bộ đa tab qua `navigator.locks` + cửa sổ ân hạn `localStorage` để tự làm mới phiên khi gặp `401` và chủ động gia hạn định kỳ mỗi 12 phút khi tab đang mở; áp dụng xuyên suốt trên cả 9 API clients và `contracts-page.tsx`.
- **Xóa triệt để store dữ liệu mẫu & chuẩn hóa trạng thái lỗi UI (`M1`, `M2`, `L2`):**
  - Xóa vĩnh viễn `admin-sample-store.tsx` và `sample-data-notice.tsx`; rút gọn `sample-portal-data.ts` chỉ còn kiểu dữ liệu & hằng số danh mục; gỡ `previewRole` khỏi `admin-layout.tsx` và truyền tên cơ sở thật (`facilityName`) xuống `tickets-page.tsx` & `notices-page.tsx` thay cho `FACILITY_SUMMARY.name` (`L2`).
  - `debts-page.tsx`, `cash-ledger-page.tsx`, `invoices-page.tsx`, `meter-readings-page.tsx`: bổ sung `<Alert variant="destructive">` kèm nút **Thử lại** khi tải dữ liệu lỗi và ẩn các thẻ KPI `0 ₫` giả để không gây hiểu nhầm "không có công nợ" (`M1`); tải chi tiết hóa đơn/ảnh đồng hồ on-demand (`fetchInvoiceByIdApi`, `fetchMeterReadingByIdApi`) khớp với `M6`.
- **Gửi `If-Match`, khóa đơn vị tính & cấu hình bậc thang trực tiếp (`M3`, `M4`, `M7`, `M9`):**
  - `utilities-api.ts`, `settings-api.ts`, `notices-api.ts` cùng các dialog/sheet tương ứng: truyền đầy đủ `If-Match` trên mọi thao tác cập nhật/xóa/thu hồi.
  - `service-dialog.tsx`: khóa chỉnh sửa `billingBasis` khi dịch vụ đã áp dụng trên hóa đơn phát hành (`M4`).
  - `tariff-plan-dialog.tsx`: tích hợp bảng cấu hình các bậc lũy tiến (tối thiểu 2 bậc, bậc cuối `∞`) ngay khi tạo mới biểu giá bậc thang thay vì lưu tạm 1 bậc phẳng (`M4`).
  - `manual-reading-dialog.tsx`: lọc danh sách hợp đồng theo đúng `roomId` đang chọn khi chốt `move_out` (`M7`).
  - `ticket-detail-sheet.tsx` & `tickets-page.tsx`: tự chuyển trạng thái sang `Phân công` khi chọn người phụ trách trên ticket mới và yêu cầu chọn người xử lý trước khi chuyển nhanh trên bảng Kanban (`M9`).

### 5. Kiểm thử đã chạy
- `npm run db:validate` & `npm run db:migrate`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run typecheck -w @hkdn/web`: **Pass (0 lỗi)**
- `npm test -w @hkdn/api` (`vitest run`): **Pass — 21/21 test files, 100/100 tests** (đã bổ sung kiểm thử hồi quy cho `M3`, `M4`, `M6`, `M7`, `M8`, `M9`, `M10`, `M11`, `L2`).
- `npx eslint` trên toàn bộ 51 file Backend & Frontend chỉnh sửa: **Pass (0 lỗi, 0 cảnh báo)**.
- `npm run build -w @hkdn/api` & `npm run build -w @hkdn/web`: **Pass**.

---

## 2026-11-26 — Chuyển toàn bộ lưu trữ hình ảnh và tệp đính kèm sang Cloudflare R2 (`ADR-008`, `FR.09.5.1`)

### 1. Database & Migration (MySQL + Prisma)
- **Schema (`database/schema.prisma`) & Migration (`database/migrations/202611260003_cloudflare_r2_files/migration.sql`):**
  - Tạo bảng trung tâm `FileObject` lưu metadata (`tenantId`, `uploadedById`, `purpose`, `storageProvider`, `bucket`, `objectKey`, `fileName`, `mimeType`, `mediaKind`, `byteSize`, `checksumSha256`, `status`).
  - Xóa hoàn toàn 7 cột base64 cũ (`User.avatarDataUrl`, `MeterReading.evidenceDataUrl`, `Payment.evidenceDataUrl`, `CashLedgerEntry.evidenceDataUrl`, `Ticket.evidenceDataUrl`, `TicketAttachment.dataUrl`, `NoticeAttachment.dataUrl`) và thay bằng khóa ngoại (`avatarFileId`, `evidenceFileId`, `fileId`) trỏ tới `FileObject`.
  - Đã chạy `prisma validate` và `prisma migrate deploy` thành công trên MySQL `hkdn_db`.
- **Cấu hình môi trường (`.env.example`):** bổ sung `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_PRESIGNED_TTL_SECONDS`.

### 2. Backend (`@hkdn/api`) — Cloudflare R2 Adapter & Module `files`
- **Adapter (`apps/api/src/infrastructure/storage/r2-storage.ts`):** dùng `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (Private Bucket + Presigned GET URL ngắn hạn), fallback `InMemoryObjectStorageAdapter` trong unit test.
- **Module `apps/api/src/modules/files/` (`files.domain.ts`, `files.routes.ts`, `index.ts`):**
  - `POST /api/v1/me/files/upload` (`multipart/form-data`): kiểm tra quyền theo `purpose`, xác thực magic-bytes (JPEG/PNG/WebP/PDF/MP4/WebM), kiểm tra dung lượng (avatar ≤ 2 MB, ảnh/PDF ≤ 5 MB, video ≤ 15 MB), tính SHA-256, đẩy lên R2, lưu `FileObject`, ghi audit `files.uploaded`.
  - `GET /api/v1/me/files/:id/url`: kiểm tra quyền đối tượng liên quan cho `admin`/`manager`/`resident` (chặn `manager` xem `ledger_evidence`, chặn `resident` xem tệp người khác/hóa đơn nháp, ghi `files.access.denied`) rồi cấp Presigned GET URL.
  - Public helpers: `assertAvailableFile`, `signFileUrl`, `signFileUrlMap`.
- **Chuyển đổi 7 luồng API (`portal/app.ts`, `utilities`, `billing`, `payments`, `cash-ledger`, `tickets`, `communications`):** xác minh `fileId`/`evidenceFileId`/`avatarFileId` trước khi liên kết và trả Presigned GET URL trên response; hạ giới hạn JSON body từ `35mb` xuống `2mb`.

### 3. Frontend (`@hkdn/web`) — Xem trước cục bộ & Deferred Upload khi xác nhận
- Tạo `apps/web/src/lib/files-api.ts` (`uploadFileApi`, `refreshFileUrlApi`).
- Cập nhật `EvidenceUploadField` và `EvidencePreviewDialog`: chọn tệp chỉ tạo xem trước cục bộ (`URL.createObjectURL`, tự thu hồi khi gỡ/unmount), hỗ trợ xem ảnh/PDF/video qua Presigned `https://` URL.
- Cập nhật 5 dialog (`manual-reading-dialog`, `manual-payment-dialog`, `cash-entry-dialog`, `notice-composer-dialog`, `ticket-composer-dialog`) và `tai-khoan/page.tsx` (avatar): chỉ tải tệp lên Cloudflare R2 khi người dùng bấm nút **Xác nhận / Lưu / Tải lên**.

### 4. Kiểm thử đã chạy
- `npm run db:validate` & `npx prisma migrate deploy`: **Pass**
- `npm run typecheck -w @hkdn/api` & `npm run typecheck -w @hkdn/web`: **Pass (0 lỗi)**
- `npm test -w @hkdn/api`: **Pass — 23/23 test files, 107/107 tests** (gồm `files.domain.test.ts` và `files.routes.test.ts`)
- `npx eslint` trên toàn bộ file mới/chỉnh sửa: **Pass (0 lỗi)**
- `npm run build -w @hkdn/api` & `npm run build -w @hkdn/web`: **Pass**.


---

## 2026-11-27 → 2026-12-06 — Bố cục Admin `dashboard-01`, Chat phòng, Giữ chỗ & Vòng đời Hợp đồng/Quyết toán (Bên A & Bên B)

### 1. Giao diện Admin `dashboard-01` & Hạ tầng Docker (Thi — `440762e`, `42ee61a`)
- Chuyển khung giao diện Admin (`admin-layout.tsx`, `admin-sidebar.tsx`) sang phong cách **shadcn `dashboard-01`**: `Sidebar variant="inset"`, `collapsible="icon"`, `NavUser` dropdown ở footer, bỏ mã `screenCode` trên thanh tiêu đề và sửa lỗi thanh cuộn ngang `DropdownMenu`.
- Cập nhật `compose.yaml` bổ sung 6 biến môi trường Cloudflare R2 (`R2_*`).

### 2. Đặt cọc giữ phòng, Chat phòng SSE, Quyết toán & Yêu cầu thanh toán (Quang — `2a4b872`, `d3d9d54`, `2ea2738`)
- **Database & Migrations (4 migrations MySQL):**
  - `20261202120000_room_chat`: thêm bảng `RoomChatMessage`.
  - `20261203190000_room_reservation`: thêm bảng `RoomReservation` (đặt cọc giữ chỗ có thời hạn, chuyển hợp đồng, hủy).
  - `20261205190000_contract_settlement`: thêm bảng `ContractSettlement`, cột hủy/hoàn cọc trên `RoomReservation` và `Contract.depositPaidVnd`.
  - `20261205200000_resident_payment_requests`: thêm bảng `PaymentRequest` và thông tin tài khoản nhận chuyển khoản trên `Organization`.
- **Backend (`portal/app.ts`, `communications.routes.ts`, `payments.routes.ts`, `utilities.routes.ts`, `r2-storage.ts`, `files.routes.ts`):**
  - Bổ sung `LocalObjectStorageAdapter` lưu tệp cục bộ `.local/uploads` + signed URL HMAC (`GET /api/v1/me/files/local-content`) làm fallback dev khi chưa cấu hình Cloudflare R2.
  - Thêm cụm API **Room Chat SSE**: `GET /mc/chat/rooms`, `GET /mc/chat/rooms/:roomId/unread`, `GET/POST /mc/chat/rooms/:roomId/messages`, `GET /mc/chat/rooms/:roomId/events`.
  - Thêm cụm API **Đặt cọc giữ chỗ**: `GET /me/reservations`, `POST /me/rooms/:id/reservations`, `POST /me/reservations/:id/cancel`, `POST /me/reservations/:id/convert`.
  - Hoàn thiện **vòng đời hợp đồng & quyết toán**: `PATCH /me/contracts/:id/renew`, `GET /me/contracts/:id/settlement-preview`, `POST /me/contracts/:id/settlement` (hỗ trợ 2 chế độ `manual` và `paid_invoice` kèm `previewKey` SHA-256), khóa trực tiếp endpoint `terminate` (`409`) để bắt buộc đi qua quyết toán.
  - Thêm ước tính chỉ số điện nước (`GET /me/meter-readings/estimate`, `GET /me/resident/meter-readings`) và yêu cầu báo trả tiền mặt từ cư dân (`POST /me/resident/invoices/:id/payment-requests`); vô hiệu hóa luồng test/sandbox payment (`403` cho `/test-payment` và `/sandbox-payment`).
- **Frontend:** Khởi tạo `ReservationsManager` (`/admin/reservations`), `RoomChatWidget.tsx`, `resident-invoice-card.tsx`, `resident-live-data.tsx`, và kết nối quy trình quyết toán/gia hạn trong `contracts-page.tsx`.

---

## 2026-12-08 — Cổng cư dân 4 tab Responsive, Tích hợp ApiPay VietQR/Webhook, Chat Bubble & Khắc phục Audit P0/P1 (Thi — `4f39f9f`, `d7aea38`, `2bf9dbd`, `67a81f8`, `976711e`)

### 1. Cổng Cư dân hoàn chỉnh Mobile + Desktop (`4f39f9f`, `2bf9dbd`)
- Tạo layout chung `ResidentLayout.tsx` (nested routes `/resident`, `/resident/notices`, `/resident/tickets`, `/resident/account`) để chuyển tab không bị re-mount thanh điều hướng và session.
- **Responsive Mobile & Desktop (`ResidentPortalShell.tsx`):** Mobile dùng bottom nav 4 tab (`Trang chủ`, `Bảng tin` có badge chưa đọc, `Sửa chữa`, `Tài khoản`); Desktop (`>= lg`) dùng thanh nav ngang căn giữa `max-w-5xl`, bố cục 2 cột trên Trang chủ & Tài khoản, `Sheet` sự cố trượt bên phải trên Desktop / dưới lên trên Mobile.
- Bổ sung đủ 4 màn hình live API: Trang chủ (căn hộ, hợp đồng, công nợ `ResidentDebtCard`, hóa đơn + ảnh công tơ + tải PDF, biểu đồ điện/nước), Bảng tin (`/resident/notices`), Báo cáo sự cố (`/resident/tickets` — ảnh/video, nghiệm thu 1–5 sao hoặc làm lại), Tài khoản (`/resident/account` — avatar R2, họ tên, hồ sơ cư trú, đổi mật khẩu).
- Cài component **shadcn `Bubble`** (`apps/web/src/components/ui/bubble.tsx`) và chuẩn hóa `RoomChatWidget.tsx` dùng chung cho cả Admin và Resident; tối ưu SSE chỉ mở theo phòng đang xem (tránh cạn 6 kết nối HTTP/1.1 của trình duyệt).

### 2. Tích hợp Thanh toán Ngân hàng VietQR & Webhook Tự động (ApiPay) (`d7aea38`)
- **Database & Migrations (2 migrations MySQL):**
  - `20261208170000_apipay_bank_payments`: thêm bảng `BankWebhookEvent` và các cột ApiPay trên `PaymentRequest` (`providerPublicId`, `paymentCode`, `payUrl`, `qrUrl`, `bankCode`, `accountNumber`, `transferContent`, `expiresAt`).
  - `20261208173500_payment_channel_apipay_check`: cập nhật `CHECK` constraint `Payment_amounts_check` cho phép kênh `'bank_apipay'` song song với `'cash'` và `'bank_manual'`.
- **Backend (`apps/api/src/modules/payments/apipay.client.ts`, `apipay.webhook.ts`, `payments.routes.ts`, `portal/app.ts`):**
  - Biến môi trường `.env`: `APIPAY_BASE_URL`, `APIPAY_ACCESS_KEY`, `APIPAY_SECRET_KEY`, `APIPAY_BANK_PUBLIC_ID`, `APIPAY_WEBHOOK_SECRET`.
  - Cư dân tạo phiên VietQR (`POST /api/v1/me/resident/invoices/:id/apipay-payment`, TTL 30 phút, mã đối soát `HKDN[A-Z0-9]{10}`), xem trạng thái qua `GET /api/v1/me/resident/invoices/:id/apipay-payment`.
  - Endpoint `POST /api/v1/webhooks/apipay` (mount trước `express.json()` và CSRF Origin check, rate limit `120 req/phút`): xác thực HMAC-SHA256 header `ApiPay-Signature`, chống trùng theo `(provider, transactionId)`, bỏ qua sandbox, khóa `Organization FOR UPDATE`, tự động gạch nợ, tạo `Payment` (`bank_apipay`), ghi `CashLedgerEntry`, cập nhật `Invoice` & `PaymentRequest`, ghi `AuditEvent('payments.apipay.reconciled')` (xử lý cả trường hợp tiền về sau khi hóa đơn đã `void` bằng bút toán treo chờ hoàn).
  - Admin xem lịch sử webhook qua `GET /api/v1/me/apipay-webhooks` (`ApiPayWebhooksPanel` trên `/admin/invoices`, chặn `manager`).

### 3. Khắc phục Audit P0/P1, Thành viên Hợp đồng, Outbox Email SMTP & Biểu đồ Hóa đơn (`67a81f8`, `976711e`)
- **Database (`20261208200000_contract_participants_and_fks`):** thêm bảng `ContractParticipant`, bổ sung khóa ngoại SQL cho `RoomReservation`, `ContractSettlement`, `PaymentRequest`, `RoomChatMessage`; xóa `database/internal/schema.prisma` (chỉ giữ tài liệu PostgreSQL tham khảo).
- **Nghiệp vụ & Bảo mật (`67a81f8`):**
  - Khắc phục `proration` tiền thuê phòng (`rentVnd`), sửa lỗi múi giờ tổng hợp biểu đồ tháng sang `Asia/Ho_Chi_Minh`, tách tiền cọc giữ phòng khỏi doanh thu vận hành trên báo cáo tháng, bổ sung đóng kỳ thanh toán `POST /me/billing-periods/:id/close`.
  - Chặn cư dân tự kích hoạt `issueBatch` qua `/me/resident/invoices/current`; buộc `manager` tạo hợp đồng ở trạng thái `pending_activation` và chỉ `admin` gọi `POST /me/contracts/:id/activate`; mở lại quyền quản lý cư dân cho `manager`; tự khóa `POST /auth/registrations` trên `production` khi đã có cơ sở (trừ khi bật `ALLOW_PUBLIC_REGISTRATION=true`).
  - Lọc lịch sử chat của cư dân theo `createdAt >= contract.startsOn`; cấp quyền xem tệp media chat cho cư dân cùng phòng; đồng bộ tự làm mới phiên 15 phút (`keepAliveTimer` 12 phút) cho `PortalSessionGate` phía Cư dân.
  - Bổ sung quản lý thành viên ở cùng & đổi người đại diện thanh toán (`/me/contracts/:id/participants*`) và nhắc hợp đồng sắp hết hạn 30/15 ngày (`POST /me/contracts/expiry-reminders`).
  - Nối `sendMail` (Nodemailer SMTP) vào `OutboxWorker` cho đủ 5 loại email: `invoice_pdf`, `contract_expiry_reminder`, `debt_reminder`, `notice_delivery`, `ticket_notification`.
  - Cập nhật `infra/nginx/default.conf` (tăng `client_max_body_size` cho upload R2 và tắt buffering cho SSE) và `tools/test-portal.mjs`.
- **Biểu đồ Hóa đơn (`976711e`):** Gộp biểu đồ trên `/admin/invoices` thành 1 khung có `ToggleGroup` chuyển đổi **`Cột` / `Đường` / `Tròn`**, bổ sung dòng **Tổng cộng** (`<TableFooter>`) cuối bảng cho Admin.

---

## 2026-12-09 — Thông báo Realtime Admin SSE, Login-02, Tài khoản Admin & Mở rộng Tầng/Phòng/Giữ chỗ/Chat (Thi `9435ad7` & Quang `e785a44`)

### 1. Thông báo Realtime Admin, Login-02 & Hồ sơ cá nhân Admin (Thi — `9435ad7`)
- **Backend (`apps/api/src/modules/notifications/`):** tạo `admin-notifications.hub.ts` (SSE theo `tenantId`) và `admin-notifications.routes.ts` (`GET /me/admin/notifications`, `GET /me/admin/notifications/stream` cho `admin`/`manager`), phát sự kiện realtime từ `apipay.webhook.ts` (`bank_payment`) và `tickets.routes.ts` (`ticket_created`).
- **Frontend:**
  - `AdminNotificationsBell` (`admin-notifications-bell.tsx`) trên thanh header Admin: nhận SSE + fallback polling 30s, bật toast kèm nút `Xem`, đếm tin chưa đọc theo `localStorage`.
  - Trang đăng nhập mới theo block shadcn **`login-02`** (`components/login-form.tsx`, `dang-nhap/page.tsx`, ảnh `assets/login-building.jpg`).
  - Trang **Hồ sơ cá nhân Admin (`/admin/account` — `account-page.tsx`)** tích hợp trực tiếp trong `AdminLayout` (tự chuyển hướng `/tai-khoan?portal=admin` → `/admin/account`).
  - Đồng bộ `useToast` legacy sang `@/components/ui/toast`, thu gọn padding 3 thẻ tóm tắt Sổ quỹ.

### 2. Sinh phòng tự động theo tầng (`roomCount`), Chứng từ giữ chỗ, Chat nâng cao & Skeleton cư dân (Quang — `e785a44`)
- **Backend (`settings.schemas.ts`, `settings.routes.ts`, `portal/app.ts`):**
  - `POST /me/floors` và `PATCH /me/floors/:id` hỗ trợ `roomCount` để tự sinh hoặc giảm hàng loạt phòng ở trạng thái `unconfigured` (mã `P.101`, `P.102`, ...; chỉ cho xóa phòng `unconfigured` chưa có dữ liệu liên quan).
  - `GET /me/rooms` map trạng thái `unconfigured`; `GET /me/contracts/options` ẩn phòng `unconfigured`; `PATCH /me/rooms/:id` khóa sửa `code`/`floor` và bắt buộc đủ `roomType` (`Bình thường`/`VIP`), `areaSqm`, `operationalStatus` khi cấu hình phòng `unconfigured`.
  - `POST /me/rooms/:id/reservations` & `GET /me/reservations`: hỗ trợ `evidenceFileId` (`ledger_evidence`, ảnh) gắn vào bút toán thu cọc sổ quỹ.
- **Frontend:**
  - `floor-dialog.tsx` & `settings-page.tsx`: thêm/sửa số phòng theo tầng (`roomCount`), đổi tiêu đề bảng thành *Danh sách phòng*.
  - `rooms/page.tsx` & `reservations-manager.tsx`: hiển thị phòng `unconfigured`, đặt cọc kèm dịch vụ tham khảo & upload chứng từ (`EvidenceUploadField` thêm `minimalLabels`), bắt buộc có tài khoản cư dân active khớp SĐT trước khi chuyển hợp đồng, hỗ trợ **hủy không hoàn cọc** (`cancelWithoutRefund`) và xem ảnh chứng từ cọc.
  - `contracts-page.tsx`: gọn hóa thanh công cụ, gom *Tạo hợp đồng*, *Làm mới*, *Nhắc hết hạn 30/15 ngày* vào menu `⋯`.
  - `RoomChatWidget.tsx`: hỗ trợ dán ảnh từ clipboard (`onPaste`) có thanh xem trước draft, bấm ảnh mở lightbox `Dialog`, thêm skeleton tải chat cư dân.
  - `room-rental-contract.tsx` & `resident/app/page.tsx`: thêm chế độ `readOnly` dùng trực tiếp để xem/in hợp đồng trên trang chủ cư dân.
  - `page-skeleton.tsx` & 4 trang cư dân: bổ sung `ResidentCardSkeleton`, `ResidentContentSkeleton` khớp từng route.

---

## Tổng kết trạng thái & hạng mục còn tồn đọng tính đến 2026-12-10

- **Đã hoàn tất & vận hành live API (MySQL + Express 5 + React 19/Vite + Cloudflare R2 + ApiPay + SSE + OutboxWorker SMTP):**
  - 29 bảng Prisma (`database/schema.prisma`), 18 migrations MySQL.
  - Toàn bộ màn hình Admin Portal (`/admin/rooms`, `/residents`, `/reservations`, `/contracts`, `/meter-readings`, `/invoices`, `/debts`, `/cash-ledger`, `/tickets`, `/notices`, `/reports`, `/accounts`, `/settings`, `/account`) và Resident Portal (`/resident`, `/resident/notices`, `/resident/tickets`, `/resident/account`) + Chat phòng & Thông báo realtime.
- **Các hạng mục còn mở (chưa triển khai hoàn chỉnh so với đặc tả gốc):**
  1. **`FR.08.1.1` (`/admin/compliance`):** hiện đang dùng `AdminModulePlaceholderPage`; chưa có API xuất `.xlsx` tạm trú (`residency_export` trong `outbox.worker.ts` đang là no-op) và chưa có giao diện tra cứu `AuditEvent`.
  2. **`FR.09.1.2` (Đổi liên hệ cư dân qua OTP):** trang `/resident/account` mới hỗ trợ cập nhật avatar, họ tên, mật khẩu; chưa có luồng xác minh OTP khi đổi Email / SĐT.
  3. **Đo thời lượng video MP4 ≤ 30 giây phía server trên R2:** hiện kiểm tra MIME/magic-bytes và giới hạn dung lượng ≤ 15 MB.
  4. **Đồng bộ `.spec/api/openapi.yaml`:** đặc tả OpenAPI vẫn chưa liệt kê hết một số endpoint mới thêm trên nhánh thực tế (`/me/files/*`, `/me/contracts/:id/settlement*`, `/me/contracts/:id/participants*`, `/me/reservations*`, `/webhooks/apipay`, `/mc/chat/*`, `/me/admin/notifications*`).
