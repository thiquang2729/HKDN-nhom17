# HKDN — Ngữ cảnh nghiệp vụ & kỹ thuật

**Cập nhật:** 2026-12-10. [Phạm vi hiện hành](REQUIREMENTS.md) · [Bàn giao chi tiết](HANDOFF.md).

## Mô hình hiện tại

HKDN phục vụ nội bộ một tòa nhà hoặc một dãy trọ. Ở `production`, không mở luồng SaaS tự đăng ký nhiều chủ nhà (`POST /api/v1/auth/registrations` tự khóa `403` khi đã có cơ sở, trừ khi đặt `ALLOW_PUBLIC_REGISTRATION=true`); không có tenant switcher SaaS. Admin Portal và Resident Portal dùng chung dữ liệu của cơ sở trong MySQL theo quyền.

## Role sản phẩm

Chỉ có 3 vai trò sản phẩm `admin`, `manager`, `resident` theo [ROLES.md](ROLES.md). Trong cơ sở dữ liệu MySQL, role `landlord` được chuẩn hóa tương đương `admin` (`isAdminRole` / `normalizeProductRole`).
- **Admin:** toàn quyền trong scope, bao gồm cấu hình cơ sở/tầng/đơn giá, cọc giữ chỗ, kích hoạt/gia hạn/quyết toán hợp đồng, sổ quỹ tổng hợp, lịch sử webhook ngân hàng và báo cáo tháng.
- **Manager:** vận hành phòng, cư dân, chỉ số điện nước, hóa đơn, thu tiền thủ công, công nợ, ticket, bảng tin, chat phòng và nhận thông báo realtime; chỉ thêm hợp đồng mới ở trạng thái `pending_activation` (chờ admin duyệt kích hoạt) và chỉ tạo tài khoản `resident`; không xem báo cáo doanh thu/tháng, sổ quỹ tổng hợp hay lịch sử webhook ngân hàng.
- **Resident:** tự cập nhật hồ sơ cá nhân, xem hợp đồng/PDF, hóa đơn/ảnh công tơ/công nợ, thanh toán hóa đơn qua **VietQR ApiPay** hoặc báo tiền mặt, gửi/theo dõi/nghiệm thu ticket, đọc bảng tin và nhắn tin trực tiếp theo phòng đang thuê.

## Thuật ngữ

- **Cơ sở (Facility / Organization):** tòa nhà/dãy trọ được cấu hình thông tin, địa chỉ, múi giờ, ngày chốt kỳ (`billingCloseDay`) và số ngày hạn thanh toán (`dueDays`).
- **Tầng & Phòng (Floor / Room):** tầng hỗ trợ `roomCount` để tự động sinh/giảm hàng loạt phòng ở trạng thái chưa cấu hình (`unconfigured`). Trạng thái phòng gồm: `unconfigured`, `vacant` (trống), `reserved` (đã cọc), `occupied` (đang ở), `expiring` (sắp hết hạn), `maintenance` (bảo trì), ẩn `inactive`.
- **Cư dân (Resident):** người thuê/thành viên hợp đồng; CCCD được mã hóa AES-256-GCM và băm HMAC-SHA256 để chống trùng.
- **Thành viên hợp đồng & Người trả tiền chính (`ContractParticipant` / Primary payer):** một hợp đồng có thể có nhiều thành viên ở cùng, trong đó đúng một người đại diện chịu trách nhiệm hóa đơn và cọc.
- **Giữ chỗ (RoomReservation):** giữ phòng có hạn sau khi ghi nhận cọc thủ công (có thể kèm dịch vụ tham khảo và ảnh chứng từ `evidenceFileId` ghi vào sổ quỹ); chuyển đổi thành hợp đồng khi đã có tài khoản cư dân active khớp SĐT, hoặc hủy có hoàn cọc / không hoàn cọc.
- **Cọc bảo đảm (Security deposit):** tiền giữ theo hợp đồng; tách khỏi doanh thu vận hành và thanh toán hóa đơn.
- **Chỉ số thủ công (MeterReading):** chỉ số điện/nước do nhân viên nhập theo phòng và kỳ (`period_close` / `move_out`), bắt buộc ảnh đồng hồ. Khi lập hóa đơn sẽ khóa `lockedForBilling = true`.
- **Hóa đơn (Invoice):** yêu cầu thanh toán phát hành theo hợp đồng/kỳ; giữ nguyên chi tiết dòng tính tiền (`InvoiceLine`), hỗ trợ xuất PDF (`GET /me/invoices/:id/pdf`) và gửi email qua `OutboxWorker`.
- **Thanh toán (Payment & PaymentRequest):** hỗ trợ 3 kênh:
  - `bank_apipay`: cư dân tạo mã **VietQR ApiPay** (`PaymentRequest` trạng thái `awaiting_bank`, mã đối soát `HKDN...`), khi chuyển khoản thành công, webhook `POST /api/v1/webhooks/apipay` tự động gạch nợ, ghi `Payment`, `CashLedgerEntry` và `BankWebhookEvent`.
  - `cash` / `bank_manual`: thu tiền mặt (cư dân có thể gửi yêu cầu báo tiền mặt) hoặc chuyển khoản thủ công do nhân viên xác nhận kèm chứng từ.
- **Công nợ & Tiền thừa:** số còn phải thu tính theo từng hóa đơn gốc (`outstandingVnd`); tiền thừa (`excessVnd`) chờ admin xử lý, không tự thành cọc hoặc credit.
- **Sổ quỹ (CashLedgerEntry):** sổ thu/chi append-only; mọi điều chỉnh chi phí sửa chữa hoặc hủy ticket sinh bút toán bù trừ ngược chiều gắn `adjustedFromId`. Tiền cọc/hoàn cọc giữ chỗ và hợp đồng được tách riêng khỏi doanh thu vận hành trên báo cáo tháng.
- **Ticket:** yêu cầu sửa chữa gắn phòng/hợp đồng hiệu lực (`startsOn <= hôm nay`), đính kèm tối đa 5 ảnh + 1 video ≤ 15 MB, phân công nhân sự active hoặc thợ ngoài, Kanban, nhật ký xử lý, nghiệm thu 1–5 sao hoặc yêu cầu làm lại, và kết chuyển chi phí sổ quỹ/phụ thu.
- **Bảng tin (Notice) & Chat phòng (RoomChatMessage):** bảng tin hỗ trợ hẹn lịch `visibleFrom`/`expiresAt`, đóng băng người nhận (`recipientSnapshotted`), phiên bản chỉnh sửa (`readRevision >= revision`) và tự thu hồi qua `OutboxWorker`. Chat phòng là kênh nhắn tin 2 chiều SSE theo từng phòng (dùng shadcn `Bubble`, hỗ trợ ảnh/video/dán clipboard), lọc lịch sử cư dân theo `contract.startsOn`.

## Mô hình kỹ thuật thực tế

- **Backend (`apps/api`):** **Express 5** + TypeScript (ESM), entrypoint `apps/api/src/portal/server.ts` → `apps/api/src/portal/app.ts` mount `/api/v1` cùng 12+ module nghiệp vụ (`pricing`, `utilities`, `billing`, `payments`, `debts`, `cash-ledger`, `tickets`, `communications`, `notifications`, `reports`, `settings`, `outbox`, `files`).
- **Database (`database/`):** **MySQL** + **Prisma 6** (`database/schema.prisma`, 29 models, 18 migrations trong `database/migrations/`). Cô lập dữ liệu theo `tenantId` (`X-Tenant-Id`) và khóa đồng thời bằng `SELECT id FROM Organization WHERE id=? FOR UPDATE` trong `mutate()`. *(Thư mục `database/internal/` chỉ lưu thiết kế PostgreSQL gốc tham khảo, không chạy runtime.)*
- **Auth & Phiên làm việc:** mật khẩu băm `scrypt` (≥ 12 ký tự); opaque session tokens lưu SHA-256 trong `Session`; cookie `httpOnly` `hkdn_access` (15 phút) + `hkdn_refresh` (30 ngày, rotation atomic); CSRF Origin check cho mọi mutation `/api` (trừ webhook ApiPay dùng HMAC-SHA256 `ApiPay-Signature`). Trên Frontend, cả Admin lẫn Resident `PortalSessionGate` tự làm mới phiên định kỳ mỗi 12 phút và tự retry 401 đồng bộ đa tab (`fetchWithSessionRefresh` + Web Locks).
- **Frontend (`apps/web`):** **React 19 + Vite 8 + Tailwind CSS 4 + React Router 7 + TanStack Query 5 + Recharts 3 + shadcn** (`@base-ui/react`, `react-aria-components`, `radix-ui`). Vận hành **100% dữ liệu API thật** (không còn sample store; chỉ `/admin/compliance` là trang placeholder). Hỗ trợ kiểm soát đồng thời `ETag` / `If-Match` trên thanh toán, hủy hóa đơn, biểu giá/dịch vụ, thông báo, sự cố và chỉ số điện nước.
- **Lưu trữ tệp:** **Cloudflare R2 (Private Bucket)** qua bảng `FileObject` và module `files` (`POST /api/v1/me/files/upload` kiểm tra magic bytes, MIME, dung lượng, SHA-256; deferred upload chỉ đẩy khi bấm lưu; xem/tải qua Presigned GET URL sau kiểm tra quyền `GET /api/v1/me/files/:id/url`). Ở dev nếu chưa cấu hình R2 sẽ tự fallback sang `LocalObjectStorageAdapter` (`.local/uploads` + signed URL HMAC `GET /api/v1/me/files/local-content`).
- **Realtime & Nền:**
  - **SSE:** `AdminNotificationsBell` (`/api/v1/me/admin/notifications/stream` + polling fallback 30s) và `RoomChatWidget` (`/api/v1/mc/chat/rooms/:roomId/events`, chỉ mở cho phòng đang xem để tránh cạn 6 kết nối HTTP/1.1).
  - **OutboxWorker in-process (`apps/api/src/modules/outbox/outbox.worker.ts`):** poll bảng `OutboxJob` mỗi 5 giây (tối đa 3 lần thử), gửi email qua Nodemailer (`MAIL_TRANSPORT=smtp` hoặc `local` ở dev) cho `invoice_pdf`, `contract_expiry_reminder`, `debt_reminder`, `notice_delivery`, `ticket_notification`, và tự thu hồi thông báo quá hạn.

## Toàn vẹn tiền, vận hành & quyết toán

- `currentTotalVnd` là nghĩa vụ kỳ mới của hóa đơn (tính prorate theo ngày ở thực tế cho cả tiền thuê phòng, định mức bậc thang điện/nước và dịch vụ định kỳ; điện/nước bậc thang tối thiểu 2 bậc, bậc cuối không giới hạn trên; dịch vụ định kỳ khóa đổi `billingBasis` sau khi đã phát hành hóa đơn; `per_room` chia đều giữa các hợp đồng đăng ký cùng phòng). `priorDebtDisplayVnd` chỉ hiển thị tham chiếu, không tạo thêm gốc phải thu.
- Thanh toán thủ công (`cash`/`bank_manual`) bắt buộc `If-Match` + `idempotencyKey` (kiểm tra trùng `externalReference`); webhook ApiPay chống trùng theo `(provider, transactionId)` trên `BankWebhookEvent` và `idempotencyKey = 'apipay:<transactionId>'` trên `Payment` (nếu tiền về sau khi hóa đơn đã `void`, vẫn ghi bút toán treo chờ hoàn vào `CashLedgerEntry`).
- Báo cáo tháng cắt ngày theo múi giờ `Asia/Ho_Chi_Minh`, chống CSV Formula Injection và loại trừ mọi bút toán tiền cọc/hoàn cọc (cả giữ chỗ lẫn hợp đồng) khỏi doanh thu vận hành.
- Quyết toán hợp đồng hỗ trợ 2 chế độ:
  1. **Quyết toán nhanh (`mode = 'paid_invoice'`):** dùng `GET /me/contracts/:id/settlement-preview` (kèm `previewKey` SHA-256) khi hóa đơn kỳ cuối đã thanh toán đủ.
  2. **Quyết toán thủ công (`mode = 'manual'`):** bắt buộc công nợ hóa đơn bằng `0`, phụ thu sửa chữa chưa lập hóa đơn bằng `0`, và đã chốt đủ chỉ số điện/nước `move_out` (không ghi trùng) kèm ảnh.

Chi tiết đối chiếu thiết kế liên tầng xem thêm tại [cross-layer contract](../.spec/design/08-cross-layer-contract.md) và [nhật ký bàn giao](HANDOFF.md).
