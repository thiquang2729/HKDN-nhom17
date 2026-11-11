# API Architecture — HKDN internal v2

**Contract:** [openapi.yaml](../api/openapi.yaml), HTTP /api/v2.

## Giao thức

REST /api/v2, JSON camelCase, UUID, VND nguyên, timestamp UTC và business date theo timezone cơ sở. Không X-Tenant-Id, tenantId/facilityId từ client, platform routes, membership discovery hoặc tenant switcher.

API xác minh session, đặt app.actor_id/app.request_id trong transaction; role/status đọc mới. Chỉ admin, manager, resident theo [ROLES.md](../../docs/ROLES.md). Mỗi operation có x-roles và guard resource scope; role alone không đủ cho resident truy cập record.

## Quyền quan trọng

- POST /contracts: admin/manager, tạo bundle nguyên khối; GET: admin/manager hoặc resident có quan hệ. PATCH/DELETE và mọi activation/renewal/termination/settlement confirmation chỉ admin.
- POST /accounts: admin tạo ba role, manager chỉ resident; đổi role chỉ admin. Không cho manager nâng quyền qua update/import/mass assignment.
- GET/PATCH /me/profile: hồ sơ chính mình, whitelist fields; thay contact qua challenge, không sửa role, chủ sở hữu, phòng, hợp đồng hoặc tiền.
- Điện nước/hóa đơn/thu tiền/công nợ: admin/manager; resident chỉ dữ liệu của mình. Không QR/webhook, không snapshot IoT.
- Ticket: resident tạo/theo dõi/nghiệm thu ticket của mình; admin/manager xử lý. Bảng tin: admin/manager quản lý; resident đọc đúng người nhận.
- Reports, tổng hợp ledger, export cư trú/financial và file tương ứng: chỉ admin; không trả tổng doanh thu/báo cáo tháng trong response manager.

## Đồng thời và lỗi

Command tạo/thu tiền dùng Idempotency-Key UUID; cùng key khác body trả 409. Thay đổi mutable workflow dùng If-Match, thiếu 428 và stale 412; state conflict 409; invalid 422; unauthenticated 401; forbidden 403; 404 không tiết lộ record người khác. Lỗi application/problem+json có code/requestId. Collection có limit/cursor, tối đa 100; pagination không được giấu aggregate doanh thu trong metadata.

Async trả 202 với resource/job ID, trạng thái queued/running/completed/failed và cách truy vấn. REST refresh/polling là fallback; không yêu cầu WebSocket mới lập được hóa đơn/thu tiền.

## Hóa đơn và tiền

ManualPaymentInput chỉ cash/bank_manual, amountVnd, receivedAt, reason/evidence. Không nhận confirmedByUserId hoặc role. Backend gắn actor, khóa invoice và gọi command nguyên khối. Prior debt là phần hiển thị tham chiếu, không tạo nghĩa vụ gốc mới. API Invoice có currentTotalVnd, priorDebtDisplayVnd, paidVnd/outstandingVnd; số phải thu không đếm hai lần nợ cũ.

## Triển khai mới

Generate client từ OpenAPI trong gói. Xây controller/service/repository và hai portal theo cùng contract; SQL không thay thế HTTP guards hoặc tính toán nghiệp vụ. Đọc [cross-layer contract](08-cross-layer-contract.md) trước khi code.
