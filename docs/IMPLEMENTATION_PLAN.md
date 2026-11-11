# Kế hoạch code lại từ đầu

**Phân công hai người:** xem [TWO_DEVELOPER_PLAN.md](TWO_DEVELOPER_PLAN.md) để biết module Người A/Người B, dependency và mốc tích hợp. Bảng dưới đây giữ thứ tự triển khai chung.

Mỗi giai đoạn là một luồng chạy được từ UI → API → database/worker, có test và dữ liệu fixture. Checkbox dưới đây bắt đầu chưa hoàn thành; không lấy kết quả SQL/schema làm bằng chứng app đã xong.

## 1. Khung dự án và contract

**Quyết định khởi tạo:** thay đề xuất Next.js/NestJS/pnpm bên dưới bằng React TS/Vite + Express TS và npm workspaces theo yêu cầu chủ dự án. Xem [cấu trúc thực tế và giới hạn đã triển khai](PROJECT_STRUCTURE.md). Checklist gốc vẫn để mở vì chưa hoàn tất worker/Identity/business integration.

- [ ] Khởi tạo pnpm workspace/Turborepo, NestJS API/worker, Next.js Admin/Resident, contracts/database/UI packages.
- [ ] Generate client từ .spec/api/openapi.yaml; cấu hình validate/lint/test/build và health endpoints.
- [ ] Khởi tạo PostgreSQL trống bằng SQL; owner/runtime/Identity tách riêng; chạy regression 31 tình huống và kiểm tra PostgreSQL thật khi tích hợp.

## 2. Identity và quyền

- [ ] Đăng nhập, challenge/xác minh, refresh rotation, logout, private Identity pool; hash password/token/code, rate limits.
- [ ] Provision admin đầu tiên không có mật khẩu mặc định. Admin tạo ba role; manager chỉ tạo resident.
- [ ] /me/account, password, contact change và resident profile theo whitelist; đọc role/status mới, actor transaction và denial audit.
- [ ] Chặn manager nâng quyền, sửa hợp đồng và báo cáo; resident không đọc/sửa dữ liệu người khác.

## 3. Cơ sở, phòng và cư dân

- [ ] Singleton property, tầng/phòng, tìm/lọc và Matrix/overdue flag; không có tenant switcher.
- [ ] Resident hồ sơ/giấy tờ/xe, file upload/scanning/download và mã hóa CCCD.
- [ ] Admin/manager thao tác đúng quyền; resident xem/cập nhật phần được phép.

## 4. Hợp đồng, cọc, quyết toán

- [ ] Admin quản lý giữ chỗ/cọc. Manager tạo draft contract nguyên khối gồm participants/services; sau lưu không sửa/xóa/kích hoạt.
- [ ] Admin activation/renewal/termination; một primary payer, không chồng phòng, nhắc 30/15 ngày.
- [ ] PDF hợp đồng, số cuối điện/nước thủ công, tính lẻ kỳ, cấn trừ/hoàn cọc và confirmed settlement bất biến.

## 5. Giá, chỉ số, hóa đơn và thu tiền

- [ ] Admin cấu hình giá fixed/tiered và dịch vụ có thời hiệu; engine tính giá/rounding, fixture biên bậc.
- [ ] Nhập điện/nước kèm ảnh; preflight, lô đủ dữ liệu/chờ bổ sung, invoice lines/PDF bất biến.
- [ ] Nợ cũ tham chiếu hóa đơn gốc, không lập gốc lại. Thu cash/bank_manual có chứng từ/version/idempotency, excess chờ admin.
- [ ] Công nợ/nhắc nợ, sổ quỹ/báo cáo admin-only; resident xem invoice/reading/evidence sau phát hành.

## 6. Vận hành cư dân

- [ ] Ticket new → assigned/in_progress → awaiting_acceptance → resident completed/reopened; media limits, chi phí → ledger/surcharge.
- [ ] Bảng tin đúng người nhận, revision/withdrawal, thông báo in-app và đánh dấu đọc.
- [ ] Export cư trú/báo cáo admin-only, file restricted và audit.

## 7. Nghiệm thu và triển khai

- [ ] Hoàn tất acceptance checklist; HTTP/browser E2E cả ba role, mobile/desktop, stale state và direct API/export/file denial.
- [ ] Kiểm tra tải batch NFR.04, retry/worker restart/outbox replay và tiền đồng thời trên PostgreSQL.
- [ ] Docker Compose + HTTPS, DB/Redis private, secrets riêng, backup/restore và smoke test.

Tài sản/bàn giao, IoT, QR/webhook và kiểm soát ra vào không thuộc các giai đoạn hiện tại. Không xây nhắc lịch bảo trì. Không thêm các module này để làm điều kiện hoàn thành chức năng Active.
