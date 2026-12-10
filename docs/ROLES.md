# HKDN — Phân quyền admin, manager, resident

**Cập nhật:** 2026-12-10. Đồng bộ theo triển khai thực tế tại `apps/api/src/portal/context.ts`, `apps/api/src/portal/app.ts` và các module `apps/api/src/modules/*`.

Áp dụng cho [phạm vi quản lý nội bộ một cơ sở](REQUIREMENTS.md). Chỉ có **3 role sản phẩm:** `admin`, `manager`, `resident`. Chức danh chủ nhà, kế toán, kỹ thuật viên hoặc bảo vệ không tạo thêm role.
- *Lưu ý ánh xạ kỹ thuật trong DB MySQL:* `Membership.role` sử dụng `'landlord'` cho chủ cơ sở khi đăng ký/seed và `'admin'`/`'landlord'` được chuẩn hóa tương đương qua `isAdminRole()` / `normalizeProductRole()` ở cả Backend và Frontend. Các giá trị role khác (ngoài `admin`/`landlord`/`manager`/`resident`) không được cấp bất kỳ quyền nào.

## 1. Bảng phân quyền

| Chức năng | admin (`landlord`) | manager | resident |
|---|---|---|---|
| Cấu hình hệ thống/cơ sở, tầng (`roomCount`), đơn giá và dịch vụ | Toàn quyền (`settings.manage`, `pricing.manage`) | Chỉ xem (`settings.read`, `pricing.read`); không sửa/xóa | Không |
| Phòng, tầng và ma trận phòng | Toàn quyền | Quản lý vận hành phòng (`room.manage`) | Không truy cập dữ liệu quản trị |
| Hồ sơ cư dân | Toàn quyền | Quản lý hồ sơ cư dân (`resident.*`) | Xem hồ sơ cư trú và cập nhật họ tên/avatar/mật khẩu của chính mình |
| Cọc giữ chỗ (`/admin/reservations`), hủy có/không hoàn cọc | Toàn quyền | Không | Chỉ xem tiền cọc trên hợp đồng của mình |
| Xem/tạo hợp đồng | Toàn quyền (tạo thẳng `active` hoặc `pending_activation`) | Xem và thêm hợp đồng mới (tạo ở trạng thái `pending_activation` chờ admin duyệt) | Chỉ xem & in hợp đồng của mình |
| Sửa/xóa/kích hoạt/gia hạn/thành viên/nhắc hết hạn/quyết toán hợp đồng | Toàn quyền theo ràng buộc dữ liệu nghiệp vụ | **Không** | Không |
| Nhập chỉ số điện/nước thủ công và ảnh | Toàn quyền | Được nhập/cập nhật chỉ số (`utilities.*`) | Chỉ xem chỉ số/ảnh đã chốt trên hóa đơn của mình |
| Lập/phát hành/xem/xuất hóa đơn PDF | Toàn quyền (kể cả hủy hóa đơn `billing.void` & đóng kỳ `billing.periods.manage`) | Được lập preflight/phát hành lô/xem/xuất PDF; không hủy hóa đơn, không đóng kỳ, không thấy tổng doanh thu tòa nhà | Chỉ xem/tải PDF hóa đơn đã phát hành của mình (không tự phát hành lô) |
| Thanh toán VietQR (ApiPay) & Lịch sử Webhook ngân hàng | Xem lịch sử webhook ApiPay (`/me/apipay-webhooks`, kể cả giao dịch chưa khớp) | Không xem lịch sử webhook ngân hàng | Tạo mã VietQR ApiPay & theo dõi trạng thái thanh toán hóa đơn của mình |
| Ghi nhận thanh toán thủ công, tiền thừa và công nợ | Toàn quyền (kể cả xử lý tiền thừa `payments.excess.resolve`) | Được ghi nhận `cash`/`bank_manual`, theo dõi nợ và gửi nhắc nợ; không xử lý tiền thừa | Gửi yêu cầu báo trả tiền mặt, xem lịch sử thanh toán/công nợ của mình |
| Ticket sửa chữa | Toàn quyền | Tiếp nhận, tạo, phân công, cập nhật tiến độ, ghi chi phí; không tự nghiệm thu/chấm điểm thay resident | Gửi báo hỏng (ảnh/video), theo dõi tiến độ, nghiệm thu 1–5 sao hoặc yêu cầu làm lại |
| Thông báo và bảng tin | Toàn quyền | Tạo/sửa/xóa, hẹn lịch, phát hành, thu hồi bảng tin (không sửa thông báo hóa đơn hệ thống) | Đọc bảng tin đúng phạm vi nhận & đánh dấu đã đọc |
| Chat 2 chiều theo phòng (`/mc/chat/*`) | Nhắn/xem mọi phòng trong cơ sở | Nhắn/xem mọi phòng trong cơ sở | Chỉ nhắn/xem phòng hợp đồng đang hiệu lực (lọc tin từ `contract.startsOn` trở đi) |
| Thông báo realtime Admin (SSE `/me/admin/notifications*`) | Nhận thông báo thanh toán ngân hàng & sự cố mới | Nhận thông báo thanh toán ngân hàng & sự cố mới | Không |
| Quản trị nhân sự & tài khoản (`/admin/accounts`) | Toàn quyền tạo/mời/đổi trạng thái `admin`/`landlord`, `manager`, `resident` | Chỉ xem danh sách nhân sự; chỉ tạo tài khoản `resident` | Không |
| Sổ quỹ thu chi (`/admin/cash-ledger`) & Báo cáo quản trị (`/admin/reports`) | **Toàn quyền** (xem, ghi bút toán/bù trừ, xuất CSV/PDF) | **Không xem/tải/xuất** (chặn `403` ở backend và ẩn khỏi response tổng hợp) | Không |
| Xuất cư trú & tra cứu Audit (`/admin/compliance`) | Chỉ admin *(màn hình hiện là placeholder, API xuất cư trú chưa triển khai)* | Không | Không |

Quyền chưa được cấp rõ trong bảng thuộc admin. Các tính năng Deferred/Removed không tự trở lại scope vì admin có toàn quyền.

## 2. Giới hạn hợp đồng của manager

- Cho phép nhập thông tin và **thêm hợp đồng mới** (lưu ở trạng thái `pending_activation`), xem lại hợp đồng và in mẫu theo nghiệp vụ.
- Sau khi hợp đồng đã được lưu, manager không sửa điều khoản, thành viên (`ContractParticipant`), tiền cọc, ngày, giá hoặc trạng thái; không xóa/hủy/kích hoạt (`/activate`)/gia hạn (`/renew`)/quyết toán (`/settlement`).
- Mọi thao tác chuyển trạng thái hợp đồng sau tạo đều yêu cầu quyền `contract.manage` của `admin`.

## 3. Tài khoản, đăng ký và cập nhật hồ sơ

- Admin quản trị tài khoản nhân sự & cư dân trong cơ sở; khi đình chỉ/thu hồi quyền hoặc đổi mật khẩu sẽ thu hồi phiên liên quan.
- Manager chỉ tạo tài khoản `resident`; mọi nỗ lực tạo/gán/nâng quyền `admin`/`manager` đều bị từ chối `403` ở backend.
- Cả 3 role có trang tài khoản cá nhân riêng trong portal của mình (`/admin/account` cho Admin/Manager, `/resident/account` cho Resident; `/tai-khoan?portal=admin` tự chuyển về `/admin/account`) để cập nhật avatar, họ tên và đổi mật khẩu (tối thiểu 12 ký tự).
- Cập nhật hồ sơ không được đổi role, permission, chủ sở hữu hồ sơ, phòng, liên kết hợp đồng, tiền cọc, hóa đơn hoặc thanh toán. *(Lưu ý: luồng xác minh OTP riêng khi đổi Email/SĐT trong hồ sơ cá nhân cư dân hiện chưa triển khai ở UI/API `PATCH /me/profile`.)*
- **Đăng ký công khai (`/dang-ky`, `POST /api/v1/auth/registrations`):** ở `production`, hệ thống tự động chặn (`403`) ngay khi đã tồn tại cơ sở (`organization.count() > 0`), trừ khi bật `ALLOW_PUBLIC_REGISTRATION=true`. Trong `development`/`test`, endpoint mở để khởi tạo tổ chức mới kèm xác minh OTP 6 số.

## 4. Doanh thu, sổ quỹ và báo cáo

- Manager được xem tiền và công nợ theo từng hóa đơn/giao dịch để thực hiện thu tiền; đây không phải quyền xem báo cáo doanh thu tòa nhà.
- Các endpoint summary (`/me/invoices/summary`, `/me/meter-readings/summary`, `/me/invoices/preflight`, `/me/debts`) ẩn các chỉ số tổng doanh thu toàn tòa nhà khi người gọi là `manager`.
- Sổ quỹ (`/me/cash-ledger*`), lịch sử webhook ngân hàng (`/me/apipay-webhooks`) và báo cáo quản trị (`/me/reports*`) chỉ `admin` được truy cập (`403` với `manager`/`resident`).

## 5. Ticket, bảng tin, chat và dữ liệu cư dân

- Manager quản lý ticket, bảng tin và chat trong cơ sở. Người phụ trách ticket là tài khoản `admin`/`landlord`/`manager` đang `active`, hoặc ghi nhận thợ ngoài qua trường văn bản (không tạo role technician).
- Resident chỉ truy cập hồ sơ, hợp đồng, hóa đơn đã phát hành (không xem `draft`), công nợ, ticket, tệp đính kèm (kiểm tra quyền ở `GET /me/files/:id/url`) và tin nhắn chat thuộc phòng mình đang thuê (`createdAt >= contract.startsOn`).

## 6. Trạng thái kiểm tra phân quyền hiện tại

- [x] Hệ thống chuẩn hóa đúng ba role sản phẩm `admin` (`landlord`)/`manager`/`resident`; các role khác không có quyền.
- [x] Admin thực hiện được đầy đủ chức năng đã triển khai trong scope kèm ràng buộc dữ liệu.
- [x] Manager quản lý được phòng/cư dân, chỉ số thủ công, hóa đơn/PDF, thu tiền thủ công/công nợ, ticket, bảng tin và chat phòng.
- [x] Manager thêm/xem được hợp đồng (`pending_activation`), bị chặn sửa/kích hoạt/gia hạn/quyết toán ở backend.
- [x] Manager chỉ tạo được `resident`; mọi thao tác tạo/nâng quyền `admin`/`manager` bị từ chối ở backend.
- [x] Manager bị chặn đọc báo cáo doanh thu/tháng, sổ quỹ tổng hợp và lịch sử webhook ngân hàng ở cả API lẫn UI.
- [x] Resident xem/cập nhật họ tên/avatar/mật khẩu, xem hợp đồng/hóa đơn/PDF/công nợ, thanh toán VietQR ApiPay, gửi/nghiệm thu ticket, đọc bảng tin và chat phòng đúng phạm vi.
- [x] Resident không sửa được role, hợp đồng, hóa đơn/tiền hoặc xem dữ liệu/lịch sử chat người khác.
- [ ] Màn hình tra cứu `AuditEvent` & xuất cư trú `.xlsx` (`/admin/compliance`) và xác minh OTP khi đổi liên hệ trên hồ sơ cá nhân cư dân (chưa triển khai).

## 7. Hợp đồng triển khai

Tham chiếu thêm [cross-layer contract](../.spec/design/08-cross-layer-contract.md) và chi tiết endpoint/quyền trong [HANDOFF.md](HANDOFF.md).
