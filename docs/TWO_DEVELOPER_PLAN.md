# Phân công công việc cho 2 người — HKDN

**Áp dụng:** dự án mới, một tòa nhà/dãy trọ; ba role sản phẩm admin/manager/resident. Người A và Người B là người phát triển, không phải role trong ứng dụng. Hai bạn có thể thay A/B bằng tên thật.

## 1. Nguyên tắc chia việc

Chia theo module nghiệp vụ từ database → API → UI → test. Mỗi người chịu trách nhiệm một luồng chạy hoàn chỉnh; không chia cứng một người chỉ backend, người còn lại chỉ frontend.

| Phạm vi | Người A — Nền tảng, cư dân và hợp đồng | Người B — Vận hành và tài chính |
|---|---|---|
| Nền tảng | Workspace, cấu hình môi trường/CI, database bootstrap, actor/RLS và Identity | Generated API client, UI primitives, queue/worker foundation |
| Module chính | Property/phòng/Matrix; Residents; Reservations/Contracts; Files; Audit; Reporting/Residency Export | Manual Utilities; Pricing/Services; Billing/Payments/Debts; Cash Ledger; Tickets; Communications |
| Admin Portal | Đăng nhập/tài khoản/quyền; cơ sở/tầng/phòng; cư dân/cọc/hợp đồng/quyết toán; báo cáo/xuất cư trú/audit | Chỉ số; giá/dịch vụ; hóa đơn/thu tiền/công nợ/sổ quỹ; ticket; thông báo/bảng tin |
| Resident Portal | Tài khoản/hồ sơ cá nhân; hợp đồng/PDF và tiền cọc theo quyền | Trang chủ hóa đơn/công nợ; invoice/PDF/evidence; ticket/nghiệm thu; bảng tin/notifications |
| Worker/PDF | Quy tắc hợp đồng, nhắc hết hạn; template hợp đồng/xuất cư trú và Files commands | Hạ tầng worker/outbox, invoice/PDF, nhắc nợ, notification delivery và các job vận hành |
| Database | Chủ trì runner, schema/grants chung, actor helpers và migration của module A | Migration/SQL command/test cho module B; review nền tảng và không tự đổi schema chung |
| Nghiệm thu | Chủ trì kiểm quyền, RLS/Identity, hợp đồng, dữ liệu cá nhân | Chủ trì kiểm tiền đồng thời, batch performance, worker và deployment smoke |

Không triển khai tài sản/bàn giao, IoT, QR/webhook, kiểm soát ra vào hoặc nhắc lịch bảo trì trong kế hoạch này.

## 2. Việc cụ thể của Người A

- [ ] **A1 · Project foundation:** tạo monorepo/API/portal skeleton, convention config/errors/request IDs, database runner và CI; cùng B chốt DTO.
- [ ] **A2 · Identity:** ba role, account provisioning, sessions/verification/refresh/logout, own account/password/contact/profile, private Identity pool và permission guards.
- [ ] **A3 · Property & Residents:** singleton property, tầng/phòng/Matrix/overdue, hồ sơ/giấy tờ/xe và dữ liệu riêng cư dân.
- [ ] **A4 · Files & Audit:** storage/scanning/metadata/purpose, signed download đúng quyền; API audit cho success/denied, không lộ dữ liệu nhạy cảm.
- [ ] **A5 · Reservations & Contracts:** admin cọc giữ chỗ, manager tạo contract bundle; admin activation/renewal/termination, primary payer, overlap và contract PDF.
- [ ] **A6 · Settlement:** orchestrate quyết toán theo chỉ số/tính giá/công nợ do public interfaces của B cung cấp; admin xác nhận, cọc/hoàn/thu bổ sung và trạng thái phòng.
- [ ] **A7 · Reporting/Compliance:** dashboard/báo cáo và export cư trú admin-only. Phần số liệu tài chính lấy từ public query của B, không tự viết lại engine tiền.
- [ ] **A8 · UI/test:** hoàn thiện UI của các module A trên Admin/Resident, test phân quyền và E2E; review invariant tiền/schema cùng B.

## 3. Việc cụ thể của Người B

- [ ] **B1 · Shared client/UI/worker:** generate OpenAPI client/types, primitives theo DESIGN, queue/outbox/retry/idempotency và job status; không mạo danh admin.
- [ ] **B2 · Manual utilities:** nhập chỉ số điện/nước theo phòng/kỳ/trả phòng, ảnh bắt buộc, kiểm tra số trước/sau và freeze evidence khi đã dùng.
- [ ] **B3 · Pricing & services:** biểu giá fixed/tiered theo thời hiệu, dịch vụ theo phòng/người/xe, engine tính giá/rounding/proration và giữ giá đã dùng.
- [ ] **B4 · Invoicing:** billing periods, preflight/batch, pending-meter, immutable invoice lines, PDF/evidence và resident invoice view; không QR.
- [ ] **B5 · Payments/debts/ledger:** thu cash/bank_manual kèm chứng từ, partial/full/excess, version/idempotency/locks, nợ/nhắc nợ và sổ quỹ. Không gạch nợ tự động hoặc tính gốc nợ cũ hai lần.
- [ ] **B6 · Tickets:** báo hỏng/media, assignee admin/manager, Kanban/work log, resident acceptance/rating, chi phí → expense/surcharge; không nhắc lịch bảo trì.
- [ ] **B7 · Communications:** notices/targeting/revisions/withdrawal, resident feed/notifications/read state và delivery jobs.
- [ ] **B8 · UI/test/release:** hoàn thiện UI module B, concurrency/performance/worker tests, Compose/deployment smoke; phối hợp A kiểm quyền và Files/report/export.

## 4. Ánh xạ toàn bộ 20 FR Active

| FR | Người chủ trì | Người phối hợp/review |
|---|---|---|
| FR.00.1.1 · Matrix | A | B review các link invoice/evidence |
| FR.00.2.1 · Cọc giữ chỗ | A | B review tiền/chứng từ |
| FR.00.2.2 · Hợp đồng/quyết toán | A | B cung cấp chỉ số, utility calculation và công nợ |
| FR.01.3.1 · Chỉ số thủ công | B | A review scope phòng/resident và Files |
| FR.02.1.1 · Hóa đơn/PDF | B | A review contract/role/file scope |
| FR.02.3.1 · Công nợ | B | A review resident access |
| FR.02.4.1 · Thu tiền thủ công | B | A review quyền và audit |
| FR.05.1.1 · Gửi báo hỏng | B | A cung cấp scope cư dân/phòng và Files |
| FR.05.2.1 · Xử lý ticket/chi phí | B | A review quyền/acceptance/audit |
| FR.06.1.1 · Quản lý thông báo | B | A review role và file scope |
| FR.06.2.1 · Bảng tin cư dân | B | A review đúng người nhận |
| FR.07.1.1 · Báo cáo | A | B sở hữu public finance queries; admin-only end-to-end |
| FR.08.1.1 · Xuất cư trú | A | B hỗ trợ queue/export job infrastructure |
| FR.09.1.1 · Account/session/roles | A | B tích hợp client và kiểm gate module B |
| FR.09.1.2 · Self-profile | A | B review UI primitives |
| FR.09.2.1 · Cơ sở/phòng | A | B dùng public room scope/query |
| FR.09.2.2 · Hồ sơ cư dân | A | B dùng public participant/payer scopes |
| FR.09.3.1 · Giá/dịch vụ | B | A tích hợp khi tạo hợp đồng |
| FR.09.4.1 · Sổ quỹ | B | A review admin-only/report audit |
| FR.09.5.1 · Files/audit | A | B gọi public interfaces và ghi event của module B |

NFR.01/NFR.03/NFR.05: A chủ trì nền tảng, cả hai kiểm tra module mình. NFR.04: B chủ trì load test batch, A hỗ trợ hạ tầng. NFR.02 và mọi FR Deferred/Removed không giao vào scope hiện tại.

## 5. Mốc tích hợp và dependency

Đây là thứ tự làm việc, chưa gán ngày cố định. Sau mỗi mốc, demo một luồng với dữ liệu thật của database phát triển, không chỉ màn hình demo.

| Mốc | Người A | Người B | Điều kiện qua mốc |
|---|---|---|---|
| M0 · Chốt nền tảng | Workspace, schema/grants, Identity/actor interface | API client, UI primitives, worker contract | Build/typecheck; schema regression; DTO/interface được cả hai thống nhất |
| M1 · Dữ liệu vận hành | Auth + property/room/resident/Files | Manual readings + pricing/services | Login ba role; scope room/resident; nhập số và giá chạy đúng quyền |
| M2 · Hợp đồng và hóa đơn | Reservation/contract lifecycle + Resident contract view | Invoice batch/PDF + manual payments/debts | Tạo hợp đồng → kích hoạt → hóa đơn PDF → partial/full payment; manager không vượt quyền |
| M3 · Quyết toán và vận hành | Settlement + admin reports/export/audit | Tickets/acceptance + notices + ledger/delivery | Trả phòng có chỉ số/cọc/nợ; ticket → nghiệm thu; bảng tin đúng người nhận |
| M4 · Release | Security/RLS/privacy và acceptance | Concurrency/performance/worker/deployment | Cả hai E2E UI/API/files; backup/restore và deployment smoke đạt |

## 6. Các public interfaces phải chốt sớm

Các mục này là hợp đồng application giữa hai người; đặt tên/signature cụ thể trong code khi làm M0, đồng bộ DTO với OpenAPI. Không import repository nội bộ của nhau.

| Interface/phạm vi | Người cung cấp | Người dùng |
|---|---|---|
| Verified actor, role/permission và session checks | A | B |
| Room/resident/contract participant/primary payer scope | A | B |
| Files upload/evidence/download và audit append commands | A | B |
| Đọc chỉ số cuối, tính utility lẻ kỳ, công nợ/thu tiền snapshot | B | A Settlement |
| Finance/report queries admin-only và invoice/payment read models | B | A Reporting |
| Queue/outbox/export/PDF-job primitives | B | A và B theo command được cấp |
| OpenAPI types và shared UI primitives | B | A và B |

Public interfaces vẫn kiểm tra actor/scope; nội bộ gọi nhau không có nghĩa bỏ quyền. Report queries không cấp dữ liệu tổng doanh thu cho manager. Worker không lấy quyền admin để vượt cấm sửa hợp đồng của manager.

## 7. Quy tắc tránh đụng code

- A sở hữu root workspace/CI/schema bootstrap; B sở hữu client generation/shared UI/worker foundation. Thay đổi chéo phần sở hữu phải review với người đó.
- Cả hai review mọi thay đổi SQL migration/grants/RLS, contract state, tiền, Files và OpenAPI/shared DTO. Chốt tên/thứ tự migration trước khi tạo, không cùng dùng một số migration.
- Một nhánh/PR tập trung một module hoặc một thay đổi nền tảng có mục tiêu; ví dụ dev-a/contracts và dev-b/billing.
- Không tự sửa module của người còn lại để cho test qua. Đề xuất interface/DTO, thống nhất rồi thay đổi đúng owner.
- Bàn giao mỗi phần bằng: endpoint/DTO/event, trạng thái dữ liệu, test đã chạy, dependency còn thiếu và bước tích hợp tiếp theo.
- Có thể dùng mock đúng contract để phát triển song song; chỉ đánh dấu tích hợp hoàn thành khi nối API/database/worker thật và kiểm quyền bằng cả ba role.

## 8. Cách đọc cùng các tài liệu khác

Chi tiết chức năng và quyền ở `docs/REQUIREMENTS.md`, `docs/ROLES.md`; thứ tự kỹ thuật ở `docs/IMPLEMENTATION_PLAN.md`; giới hạn schema/service ở `docs/IMPLEMENTATION_NOTES.md`; chuẩn chéo ở `.spec/design/08-cross-layer-contract.md`; cổng nghiệm thu ở `docs/ACCEPTANCE_CHECKLIST.md`.

Phân công này không làm rộng scope sản phẩm hoặc thay quyền admin/manager/resident. Đánh dấu các checkbox sau khi người chủ trì và người review có bằng chứng kiểm tra phù hợp.
