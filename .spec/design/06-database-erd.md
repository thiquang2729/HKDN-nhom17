# Database ERD — HKDN internal v2

**Updated:** 2026-11-11. **Physical source:** [SQL baseline](../../database/internal/migrations/0001_internal.sql); [Prisma target](../../database/internal/schema.prisma). Hai file dành database mới của dự án.

## Mô hình một cơ sở

Không có tenants, tenant_memberships, facility_staff_assignments, tenant_id hoặc danh sách facilities. property_settings có khóa singleton CHECK(id=1); floors/rooms là toàn bộ mặt bằng của một tòa nhà/dãy trọ. users.role là enum đúng admin/manager/resident, status tài khoản là enum riêng và không tạo role mới.

```mermaid
erDiagram
  USERS ||--o| RESIDENTS : profile
  FLOORS ||--o{ ROOMS : contains
  ROOMS ||--o{ CONTRACTS : leases
  ROOMS ||--o{ RESERVATIONS : holds
  CONTRACTS ||--o{ CONTRACT_PARTICIPANTS : includes
  RESIDENTS ||--o{ CONTRACT_PARTICIPANTS : joins
  CONTRACTS ||--o{ DEPOSIT_MOVEMENTS : holds
  CONTRACTS ||--o| SETTLEMENTS : closes
  ROOMS ||--o{ MANUAL_METER_READINGS : measured
  BILLING_PERIODS ||--o{ MANUAL_METER_READINGS : closes
  CONTRACTS ||--o{ INVOICES : billed
  INVOICES ||--o{ INVOICE_LINES : snapshots
  INVOICES ||--o{ PAYMENTS : receives
  PAYMENTS ||--o| PAYMENT_ALLOCATIONS : allocates
  PAYMENTS ||--o| PAYMENT_EXCEPTIONS : excess
  PAYMENTS ||--o| CASH_LEDGER_ENTRIES : receipt
  ROOMS ||--o{ TICKETS : repairs
  TICKETS ||--o{ TICKET_COSTS : incurs
  TICKET_COSTS ||--o| SURCHARGES : bills
  NOTICES ||--o{ NOTICE_RECIPIENTS : targets
  NOTICES ||--o{ NOTICE_REVISIONS : preserves
```

## Danh mục physical tables

### Identity

| Table | Cột chính / FK |
|---|---|
| `users` | `id`, `role`, `status`, `email`, `phone`, `display_name`, `password_hash`, `email_verified_at`, `phone_verified_at` |
| `refresh_sessions` | `id`, `user_id → users`, `token_hash`, `expires_at`, `revoked_at` |
| `contact_verification_challenges` | `id`, `user_id → users`, `contact`, `channel`, `purpose`, `code_hash`, `expires_at`, `used_at`, `failed_attempts`, `max_attempts` |

### Property/residents

| Table | Cột chính / FK |
|---|---|
| `property_settings` | `id`, `name`, `address`, `timezone`, `billing_close_day`, `due_days` |
| `floors` | `id`, `name`, `sort_order` |
| `rooms` | `id`, `floor_id → floors`, `code`, `display_name`, `room_type`, `area_sqm`, `capacity`, `listed_rent_vnd`, `operational_status` |
| `files` | `id`, `purpose`, `bucket`, `object_key`, `content_type`, `byte_size`, `sha256`, `state`, `uploaded_by_user_id → users` |
| `residents` | `id`, `user_id → users`, `full_name`, `birth_date`, `gender`, `contact_address`, `national_id_ciphertext`, `national_id_lookup_hash`, `encryption_key_version`, `profile_photo_file_id → files` |
| `resident_document_files` | `id`, `resident_id → residents`, `file_id → files`, `side` |
| `vehicles` | `id`, `resident_id → residents`, `plate_number`, `vehicle_type`, `active` |

### Contracts/deposits

| Table | Cột chính / FK |
|---|---|
| `reservations` | `id`, `room_id → rooms`, `resident_id → residents`, `status`, `booking_deposit_vnd`, `deposit_received_vnd`, `expected_move_in_on`, `hold_until`, `evidence_file_id → files`, `created_by_user_id → users` |
| `contracts` | `id`, `room_id → rooms`, `reservation_id → reservations`, `contract_number`, `status`, `starts_on`, `ends_on`, `billing_cycle_months`, `billing_close_day`, `rent_vnd`, `security_deposit_required_vnd`, `terms_snapshot`, `version`, `created_by_user_id → users`, `created_transaction_id` |
| `contract_participants` | `id`, `contract_id → contracts`, `resident_id → residents`, `participant_role`, `is_primary_payer`, `identity_snapshot` |
| `contract_document_files` | `id`, `contract_id → contracts`, `file_id → files`, `document_type` |
| `deposit_movements` | `id`, `contract_id → contracts`, `kind`, `amount_vnd`, `evidence_file_id → files`, `recorded_by_user_id → users`, `request_key`, `occurred_at` |
| `settlements` | `id`, `contract_id → contracts`, `status`, `move_out_on`, `calculation_snapshot`, `confirmed_by_user_id → users`, `confirmed_at`, `version` |
| `settlement_readings` | `id`, `settlement_id → settlements`, `reading_id → manual_meter_readings`, `utility` |

### Manual utilities/pricing

| Table | Cột chính / FK |
|---|---|
| `billing_periods` | `id`, `starts_on`, `ends_on`, `due_on`, `state` |
| `manual_meter_readings` | `id`, `room_id → rooms`, `utility`, `purpose`, `billing_period_id → billing_periods`, `contract_id → contracts`, `previous_reading_id → manual_meter_readings`, `previous_value`, `current_value`, `read_at`, `evidence_file_id → files`, `captured_by_user_id → users` |
| `tariff_plans` | `id`, `utility`, `name`, `pricing_method`, `valid_from`, `valid_to`, `version` |
| `tariff_tiers` | `id`, `tariff_plan_id → tariff_plans`, `position`, `from_quantity`, `to_quantity`, `unit_price_vnd` |
| `services` | `id`, `code`, `name`, `billing_basis`, `active` |
| `service_rates` | `id`, `service_id → services`, `valid_from`, `valid_to`, `amount_vnd` |
| `contract_services` | `id`, `contract_id → contracts`, `service_id → services`, `starts_on`, `ends_on` |

### Billing/money

| Table | Cột chính / FK |
|---|---|
| `invoice_batches` | `id`, `billing_period_id → billing_periods`, `requested_by_user_id → users`, `request_key`, `state`, `pending_room_ids` |
| `invoices` | `id`, `contract_id → contracts`, `billing_period_id → billing_periods`, `batch_id → invoice_batches`, `invoice_number`, `status`, `current_total_vnd`, `prior_debt_display_vnd`, `issued_at`, `due_on`, `pdf_file_id → files`, `version` |
| `invoice_lines` | `id`, `invoice_id → invoices`, `kind`, `description`, `quantity`, `unit_price_vnd`, `amount_vnd`, `manual_reading_id → manual_meter_readings`, `tariff_plan_id → tariff_plans`, `service_rate_id → service_rates`, `pricing_snapshot` |
| `payments` | `id`, `invoice_id → invoices`, `channel`, `amount_vnd`, `received_at`, `reason`, `evidence_file_id → files`, `external_reference`, `confirmed_by_user_id → users`, `request_key` |
| `payment_allocations` | `id`, `payment_id → payments`, `invoice_id → invoices`, `amount_vnd`, `allocated_at` |
| `payment_exceptions` | `id`, `payment_id → payments`, `excess_vnd`, `state`, `resolution_note`, `resolved_by_user_id → users`, `resolved_at` |
| `surcharges` | `id`, `contract_id → contracts`, `ticket_cost_id → ticket_costs`, `amount_vnd`, `state`, `invoice_line_id → invoice_lines` |
| `cash_ledger_entries` | `id`, `direction`, `amount_vnd`, `payment_id → payments`, `ticket_cost_id → ticket_costs`, `category`, `note`, `evidence_file_id → files`, `request_key`, `recorded_by_user_id → users`, `occurred_at` |

### Tickets

| Table | Cột chính / FK |
|---|---|
| `ticket_categories` | `id`, `name`, `active` |
| `tickets` | `id`, `room_id → rooms`, `reporter_resident_id → residents`, `category_id → ticket_categories`, `assigned_user_id → users`, `external_technician_note`, `description`, `urgency`, `status`, `rating`, `feedback`, `created_by_user_id → users`, `version` |
| `ticket_media` | `id`, `ticket_id → tickets`, `file_id → files`, `media_kind`, `duration_seconds` |
| `ticket_work_logs` | `id`, `ticket_id → tickets`, `actor_user_id → users`, `from_status`, `to_status`, `note`, `occurred_at` |
| `ticket_costs` | `id`, `ticket_id → tickets`, `contract_id → contracts`, `responsibility`, `amount_vnd`, `evidence_file_id → files`, `recorded_by_user_id → users`, `request_key` |

### Communications/operations

| Table | Cột chính / FK |
|---|---|
| `notices` | `id`, `title`, `body`, `importance`, `audience`, `status`, `author_user_id → users`, `published_at`, `version` |
| `notice_recipients` | `id`, `notice_id → notices`, `resident_id → residents` |
| `notice_files` | `id`, `notice_id → notices`, `file_id → files` |
| `notice_revisions` | `id`, `notice_id → notices`, `version`, `content_snapshot`, `actor_user_id → users`, `occurred_at` |
| `notifications` | `id`, `recipient_user_id → users`, `category`, `title`, `body`, `dedup_key`, `read_at` |
| `export_jobs` | `id`, `kind`, `requested_by_user_id → users`, `filters`, `state`, `file_id → files`, `request_key` |
| `audit_events` | `id`, `actor_user_id → users`, `actor_role`, `action`, `target_type`, `target_id`, `result`, `request_id`, `metadata`, `occurred_at` |
| `outbox_events` | `id`, `event_type`, `aggregate_type`, `aggregate_id`, `payload`, `dedup_key`, `occurred_at`, `published_at` |

## Ràng buộc và command

1. Singleton cơ sở và unique mã phòng; FK RESTRICT tránh xóa dây chuyền hợp đồng/tiền. Bảng của tính năng để sau không nằm trong schema đích.
2. Giữ chỗ/activation khóa cùng room row; confirmed reservation không đè phòng có hợp đồng. Exclusion constraint ngăn hợp đồng active/expiring/expired/settling trùng khoảng ngày.
3. Manager chỉ INSERT hợp đồng draft. Participants/services của lệnh tạo được thêm cùng transaction và cùng creator; sau lưu không sửa/xóa/chuyển trạng thái hoặc thay child qua đường khác. Active contract phải có đúng một primary payer và đủ cọc.
4. Manual readings không có meter/provider/source=iot. Bắt buộc file purpose=meter_photo/available; kiểm tra nonnegative và prior reading khớp phòng/utility. Snapshot số tính tiền được giữ trong invoice lines/settlement; đọc đã dùng không sửa.
5. Tariff/service rates có thời hiệu không chồng; bậc từ/to không chồng. Giá dùng trên invoice phát hành giữ nguyên; số tiền VND bigint không âm, lượng dùng numeric(14,3).
6. Invoice current_total_vnd bằng tổng lines khi phát hành. prior_debt_display_vnd chỉ hiển thị, không tham gia gốc phải thu mới. Balance view trừ allocations trên từng invoice gốc; không lưu cache paid/outstanding tùy ý.
7. app.record_manual_payment khóa hóa đơn, kiểm tra version, request key và bằng chứng; tạo payment/allocation/exception/cash receipt nguyên khối. Một payment khớp một invoice; excess chờ admin. Không cho runtime trực tiếp INSERT payment/allocation/ledger.
8. Lines phát hành, payments/allocations, ledger/deposit movements, ticket costs/work logs, notice revisions và audit append-only. Hủy hóa đơn có tiền phân bổ bị chặn; hủy không có tiền trả phụ thu về unbilled.
9. app.record_ticket_cost ghi cost → expense hoặc surcharge nguyên khối; phụ thu phải khớp hợp đồng/phòng/số tiền. Ticket media tối đa 5 ảnh + 1 video 30 giây; assignee chỉ admin/manager.
10. Notice có all_residents hoặc selected_residents, không tenant/facility targets. Sau phát hành sửa có revision hoặc thu hồi; không xóa lịch sử. Notifications chỉ cho owner đánh dấu đã đọc.
11. File report/residency_export và export_jobs chỉ admin; uploader không vượt giới hạn purpose. SQL runtime không phải owner/superuser/BYPASSRLS. Helper SECURITY DEFINER dùng search_path cố định và revoke PUBLIC.
12. Audit trigger lưu success; API phải ghi denial sau rollback. Các công việc ứng dụng như tính biểu giá/PDF, gửi thông báo, xử lý outbox và export chưa được coi là đã triển khai chỉ vì tồn tại bảng/constraint.

## Khởi tạo và triển khai

Tạo database trống và các kết nối owner/business runtime/private Identity theo [SETUP.md](../../database/internal/SETUP.md). Không dùng prisma db push thay cho SQL RLS/trigger/exclusion index. Kiểm tra cột/FK/nullability qua regression trước khi xây repository.

Các quy tắc chi tiết theo [cross-layer contract](08-cross-layer-contract.md): challenge purpose, draft invoice visibility, giá đã dùng, room expiry/hold, ticket acceptance và confirmed settlement cùng bằng chứng bất biến. Các bước tính giá/PDF/Identity HTTP/file scanning vẫn cần triển khai ở service.
