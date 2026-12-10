# Phân công công việc cho 2 người — HKDN

**Áp dụng:** dự án HKDN (một cơ sở/tòa nhà), ba role sản phẩm `admin` / `manager` / `resident`. Stack hiện hành: **npm workspaces + React TypeScript/Vite + Tailwind v4 + shadcn/ui + Express 5 TypeScript + MySQL + Prisma (`database/schema.prisma`)**, HTTP `/api/v1` theo mô hình **modular monolith** (`docs/PROJECT_STRUCTURE.md`).

**Người A** và **Người B** là hai người phát triển (không phải role trong ứng dụng):
- **Bên A:** Quản lý cho thuê và vòng đời cư trú (Phòng – Cư dân – Hợp đồng – Quản trị hệ thống).
- **Bên B:** Tính tiền, thu tiền và vận hành hằng ngày (Điện nước – Đơn giá – Hóa đơn – Thu tiền – Công nợ – Sổ quỹ & Báo cáo – Ticket – Thông báo).

> **Thay đổi so với bản phân công trước:** Chuyển **Thu chi và Báo cáo (`FR.07.1.1`)** sang **Bên B** vì dùng trực tiếp dữ liệu hóa đơn, thanh toán, công nợ và chi phí sửa chữa. **Bên A** vẫn chủ trì **Quyết toán trả phòng (`FR.00.2.2`)** và **Xuất cư trú (`FR.08.1.1`)**, còn **Bên B** cung cấp phần tính tiền và ghi nhận giao dịch cho quyết toán.

---

## 1. Nguyên tắc chia việc

Chia theo module nghiệp vụ xuyên suốt **Database (Prisma/MySQL) → API (`/api/v1`) → UI (Admin & Resident) → Test**. Mỗi người chịu trách nhiệm một luồng chạy hoàn chỉnh; không chia cứng một người chỉ backend, người còn lại chỉ frontend.

| Phạm vi | Bên A — Cho thuê & vòng đời cư trú | Bên B — Tài chính & vận hành hằng ngày |
|---|---|---|
| Nền tảng | Workspace, cấu hình môi trường/CI, MySQL/Prisma bootstrap, Auth/Session, phân quyền & Files/Audit | Shared UI primitives, API client, hạ tầng Queue/Outbox/Worker (PDF, thông báo, export job) |
| Module chính | Phòng/Sơ đồ phòng; Cư dân; Đặt cọc giữ chỗ; Hợp đồng & Quyết toán trả phòng; Người dùng/Cấu hình cơ sở/Nhật ký/Xuất cư trú | Điện nước (chỉ số thủ công); Cấu hình đơn giá & dịch vụ; Hóa đơn/PDF; Thu tiền & Công nợ; Sổ quỹ & Báo cáo tháng; Ticket báo hỏng; Thông báo/Bảng tin |
| Admin Portal | Đăng nhập/Tài khoản/Quyền; Cơ sở/Tầng/Phòng/Matrix; Cư dân/Giữ chỗ/Hợp đồng/Quyết toán; Người dùng/Nhật ký/Xuất cư trú | Điện nước; Cấu hình tính tiền; Hóa đơn/Thu tiền/Công nợ; Sổ quỹ/Báo cáo tháng; Yêu cầu sửa chữa (Kanban); Thông báo tòa nhà |
| Resident Portal | Cá nhân / Tài khoản và Hợp đồng (kèm thông tin cọc theo quyền) | Hóa đơn / Công nợ / Ảnh minh chứng; Yêu cầu sửa chữa & nghiệm thu; Bảng tin & Thông báo |
| Worker / PDF | Quy tắc vòng đời hợp đồng, nhắc hết hạn 30/15 ngày; mẫu hợp đồng, xuất cư trú và Files commands | Hạ tầng worker/outbox, xuất PDF hóa đơn, nhắc nợ, gửi thông báo và các job vận hành |
| Database | Chủ trì `database/schema.prisma`, migration chung/auth/A và kiểm tra toàn vẹn dữ liệu cư trú | Migration Prisma cho các module B; review chéo trước khi tạo migration, không tự sửa bảng của A |
| Nghiệm thu | Chủ trì kiểm quyền, session/bảo mật, hợp đồng, quyết toán và dữ liệu cá nhân | Chủ trì kiểm tiền đồng thời, batch performance (`NFR.04`), worker và deployment smoke |

Không triển khai tài sản/bàn giao, IoT, kiểm soát ra vào hoặc nhắc lịch bảo trì trong kế hoạch này. *(Cập nhật 2026-12-10: **VietQR & Webhook ngân hàng ApiPay**, **Chat 2 chiều theo phòng (SSE + shadcn Bubble)** và **Thông báo realtime Admin (SSE)** đã được bổ sung và triển khai thực tế.)*

---

## 2. Phạm vi chi tiết của Bên A — Quản lý cho thuê và vòng đời cư trú

**Luồng chính của A:** `Phòng → Cư dân → Giữ chỗ → Hợp đồng → Vào ở → Quyết toán → Trả phòng`.

| Chức năng | Màn hình phụ trách | Liên kết với nhau |
|---|---|---|
| Quản lý phòng | Phòng / Sơ đồ phòng (Matrix) / Chi tiết phòng | Cung cấp phòng để giữ chỗ và ký hợp đồng; cập nhật trạng thái khi vào ở hoặc trả phòng. |
| Quản lý cư dân | Cư dân / Chi tiết cư dân | Hồ sơ cư dân (giấy tờ, CCCD mã hóa, xe) gắn với tài khoản, phòng và hợp đồng. |
| Đặt cọc giữ phòng | Giữ chỗ và tiền cọc | Chọn phòng và cư dân; chuyển thông tin giữ chỗ sang hợp đồng. |
| Quản lý hợp đồng | Hợp đồng / Tạo / Chi tiết hợp đồng | Gắn cư dân với phòng, thời hạn, tiền thuê, tiền cọc và dịch vụ sử dụng. |
| Quyết toán trả phòng | Chi tiết hợp đồng → Quyết toán | Kết thúc hợp đồng, xử lý cọc (cấn trừ/hoàn/thu bổ sung), kết thúc cư trú và giải phóng phòng. |
| Quản trị hệ thống | Người dùng / Cấu hình cơ sở / Nhật ký / Xuất cư trú | Quản lý tài khoản, phân quyền, thông tin cơ sở dùng chung, file/audit và xuất cư trú. |

**Resident Portal của A:** màn hình **Cá nhân / Tài khoản** và **Hợp đồng** (xem hợp đồng/PDF và tiền cọc theo quyền).

### Checklist công việc Bên A (cập nhật 2026-12-10)
- [x] **A1 · Nền tảng dự án & DB:** monorepo/API/web skeleton, cấu hình môi trường/CI, MySQL/Prisma bootstrap (`database/schema.prisma`, 29 models, 18 migrations) và quy ước error/validation.
- [x] **A2 · Identity & Phân quyền:** ba role (`admin`/`landlord`, `manager`, `resident`), đăng ký/xác minh OTP (khóa trên production khi đã có cơ sở), đăng nhập `login-02`/refresh rotation 15 phút đa tab/đăng xuất, quản lý nhân sự (`/admin/accounts`), hồ sơ cá nhân (`/admin/account`, `/resident/account`) và permission guards.
- [x] **A3 · Cơ sở, Phòng & Cư dân:** cấu hình cơ sở, tầng kèm `roomCount` sinh/giảm phòng `unconfigured`, sơ đồ phòng 6 trạng thái (`unconfigured`, `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`); hồ sơ cư dân, mã hóa CCCD AES-256-GCM và cô lập dữ liệu cư dân.
- [x] **A4 · Files & Nhật ký (Audit):** lưu trữ Cloudflare R2 (`FileObject`, magic bytes, SHA-256, Presigned URL theo quyền) + `LocalObjectStorageAdapter` fallback dev; ghi `AuditEvent` trên backend *(chưa có màn hình tra cứu Audit UI)*.
- [x] **A5 · Giữ chỗ, Hợp đồng & Chat phòng:** đặt cọc giữ phòng (`/admin/reservations`, chứng từ, hủy có/không hoàn cọc); vòng đời hợp đồng (`pending_activation` cho manager, admin kích hoạt/gia hạn/quản lý thành viên `ContractParticipant`/nhắc hết hạn 30–15 ngày/in hợp đồng `RoomRentalContractPreview`); Chat 2 chiều theo phòng (`RoomChatMessage`, SSE, shadcn `Bubble`, dán ảnh clipboard, lightbox).
- [x] **A6 · Quyết toán trả phòng:** hoàn thiện 2 chế độ quyết toán (`paid_invoice` nhanh kèm `previewKey` và `manual` kèm chỉ số `move_out` & cấn trừ/hoàn cọc), khóa trực tiếp `terminate`.
- [ ] **A7 · Xuất cư trú & Tra cứu Audit (`/admin/compliance`):** chưa triển khai API xuất `.xlsx` tạm trú (`FR.08.1.1`) và giao diện xem `AuditEvent`; public query trạng thái phòng cho báo cáo đã nối xong.
- [ ] **A8 · Hoàn thiện UI & Kiểm thử A:** đã hoàn thiện UI Admin & Resident (trừ `/admin/compliance` và đổi liên hệ OTP ở `/resident/account`); cần bổ sung E2E trình duyệt 3 role.

---

## 3. Phạm vi chi tiết của Bên B — Tính tiền, thu tiền và vận hành hằng ngày

**Luồng chính của B:** `Chỉ số điện nước + Đơn giá → Hóa đơn → Thu tiền → Công nợ → Sổ quỹ / Báo cáo`.

| Chức năng | Màn hình phụ trách | Liên kết với nhau |
|---|---|---|
| Quản lý điện nước | Điện nước / Nhập chỉ số | Cung cấp lượng tiêu thụ (kèm ảnh minh chứng) để tính tiền theo kỳ hoặc trả phòng. |
| Cấu hình đơn giá, dịch vụ | Cấu hình tính tiền | Cung cấp giá điện, nước (cố định/bậc thang) và phí dịch vụ theo thời hiệu cho hóa đơn. |
| Lập hóa đơn | Hóa đơn / Lập hóa đơn theo kỳ | Tổng hợp tiền thuê, điện nước và dịch vụ từ hợp đồng hiệu lực. |
| Xem hóa đơn và thu tiền | Danh sách / Chi tiết hóa đơn / Ghi nhận thanh toán | Ghi nhận khoản thu (tiền mặt/chuyển khoản thủ công + chứng từ), cập nhật số tiền còn thiếu. |
| Theo dõi công nợ | Công nợ | Tổng hợp dư nợ từ hóa đơn gốc và các khoản thanh toán; gửi nhắc nợ. |
| Xử lý báo hỏng | Yêu cầu sửa chữa / Kanban / Chi tiết ticket | Theo dõi sửa chữa, nghiệm thu; chi phí sửa chữa liên kết trực tiếp với thu–chi hoặc phụ thu. |
| Thông báo tòa nhà | Bảng tin / Soạn / Chi tiết thông báo | Đăng thông báo, sửa phiên bản/thu hồi, quản lý người nhận và trạng thái đã đọc. |
| Thu chi và báo cáo | Sổ quỹ / Báo cáo tháng | Tổng hợp khoản thu, chi phí sửa chữa, công nợ, tỷ lệ lấp đầy và doanh thu cho admin. |

**Resident Portal của B:** màn hình **Hóa đơn** (xem hóa đơn/PDF/chỉ số/ảnh minh chứng, công nợ), **Yêu cầu sửa chữa** (gửi báo hỏng, nghiệm thu/đánh giá) và **Bảng tin** (thông báo tòa nhà, trạng thái đã đọc).

### Checklist công việc Bên B (cập nhật 2026-12-10)
- [x] **B1 · Shared UI, API client & Worker foundation:** 33+ shadcn primitives (gồm `Bubble`, `Chart`, `Sidebar`, `Toast`), bố cục `dashboard-01` & Resident responsive 4 tab, cấu trúc module `/api/v1` cho B, `OutboxWorker` in-process gửi email SMTP Nodemailer (hóa đơn, nhắc hết hạn, nhắc nợ, thông báo, sự cố) và tự thu hồi thông báo hết hạn.
- [x] **B2 · Quản lý điện nước (Manual utilities):** nhập chỉ số điện/nước theo phòng/kỳ/trả phòng kèm ảnh R2, ước tính tiền, kiểm tra chỉ số lùi và khóa (`lockedForBilling`) khi lập hóa đơn.
- [x] **B3 · Cấu hình đơn giá & dịch vụ:** biểu giá cố định/bậc thang (≥ 2 bậc) theo ngày hiệu lực, dịch vụ theo phòng/người/xe/cố định (`ContractService`), prorate theo ngày ở thực tế, khóa sửa khi đã lên hóa đơn.
- [x] **B4 · Lập hóa đơn & PDF:** kỳ hóa đơn (kèm đóng kỳ `closed`), preflight/phát hành lô, hủy hóa đơn (`void`), PDF, biểu đồ đối soát Cột/Đường/Tròn + footer tổng bảng (Admin), màn hình hóa đơn cư dân kèm ảnh công tơ & tải PDF.
- [x] **B5 · Thu tiền (ApiPay VietQR + thủ công), Công nợ, Sổ quỹ & Báo cáo:** tích hợp **ApiPay VietQR & Webhook tự động gạch nợ** (`POST /api/v1/webhooks/apipay`, `BankWebhookEvent`, tab Lịch sử Webhook cho Admin) song song thu `cash`/`bank_manual` (đủ/một phần/tiền thừa, `If-Match`, `idempotencyKey`); công nợ & nhắc nợ; sổ quỹ append-only + bút toán bù trừ; báo cáo quản trị tháng (admin-only, tách tiền cọc, xuất CSV/in PDF).
- [x] **B6 · Xử lý báo hỏng (Tickets):** cư dân gửi báo hỏng kèm ảnh/video (`/resident/tickets`), phân công nhân sự active/thợ ngoài, Kanban/work log (`/admin/tickets`), nghiệm thu 1–5 sao hoặc làm lại, kết chuyển chi phí sổ quỹ hoặc phụ thu kỳ sau.
- [x] **B7 · Thông báo tòa nhà, Bảng tin & Realtime Admin:** bảng tin có hẹn lịch, đóng băng người nhận, revision, tự thu hồi, giao diện feed cư dân (`/resident/notices`); bổ sung **Thông báo realtime Admin SSE** (`AdminNotificationsBell` + toast) khi có thanh toán ngân hàng ApiPay hoặc cư dân báo sự cố.
- [ ] **B8 · Kiểm thử chuyên sâu & Release:** đã đạt toàn bộ unit/route tests (`vitest`), `typecheck`, `eslint`, `build`, `test:mysql`; còn cần kiểm thử tải batch (`NFR.04`), E2E trình duyệt 3 role và diễn tập backup/restore production.

---

## 4. Ánh xạ toàn bộ 22 FR Active

| FR | Bên chủ trì | Bên phối hợp / review |
|---|---|---|
| FR.00.1.1 · Sơ đồ phòng (Matrix) | A | B cung cấp trạng thái công nợ/hóa đơn quá hạn để hiển thị |
| FR.00.2.1 · Cọc giữ chỗ | A | B review số tiền/chứng từ và đối soát sổ quỹ |
| FR.00.2.2 · Hợp đồng & Quyết toán | A | B cung cấp chỉ số cuối, tính phí lẻ kỳ, công nợ và ghi nhận thu/hoàn tiền |
| FR.01.3.1 · Chỉ số điện nước thủ công | B | A cung cấp scope phòng/cư dân và Files |
| FR.02.1.1 · Hóa đơn & PDF | B | A cung cấp hợp đồng/dịch vụ hiệu lực, review quyền & file scope |
| FR.02.1.2 · VietQR động (ApiPay) | B | A review luồng thanh toán & giao diện cư dân |
| FR.02.2.1 · Webhook & gạch nợ tự động (ApiPay) | B | A review bảo mật webhook, sổ quỹ và audit |
| FR.02.3.1 · Công nợ | B | A review quyền truy cập của resident |
| FR.02.4.1 · Thu tiền thủ công | B | A review phân quyền và audit |
| FR.05.1.1 · Gửi báo hỏng | B | A cung cấp scope cư dân/phòng và Files |
| FR.05.2.1 · Xử lý ticket & chi phí | B | A review quyền, nghiệm thu và audit |
| FR.06.1.1 · Quản lý thông báo (+ SSE Admin) | B | A cung cấp danh sách tài khoản/vai trò/phòng và file scope |
| FR.06.2.1 · Bảng tin cư dân | B | A review đúng phạm vi người nhận |
| FR.07.1.1 · Báo cáo tháng / tổng hợp | B | A cung cấp trạng thái phòng & thời gian cư trú; review admin-only end-to-end |
| FR.08.1.1 · Xuất cư trú *(chưa triển khai)* | A | B hỗ trợ hạ tầng outbox/export job |
| FR.09.1.1 · Tài khoản / Session / Quyền | A | B tích hợp auth guard vào các module B |
| FR.09.1.2 · Tự quản lý hồ sơ cá nhân | A | B review UI primitives |
| FR.09.2.1 · Cơ sở & Phòng | A | B dùng public room query/scope |
| FR.09.2.2 · Hồ sơ cư dân | A | B dùng public resident/payer scope |
| FR.09.3.1 · Cấu hình đơn giá & dịch vụ | B | A dùng danh mục dịch vụ khi tạo hợp đồng |
| FR.09.4.1 · Sổ quỹ (Thu chi) | B | A review admin-only và audit |
| FR.09.5.1 · Files & Audit | A + B | B triển khai R2 adapter & `files` module; A phối hợp kiểm quyền và audit |

`NFR.01` / `NFR.03` / `NFR.05`: A chủ trì nền tảng, cả hai kiểm tra trên module của mình. `NFR.02` (Webhook ApiPay) và `NFR.04` (Batch hóa đơn): B chủ trì, A hỗ trợ hạ tầng. Mọi FR Deferred/Removed còn lại không thuộc scope hiện tại.

---

## 5. Các điểm nối (Public Interfaces) cần thống nhất sớm

Hai bên phát triển song song dựa trên các điểm nối sau; giao tiếp qua public service interface (`index.ts` của từng module), **không import trực tiếp query/repository nội bộ của nhau**:

| Điểm nối | Bên A cung cấp | Bên B cung cấp |
|---|---|---|
| **Lập hóa đơn** | Phòng, cư dân, hợp đồng có hiệu lực, tiền thuê, tiền cọc và danh sách dịch vụ đã chọn | Danh mục dịch vụ/đơn giá, tính tiền, phát hành hóa đơn/PDF và theo dõi thanh toán |
| **Quyết toán trả phòng** | Hợp đồng, ngày trả phòng, thông tin tiền cọc và quy trình kết thúc cư trú/giải phóng phòng | Chỉ số điện nước cuối, tính phí phát sinh/lẻ kỳ, công nợ còn lại và ghi nhận thu/hoàn tiền |
| **Ticket và thông báo** | Tài khoản, vai trò, phòng và danh sách cư dân đang ở | Ticket báo hỏng, nội dung thông báo, đối tượng nhận và trạng thái xử lý/đã đọc |
| **Thu chi và báo cáo** | Trạng thái phòng (trống/đang ở/bảo trì) và thời gian cư trú | Số liệu thu–chi, chi phí sửa chữa, công nợ và báo cáo tổng hợp tháng (admin-only) |
| **Nền tảng dùng chung** | Verified actor/session/permission guards, `X-Tenant-Id` context, Files upload/download và `AuditEvent` append | Queue/Outbox/Job primitives (cho PDF, thông báo, export cư trú) và shared UI primitives |

> **Nguyên tắc quyền qua điểm nối:** Public interface vẫn phải kiểm tra `actor`/role; gọi nội bộ giữa các module không có nghĩa là bỏ qua kiểm quyền. Báo cáo và sổ quỹ chỉ dành cho `admin` (không trả tổng doanh thu cho `manager`). Worker không được dùng quyền `admin` để vượt giới hạn của `manager`.

---

## 6. Mốc tích hợp và thứ tự triển khai

Chưa gán ngày cố định; sau mỗi mốc cần demo được luồng chạy thật với database MySQL phát triển, không chỉ màn hình mock.

| Mốc | Bên A | Bên B | Điều kiện qua mốc |
|---|---|---|---|
| **M0 · Chốt nền tảng** | Workspace, MySQL/Prisma schema chung, Auth/Session/Permissions | Shared UI primitives, cấu trúc module B trên `/api/v1`, worker contract | Build/typecheck pass; thống nhất schema & các điểm nối giữa A và B |
| **M1 · Dữ liệu vận hành** | Auth + Cơ sở/Phòng/Matrix + Cư dân + Files/Audit | Chỉ số điện nước thủ công + Cấu hình đơn giá & dịch vụ | Login 3 role; quản lý phòng/cư dân; nhập chỉ số có ảnh và cấu hình giá chạy đúng quyền |
| **M2 · Hợp đồng & Hóa đơn** | Giữ chỗ + Vòng đời hợp đồng + Màn hình hợp đồng Resident | Lập hóa đơn theo kỳ/PDF + Thu tiền thủ công + Công nợ + Màn hình hóa đơn Resident | Tạo hợp đồng → kích hoạt → lập hóa đơn PDF → thu một phần/đủ → cập nhật công nợ; manager không vượt quyền |
| **M3 · Quyết toán, Báo cáo & Vận hành** | Quyết toán trả phòng + Xuất cư trú + Audit | Sổ quỹ & Báo cáo tháng + Ticket/Nghiệm thu + Thông báo/Bảng tin + Worker delivery | Trả phòng có chỉ số cuối/cọc/nợ; báo cáo tháng ghép đủ phòng + thu–chi; ticket → nghiệm thu → chi phí; bảng tin đúng người nhận |
| **M4 · Nghiệm thu & Release** | Kiểm tra bảo mật, quyền, dữ liệu cá nhân và acceptance | Concurrency thanh toán, load test batch (`NFR.04`), worker replay và deployment smoke | E2E cả 3 role (UI/API/Files); backup/restore và Docker Compose smoke test đạt |

---

## 7. Quy tắc tránh đụng code

- **Tách module rõ ràng trên `/api/v1`:** Mỗi module nghiệp vụ đặt trong `apps/api/src/modules/<module>/` (không nhồi toàn bộ route mới vào chung một file lớn `apps/api/src/portal/app.ts`).
- **Sở hữu nền tảng:** A chủ trì workspace/CI/auth/schema nền; B chủ trì shared UI/worker foundation và các module tài chính–vận hành. Mọi thay đổi chạm phần sở hữu của bên kia phải review trước khi merge.
- **Migration Prisma:** Cả hai review mọi thay đổi trên `database/schema.prisma`, đặc biệt các bảng liên kết (`Room`, `Resident`, `Contract`, `Invoice`, `Payment`, `AuditEvent`). Thống nhất tên và thứ tự migration trước khi tạo.
- **Nhánh làm việc:** Mỗi nhánh/PR tập trung một module hoặc một thay đổi có mục tiêu rõ (ví dụ `dev-a/reservations`, `dev-b/utilities`, `dev-b/billing`).
- **Không tự sửa module của bên kia để ép test pass:** Khi thiếu dữ liệu hoặc interface, đề xuất DTO/method tại điểm nối, thống nhất rồi để đúng owner cập nhật.
- **Tiêu chuẩn hoàn thành:** Có thể dùng mock đúng contract để làm song song, nhưng chỉ đánh dấu hoàn thành checkbox khi đã nối API + MySQL/Prisma + worker thật và kiểm tra đủ 3 role (`admin`, `manager`, `resident`).

---

## 8. Tài liệu liên quan

- Chi tiết chức năng và quyền: `docs/REQUIREMENTS.md`, `docs/ROLES.md`
- Thứ tự kỹ thuật tổng quát: `docs/IMPLEMENTATION_PLAN.md`
- Cấu trúc mã nguồn & quy ước module: `docs/PROJECT_STRUCTURE.md`
- Giới hạn schema/service: `docs/IMPLEMENTATION_NOTES.md`
- Chuẩn chéo liên tầng: `.spec/design/08-cross-layer-contract.md`
- Cổng nghiệm thu: `docs/ACCEPTANCE_CHECKLIST.md`
