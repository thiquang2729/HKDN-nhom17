# Phân định schema có sẵn và phần cần code

Gói này cung cấp mô hình/constraint/contract, không phải API backend hoàn chỉnh. Những chỗ dưới đây cần được hoàn thiện tường minh trong các bước triển khai; không giải quyết bằng việc cấp owner/superuser cho API.

| Phần | Đầu vào có sẵn | Việc cần triển khai |
|---|---|---|
| Identity | users/sessions/challenges, role enum, grants và account commands | Password/code hash verification, expiry/single-use/rate limit, rotation/revoke, actor binding, HTTP cookies/token và contact uniqueness. |
| Account provisioning | app.create_account cho admin/manager đúng role | Gắn profile đúng verified contact, provision admin lần đầu bằng command vận hành, không mật khẩu mặc định. |
| Public signup nếu bật | Route registration và FR.09.1.1 là có điều kiện | Bổ sung command DB hẹp riêng: chỉ resident/invited, không role/status tùy ý, không overwrite account. Chỉ cấp command đó cho private Identity pool và kiểm non-enumeration. Baseline không cấp INSERT users tổng quát cho Identity. Nếu chọn không bật public signup, ẩn form đăng ký và không mở route đó; vẫn giữ xác minh account được admin/manager tạo. |
| Contract/PDF | Bundle transaction guard, participants, services, document links | Public application command nguyên khối; lưu snapshot điều khoản và PDF. Worker lưu PDF qua command hẹp, không mạo danh admin hoặc mở quyền sửa hợp đồng cho manager. |
| Billing | Reading evidence, tariffs, invoice/lines, payment atomic commands | Engine tính giá/thời hiệu/bậc/rounding/proration, preflight, batch queue/PDF; nợ cũ chỉ là tham chiếu. |
| Settlement | Draft/confirmed schema, typed calculation, immutable guards | Tính và đối chiếu tổng nợ/utility/cọc, cấn trừ/hoàn, liên kết chứng từ và chuyển trạng thái hợp đồng trong transaction được kiểm soát. |
| Outbox/worker | outbox_events, append-only/audit và domain state | Bổ sung command DB hẹp để ghi state + outbox cùng transaction; private worker grants, retry/dedup/DLQ và actor recheck. Không grant broad outbox/owner cho business runtime. |
| Notifications/export | notice targeting/revisions, notifications/export_jobs/files | Delivery/read-state, XLSX/PDF generation, admin-only job/download guards và restricted file purposes. |
| File | Purpose/state/owner/hash/byte size, junction FKs | Object storage adapter, MIME/size/virus checks, server-side video duration, completion và authorized signed URLs. |
| Concurrency/audit | Version/lock/idempotency ở các command SQL đã có | ETag HTTP, request IDs, actor transaction, denial audit sau rollback và các command/version checks còn lại. |

Nếu cần thêm command/grant hoặc bảng phục vụ đúng FR Active, tạo migration mới sau baseline, cập nhật Prisma/metadata/API/test nếu bị ảnh hưởng. Không sửa baseline đã áp dụng hoặc tự mở thêm module Deferred/Removed.
