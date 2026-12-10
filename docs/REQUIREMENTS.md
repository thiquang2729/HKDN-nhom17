# HKDN — Phạm vi quản lý nội bộ một cơ sở

**Cập nhật:** 2026-12-10. Đồng bộ theo thực tế triển khai ứng dụng hiện tại (nhánh `dev` / `thi` đến commit `e785a44`).

## 1. Mô hình sản phẩm

HKDN phục vụ nội bộ **một tòa nhà hoặc một dãy trọ** do một đơn vị quản lý vận hành. Cơ sở có nhiều phòng và có thể có nhiều tầng. Không xây sản phẩm SaaS bán gói hay tenant switcher cho nhiều chủ nhà. (Trên production, endpoint đăng ký tổ chức `/api/v1/auth/registrations` tự động khóa `403` ngay khi đã tồn tại cơ sở, trừ khi bật cờ `ALLOW_PUBLIC_REGISTRATION=true`; trong môi trường `development`/`test` mở để khởi tạo và kiểm thử.)

Hệ thống có đúng ba role sản phẩm: **admin** (ánh xạ tương đương `landlord` trong DB MySQL), **manager**, **resident**, theo [bảng phân quyền](ROLES.md). Admin toàn quyền; manager vận hành phòng/cư dân/điện nước/hóa đơn/thu tiền thủ công/công nợ, quản lý ticket, bảng tin và chat phòng, chỉ thêm/xem hợp đồng (tạo ở trạng thái `pending_activation` chờ admin kích hoạt) và chỉ tạo tài khoản resident. Manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo/cấp role admin hoặc manager, không xem báo cáo doanh thu/tháng, sổ quỹ tổng hợp hoặc lịch sử webhook ngân hàng. Resident xem hóa đơn/hợp đồng của mình, thanh toán hóa đơn qua **VietQR ApiPay** hoặc báo tiền mặt, cập nhật hồ sơ cá nhân, gửi/theo dõi/nghiệm thu ticket, đọc bảng tin và nhắn tin trực tiếp theo phòng.

Admin Portal là cổng vận hành cho admin và manager theo quyền; Resident Portal phục vụ resident (hỗ trợ cả mobile và desktop). Quyền xem dữ liệu được kiểm tra bắt buộc ở backend theo role và quan hệ cư dân/phòng/hợp đồng.

## 2. Tính năng hiện tại

| Nhóm | Phạm vi thực hiện | Trạng thái thực tế |
|---|---|---|
| Cơ sở, tầng và phòng | Cấu hình thông tin cơ sở, lịch chốt/hạn đóng; quản lý tầng kèm sinh/giảm hàng loạt phòng `unconfigured` theo `roomCount`; sơ đồ phòng (`unconfigured`, `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`). | Đã triển khai |
| Cư dân và hợp đồng | Hồ sơ cư dân (mã hóa CCCD AES-256-GCM), đặt cọc giữ chỗ kèm ảnh chứng từ & dịch vụ, chuyển đổi/hủy có hoặc không hoàn cọc; vòng đời hợp đồng (`pending_activation` → `active` → `ended`), thành viên ở cùng (`ContractParticipant`) & người trả tiền chính, gia hạn, nhắc hết hạn 30/15 ngày, in/xem trước hợp đồng, quyết toán trả phòng (`paid_invoice` nhanh & `manual`). | Đã triển khai |
| Điện nước thủ công | Nhập chỉ số đầu/cuối kỳ theo phòng, ảnh đồng hồ bắt buộc (Cloudflare R2 / local dev), kiểm tra chỉ số lùi, ước tính tiền, khóa chỉ số khi phát hành hóa đơn; nhập chỉ số `move_out` khi trả phòng. | Đã triển khai |
| Dịch vụ và đơn giá | Phí theo phòng (`per_room` chia đều khi ở ghép), theo người (`per_person`), theo xe (`per_vehicle`), cố định (`fixed`); giá điện nước cố định hoặc bậc thang lũy tiến (tối thiểu 2 bậc, có thời hiệu), khóa sửa khi đã lên hóa đơn. | Đã triển khai |
| Hóa đơn | Preflight kiểm tra đủ dữ liệu, lập/phát hành theo lô (prorate tiền thuê, bậc thang, dịch vụ theo ngày ở), xem chi tiết, xuất/tải PDF, hủy hóa đơn (`void`), đóng kỳ (`closed`), biểu đồ đối soát Cột/Đường/Tròn & dòng tổng bảng (Admin). | Đã triển khai |
| Thanh toán VietQR (ApiPay) & thanh toán thủ công | **Tích hợp ApiPay VietQR & Webhook tự động gạch nợ** (`bank_apipay`, `POST /api/v1/webhooks/apipay`, tab Lịch sử Webhook cho Admin) song song với thu tiền mặt/chuyển khoản thủ công (`cash`/`bank_manual`) kèm chứng từ; xử lý thu đủ/một phần/tiền thừa, công nợ quá hạn & nhắc nợ (in-app + email). | Đã triển khai |
| Thu chi và báo cáo | Sổ quỹ thu/chi append-only kèm bút toán bù trừ (`adjustedFromId`), tách riêng tiền cọc khỏi doanh thu vận hành; báo cáo tháng (lấp đầy, hóa đơn, thực thu, công nợ, tiêu thụ điện/nước), xuất CSV (chống Formula Injection) & in PDF (chỉ Admin). | Đã triển khai |
| Sự cố sửa chữa | Cư dân gửi báo hỏng kèm tối đa 5 ảnh + 1 video ≤ 15 MB; phân loại, phân công nhân sự active hoặc thợ ngoài, Kanban, nhật ký xử lý, nghiệm thu 1–5 sao hoặc yêu cầu làm lại, ghi chi phí sổ quỹ (`expense`) hoặc phụ thu kỳ sau (`surcharge`). | Đã triển khai |
| Thông báo, Chat & Realtime | Bảng tin tòa nhà (nháp, hẹn lịch phát hành, đóng băng danh sách người nhận, phiên bản chỉnh sửa, tự thu hồi hết hạn qua `OutboxWorker`, tỷ lệ đọc); **Chat 2 chiều theo phòng (SSE + shadcn Bubble, ảnh/video/clipboard)** lọc lịch sử theo `contract.startsOn`; **Thông báo realtime Admin/Manager (SSE + nút chuông + toast)** khi có thanh toán ngân hàng hoặc sự cố mới. | Đã triển khai |
| Quản trị, lưu trữ & email | Ba role sản phẩm, hồ sơ cá nhân (`/admin/account`, `/resident/account`), bảo vệ tệp tập trung trên **Cloudflare R2** (`FileObject`, magic bytes, SHA-256, Presigned URL theo quyền), gửi email SMTP qua **OutboxWorker**, ghi `AuditEvent`. | Đã triển khai *(trừ màn `/admin/compliance` xuất cư trú `.xlsx`/tra cứu audit và đổi SĐT/email qua OTP ở self-profile)* |

## 3. Để sau và loại bỏ

| Hạng mục | Quyết định |
|---|---|
| Quản lý tài sản, thiết bị trong phòng | **Deferred — để sau.** Chưa lập danh mục tài sản/serial, khấu hao hoặc vòng đời tài sản. |
| Bàn giao tài sản check-in/check-out | **Deferred — để sau.** Không bắt buộc danh mục, ảnh/biên bản bàn giao hoặc đối soát hư hao tài sản để kích hoạt/thanh lý hợp đồng. |
| IoT và năng lượng realtime | **Deferred — để sau.** Chưa tích hợp MQTT/công tơ Wi-Fi, telemetry, chốt tự động 23:59, lệnh chốt tức thời, cảnh báo thiết bị, biểu đồ realtime hoặc dự báo tiền điện. |
| Kiểm soát ra vào | **Deferred — để sau.** Chưa tích hợp vân tay, thiết bị cổng, cấp/thu hồi quyền, access log hay cảnh báo an ninh. |
| Nhắc lịch bảo trì | **Removed — bỏ khỏi yêu cầu.** Không có lịch/chu kỳ/job nhắc bảo trì trước 7 ngày, popup hoặc email nhắc bảo trì. Báo hỏng và xử lý sửa chữa theo ticket vẫn giữ. |
| SaaS, nhiều chủ nhà/nhiều cơ sở | **Superseded — thay mô hình.** Thay bằng vận hành nội bộ một cơ sở (khóa đăng ký mới trên production khi đã có cơ sở). |

*(Lưu ý: **VietQR động `FR.02.1.2`** và **Webhook đối soát ngân hàng tự động `FR.02.2.1` / `NFR.02`** trước đây ở trạng thái Deferred, nay đã được nâng lên **Active** và tích hợp thực tế qua **ApiPay**.)*

## 4. Quy tắc cho các luồng nghiệp vụ

1. **Khởi tạo tầng/phòng & nhận phòng:** tạo tầng (có thể nhập `roomCount` để sinh nhanh phòng `unconfigured`) → cấu hình phòng → tạo hồ sơ/tài khoản cư dân → đặt cọc giữ phòng (kèm dịch vụ & ảnh chứng từ) → chuyển sang hợp đồng (hoặc tạo hợp đồng trực tiếp kèm thành viên/người trả tiền chính/dịch vụ) → admin kích hoạt (`manager` tạo hợp đồng ở trạng thái `pending_activation`). Chưa có bước bàn giao tài sản hoặc cấp quyền vân tay.
2. **Hóa đơn tháng:** nhập chỉ số thủ công và ảnh → kiểm tra đơn giá/dịch vụ/chỉ số (preflight) → phát hành theo lô (tính prorate theo ngày ở) → xuất PDF & gửi email qua `OutboxWorker`. Phòng thiếu chỉ số cần thiết được giữ trong danh sách chờ bổ sung, không tính bằng 0. Cư dân không thể tự phát hành lô hóa đơn.
3. **Thu tiền (VietQR ApiPay & thủ công):**
   - *Tự động (ApiPay):* cư dân tạo mã VietQR cho hóa đơn chưa thanh toán (`POST /me/resident/invoices/:id/apipay-payment`, mã đối soát `HKDN...`), chuyển khoản → ApiPay gọi `POST /api/v1/webhooks/apipay` (xác thực HMAC-SHA256) → tự động gạch nợ, ghi `Payment` (`bank_apipay`), ghi `CashLedgerEntry`, cập nhật `Invoice`, đẩy thông báo realtime SSE lên Admin.
   - *Thủ công:* nhân viên nhập thực thu (`cash`/`bank_manual`), chứng từ, kiểm tra `If-Match` + `idempotencyKey` + trùng `externalReference` → ghi payment/phân bổ và sổ quỹ. Thiếu tiền giữ nợ; đủ tiền đánh dấu đã thanh toán; thừa tiền chờ admin xử lý, không tự chuyển thành cọc/credit.
4. **Chống trùng & đồng thời:** khóa mức tổ chức `SELECT ... FOR UPDATE` trong transaction (`mutate()`), kiểm tra `If-Match` / `version` và `idempotencyKey` cho thanh toán, webhook (`BankWebhookEvent`), biểu giá, thông báo và sự cố.
5. **Trả phòng (admin xác nhận quyết toán/thanh lý):** hỗ trợ 2 chế độ: quyết toán nhanh theo hóa đơn đã thanh toán (`paid_invoice` kèm `previewKey` SHA-256) hoặc quyết toán thủ công (`manual` với chỉ số `move_out` kèm ảnh, công nợ bằng 0, phụ thu đã lập hóa đơn, cấn trừ/hoàn cọc) → thanh lý → giải phóng phòng.
6. **Sửa chữa:** ticket gắn phòng/hợp đồng hiệu lực mà không cần mã tài sản. Chi phí tòa nhà vào sổ chi (có bút toán bù trừ ngược chiều khi hủy/sửa); khoản cư dân chịu được duyệt thành phụ thu kỳ sau. Không sửa trực tiếp hóa đơn đã phát hành.
7. **Phân quyền & bảo mật:** theo [ROLES.md](ROLES.md). Mọi tệp đi qua `FileObject` (Cloudflare R2 Private Bucket / local dev fallback), kiểm tra magic bytes & quyền đối tượng liên quan trước khi cấp Presigned URL; CCCD mã hóa AES-256-GCM; lịch sử chat cư dân lọc theo `contract.startsOn`.

## 5. Trạng thái yêu cầu và hạng mục còn mở

- Danh mục FR có tổng 31 mã: **22 Active, 8 Deferred, 1 Removed** (cộng thêm các tiện ích vận hành đã mở rộng thực tế: **Chat 2 chiều theo phòng** và **Thông báo realtime SSE cho Admin/Manager**).
- Các phần **còn tồn đọng / chưa triển khai hoàn chỉnh** trong mã nguồn hiện tại:
  1. **`FR.08.1.1` (`/admin/compliance`):** trang hiện là placeholder (`AdminModulePlaceholderPage`); chưa có API xuất tệp `.xlsx` tạm trú (`residency_export` trong `outbox.worker.ts` là no-op) và chưa có giao diện tra cứu `AuditEvent`.
  2. **`FR.09.1.2` (Đổi liên hệ qua OTP):** cư dân đã cập nhật được avatar, họ tên, mật khẩu và xem hồ sơ cư trú; chưa có luồng challenge OTP riêng khi đổi Email / SĐT trên trang hồ sơ cá nhân.
  3. **Kiểm tra độ dài video phía server:** hiện kiểm tra MIME/magic-bytes/dung lượng ≤ 15 MB khi upload R2; chưa đo lại thời lượng MP4 ≤ 30 giây từ binary trên R2.
- Phần tài sản/bàn giao trong FR.00.2.2 vẫn để sau; NFR.02 về đối soát webhook đã chuyển sang Active cùng ApiPay.

## 6. Cách đọc tài liệu

Tài liệu này là nguồn xác định **phạm vi sản phẩm hiện hành**, cùng [danh mục FR](../.spec/functional-requirements/_index.md), [NFR](../.spec/non-functional-requirements/_index.md), [phân quyền](ROLES.md), [thiết kế UI](DESIGN.md), [ngữ cảnh](CONTEXT.md) và [nhật ký bàn giao](HANDOFF.md).

## 7. Nguồn database/API hiện hành

- **Runtime hiện hành (MySQL + Express 5 + Prisma 6):** [Prisma schema (29 models)](../database/schema.prisma) · `database/migrations/` (18 migrations MySQL) · `apps/api/src/portal/` & `apps/api/src/modules/*` (HTTP `/api/v1`).
- **Tài liệu đặc tả & thiết kế tham chiếu:** [ERD](../.spec/design/06-database-erd.md) · [OpenAPI](../.spec/api/openapi.yaml) · [cross-layer contract](../.spec/design/08-cross-layer-contract.md). Thư mục [database/internal/](../database/internal/README.md) giữ thiết kế PostgreSQL gốc chỉ để tham khảo lịch sử, không dùng chạy runtime.
