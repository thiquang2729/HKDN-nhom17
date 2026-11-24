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

Không triển khai tài sản/bàn giao, IoT, QR/webhook, kiểm soát ra vào hoặc nhắc lịch bảo trì trong kế hoạch này.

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

### Checklist công việc Bên A
- [ ] **A1 · Nền tảng dự án & DB:** monorepo/API/web skeleton, cấu hình môi trường/CI, MySQL/Prisma bootstrap và quy ước error/validation; cùng B chốt DTO và ranh giới module `/api/v1`.
- [ ] **A2 · Identity & Phân quyền:** ba role (`admin`/`landlord`, `manager`, `resident`), đăng ký/xác minh OTP, đăng nhập/refresh rotation/đăng xuất, quản lý tài khoản/mật khẩu/hồ sơ cá nhân và permission guards.
- [ ] **A3 · Cơ sở, Phòng & Cư dân:** cấu hình cơ sở, tầng/phòng/Sơ đồ phòng (Matrix)/cờ quá hạn; hồ sơ cư dân, giấy tờ, xe, mã hóa CCCD và phạm vi dữ liệu riêng của cư dân.
- [ ] **A4 · Files & Nhật ký (Audit):** lưu trữ/kiểm tra/metadata/phân loại file, tải file đúng quyền; ghi và tra cứu `AuditEvent` (kể cả từ chối truy cập), không lộ dữ liệu nhạy cảm.
- [ ] **A5 · Giữ chỗ & Hợp đồng:** admin quản lý đặt cọc giữ phòng; manager tạo hợp đồng mới nguyên khối (gồm cư dân, dịch vụ đã chọn) nhưng không được sửa/xóa/kích hoạt; admin kích hoạt, gia hạn, chấm dứt, quản lý primary payer, chống trùng phòng và in/PDF hợp đồng.
- [ ] **A6 · Quyết toán trả phòng:** điều phối quy trình quyết toán bằng dữ liệu chỉ số cuối, tính phí lẻ kỳ và công nợ từ public interface của B; admin xác nhận quyết toán bất biến, xử lý cọc và giải phóng phòng.
- [ ] **A7 · Xuất cư trú & Dữ liệu nền báo cáo:** chức năng xuất cư trú (admin-only); cung cấp public query trạng thái phòng và thời gian cư trú cho B tổng hợp báo cáo.
- [ ] **A8 · Hoàn thiện UI & Kiểm thử A:** hoàn thiện toàn bộ UI Admin & Resident của A, test phân quyền/cô lập dữ liệu và E2E; review chéo invariant tiền và schema cùng B.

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

### Checklist công việc Bên B
- [ ] **B1 · Shared UI, API client & Worker foundation:** UI primitives theo `docs/DESIGN.md`, cấu trúc module `/api/v1` cho B, hạ tầng queue/outbox/retry/idempotency và job status (phục vụ PDF, gửi thông báo, export); không mạo danh quyền admin.
- [ ] **B2 · Quản lý điện nước (Manual utilities):** nhập chỉ số điện/nước theo phòng/kỳ/trả phòng, bắt buộc ảnh minh chứng, kiểm tra chỉ số trước/sau và đóng băng (freeze) ảnh/chỉ số khi đã dùng lập hóa đơn.
- [ ] **B3 · Cấu hình đơn giá & dịch vụ:** biểu giá cố định/bậc thang (`fixed`/`tiered`) theo ngày hiệu lực, dịch vụ theo phòng/người/xe; engine tính giá/làm tròn/tính lẻ kỳ (proration) và giữ nguyên đơn giá đã dùng ở kỳ cũ.
- [ ] **B4 · Lập hóa đơn & PDF:** kỳ hóa đơn (`billing periods`), preflight/lập hóa đơn theo lô (`batch`), trạng thái chờ chỉ số (`pending-meter`), dòng hóa đơn bất biến (`immutable invoice lines`), xuất PDF/evidence và màn hình hóa đơn cho resident; không làm QR.
- [ ] **B5 · Thu tiền, Công nợ, Sổ quỹ & Báo cáo:** thu `cash`/`bank_manual` kèm chứng từ, xử lý thu một phần/đủ/dư (`partial`/`full`/`excess`), kiểm soát đồng thời (`version`/`idempotency`/lock); công nợ & nhắc nợ (không gạch nợ tự động, không tính trùng gốc nợ cũ); **Sổ quỹ** và **Báo cáo tháng/tổng hợp** (admin-only, lấy thêm trạng thái phòng & thời gian cư trú từ A).
- [ ] **B6 · Xử lý báo hỏng (Tickets):** cư dân gửi báo hỏng kèm ảnh, phân công admin/manager, Kanban/work log, cư dân nghiệm thu/đánh giá (`completed`/`reopened`), đẩy chi phí sang sổ quỹ (`expense`) hoặc phụ thu (`surcharge`); không làm nhắc lịch bảo trì.
- [ ] **B7 · Thông báo tòa nhà & Bảng tin:** tạo thông báo theo nhóm đối tượng, sửa phiên bản (`revision`), thu hồi (`withdrawal`), bảng tin resident, thông báo in-app, trạng thái đã đọc và job gửi thông báo.
- [ ] **B8 · Hoàn thiện UI, Kiểm thử & Release:** hoàn thiện toàn bộ UI Admin & Resident của B, test thanh toán đồng thời (concurrency), load test batch (`NFR.04`), worker tests và Docker Compose/deployment smoke; phối hợp A kiểm quyền và Files/Export.

---

## 4. Ánh xạ toàn bộ 20 FR Active

| FR | Bên chủ trì | Bên phối hợp / review |
|---|---|---|
| FR.00.1.1 · Sơ đồ phòng (Matrix) | A | B cung cấp trạng thái công nợ/hóa đơn quá hạn để hiển thị |
| FR.00.2.1 · Cọc giữ chỗ | A | B review số tiền/chứng từ và đối soát sổ quỹ |
| FR.00.2.2 · Hợp đồng & Quyết toán | A | B cung cấp chỉ số cuối, tính phí lẻ kỳ, công nợ và ghi nhận thu/hoàn tiền |
| FR.01.3.1 · Chỉ số điện nước thủ công | B | A cung cấp scope phòng/cư dân và Files |
| FR.02.1.1 · Hóa đơn & PDF | B | A cung cấp hợp đồng/dịch vụ hiệu lực, review quyền & file scope |
| FR.02.3.1 · Công nợ | B | A review quyền truy cập của resident |
| FR.02.4.1 · Thu tiền thủ công | B | A review phân quyền và audit |
| FR.05.1.1 · Gửi báo hỏng | B | A cung cấp scope cư dân/phòng và Files |
| FR.05.2.1 · Xử lý ticket & chi phí | B | A review quyền, nghiệm thu và audit |
| FR.06.1.1 · Quản lý thông báo | B | A cung cấp danh sách tài khoản/vai trò/phòng và file scope |
| FR.06.2.1 · Bảng tin cư dân | B | A review đúng phạm vi người nhận |
| FR.07.1.1 · Báo cáo tháng / tổng hợp | B | A cung cấp trạng thái phòng & thời gian cư trú; review admin-only end-to-end |
| FR.08.1.1 · Xuất cư trú | A | B hỗ trợ hạ tầng queue/export job |
| FR.09.1.1 · Tài khoản / Session / Quyền | A | B tích hợp auth guard vào các module B |
| FR.09.1.2 · Tự quản lý hồ sơ cá nhân | A | B review UI primitives |
| FR.09.2.1 · Cơ sở & Phòng | A | B dùng public room query/scope |
| FR.09.2.2 · Hồ sơ cư dân | A | B dùng public resident/payer scope |
| FR.09.3.1 · Cấu hình đơn giá & dịch vụ | B | A dùng danh mục dịch vụ khi tạo hợp đồng |
| FR.09.4.1 · Sổ quỹ (Thu chi) | B | A review admin-only và audit |
| FR.09.5.1 · Files & Audit | A | B gọi public upload/download & append audit cho module B |

`NFR.01` / `NFR.03` / `NFR.05`: A chủ trì nền tảng, cả hai kiểm tra trên module của mình. `NFR.04`: B chủ trì load test batch hóa đơn, A hỗ trợ hạ tầng. `NFR.02` và mọi FR Deferred/Removed không thuộc scope hiện tại.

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
