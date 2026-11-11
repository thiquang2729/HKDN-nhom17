# HKDN — Phạm vi quản lý nội bộ một cơ sở

**Cập nhật:** 2026-11-11. Quyết định phạm vi do chủ dự án xác nhận trong cuộc trao đổi cùng ngày.

## 1. Mô hình sản phẩm

HKDN phục vụ nội bộ **một tòa nhà hoặc một dãy trọ** do một đơn vị quản lý vận hành. Cơ sở có nhiều phòng và có thể có nhiều tầng. Không xây sản phẩm SaaS cho nhiều chủ nhà, không quản lý chuỗi, không bán gói dịch vụ, không có giao diện tạo/chọn/chuyển tenant hay quản trị khách hàng SaaS.

Hệ thống chỉ có ba role: **admin, manager, resident**, theo [bảng phân quyền](ROLES.md). Admin toàn quyền; manager vận hành phòng/cư dân/điện nước/hóa đơn/thu tiền/công nợ, quản lý ticket và bảng tin, chỉ thêm/xem hợp đồng và chỉ tạo tài khoản resident. Manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo/cấp role admin hoặc manager, không xem doanh thu/báo cáo tháng. Resident xem hóa đơn/hợp đồng của mình, cập nhật hồ sơ cá nhân, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin.

Admin Portal là cổng vận hành cho admin và manager theo quyền; Resident Portal phục vụ resident. Quyền xem dữ liệu phải kiểm tra ở backend theo role và quan hệ cư dân/phòng/hợp đồng.

Đây là baseline yêu cầu/thiết kế/database/API duy nhất cho dự án khởi tạo mới. Database trống được tạo từ SQL trong gói; không cần mã nguồn hoặc dữ liệu của dự án trước.

## 2. Tính năng hiện tại

| Nhóm | Phạm vi thực hiện |
|---|---|
| Cơ sở và phòng | Cấu hình thông tin một cơ sở; quản lý tầng, phòng, diện tích, sức chứa, giá thuê; ma trận phòng và trạng thái. |
| Cư dân và hợp đồng | Hồ sơ, giấy tờ, phương tiện, thành viên; cọc giữ chỗ, hợp đồng/PDF, nhắc hết hạn 30/15 ngày, quyết toán trả phòng. |
| Điện nước thủ công | Nhập chỉ số đầu/cuối kỳ theo phòng, ảnh đồng hồ bắt buộc, kiểm tra chênh lệch; nhập chỉ số cuối khi trả phòng. |
| Dịch vụ và đơn giá | Phí theo phòng/người/phương tiện; giá điện nước cố định hoặc bậc thang, có thời hiệu. |
| Hóa đơn | Kiểm tra dữ liệu, lập/phát hành theo lô, xem chi tiết, xuất/tải PDF và lịch sử hóa đơn. Hóa đơn đã phát hành giữ nguyên số liệu. |
| Thanh toán thủ công và công nợ | Nhân viên xác nhận tiền mặt/chuyển khoản trực tiếp kèm chứng từ, gạch nợ đủ/một phần; theo dõi còn nợ/quá hạn và nhắc nợ. |
| Thu chi và báo cáo | Sổ quỹ thu/chi, số tiền lập hóa đơn, thực thu, công nợ, lấp đầy và tiêu thụ từ chỉ số thủ công của một cơ sở. |
| Sự cố sửa chữa | Cư dân báo hỏng; phân loại, phân công, Kanban, tiến độ, nghiệm thu/đánh giá và ghi nhận chi phí theo ticket. |
| Thông báo và cổng cư dân | Bảng tin, thông báo; cư dân xem hồ sơ/hợp đồng, hóa đơn, tình trạng thanh toán, gửi/theo dõi ticket. |
| Quản trị và dữ liệu | Chỉ ba role admin/manager/resident theo ROLES.md; bảo vệ giấy tờ/chứng từ, audit và xuất cư trú theo quyền. Admin quản trị mọi role; manager chỉ tạo resident. |

## 3. Để sau và loại bỏ

| Hạng mục | Quyết định |
|---|---|
| Quản lý tài sản, thiết bị trong phòng | **Deferred — để sau.** Chưa lập danh mục tài sản/serial, khấu hao hoặc vòng đời tài sản. |
| Bàn giao tài sản check-in/check-out | **Deferred — để sau.** Không bắt buộc danh mục, ảnh/biên bản bàn giao hoặc đối soát hư hao tài sản để kích hoạt/thanh lý hợp đồng. |
| IoT và năng lượng realtime | **Deferred — để sau.** Chưa tích hợp MQTT/công tơ Wi-Fi, telemetry, chốt tự động 23:59, lệnh chốt tức thời, cảnh báo thiết bị, biểu đồ realtime hoặc dự báo tiền điện. |
| VietQR và webhook ngân hàng | **Deferred — để sau.** Chưa tạo QR, tích hợp ngân hàng hay tự gạch nợ. Chuyển khoản được nhân viên ghi nhận thủ công. |
| Kiểm soát ra vào | **Deferred — để sau.** Chưa tích hợp vân tay, thiết bị cổng, cấp/thu hồi quyền, access log hay cảnh báo an ninh. |
| Nhắc lịch bảo trì | **Removed — bỏ khỏi yêu cầu.** Không có lịch/chu kỳ/job nhắc bảo trì trước 7 ngày, popup hoặc email nhắc bảo trì. Báo hỏng và xử lý sửa chữa theo ticket vẫn giữ. |
| SaaS, nhiều chủ nhà/nhiều cơ sở | **Superseded — thay mô hình.** Thay bằng vận hành nội bộ một cơ sở; không coi đây là backlog SaaS bắt buộc. |

## 4. Quy tắc cho các luồng bị ảnh hưởng

1. **Nhận phòng:** hồ sơ → xác nhận cọc thủ công → hợp đồng/thành viên/người trả tiền chính → admin kích hoạt. Manager được thêm hợp đồng mới, không đổi hợp đồng đã lưu. Chưa có bước bàn giao tài sản hoặc cấp quyền vân tay.
2. **Hóa đơn tháng:** nhập chỉ số thủ công và ảnh → kiểm tra đơn giá/dịch vụ/chỉ số → phát hành cho phòng đủ dữ liệu → xuất PDF. Phòng thiếu chỉ số cần thiết được đưa vào danh sách chờ bổ sung, không tính bằng 0 hoặc bằng dữ liệu demo.
3. **Thu tiền:** nhân viên nhập thực thu, phương thức, ghi chú/chứng từ → xác nhận có quyền → ghi payment/phân bổ vào hóa đơn → cập nhật công nợ và sổ quỹ. Thiếu tiền giữ nợ; đủ tiền đánh dấu đã thanh toán; thừa tiền chờ người có quyền xử lý, không tự chuyển thành cọc/credit.
4. **Chống trùng:** hai nhân viên hoặc hai lần gửi lại cùng thao tác không được ghi nhận trùng tiền. Kiểm tra phiên bản/trạng thái hóa đơn trước xác nhận; dữ liệu cũ phải được tải lại và rà soát.
5. **Trả phòng (admin xác nhận quyết toán/thanh lý):** nhập chỉ số cuối thủ công kèm ảnh → tính tiền điện/nước lẻ kỳ và công nợ → cấn trừ/hoàn cọc → thanh lý → trả phòng về trống/bảo trì. Giữ quy tắc phân bổ bậc theo số ngày ở thực tế đã có; không chờ IoT, bàn giao tài sản hoặc lệnh thu hồi vân tay.
6. **Sửa chữa:** ticket có thể gắn phòng mà không cần mã tài sản. Chi phí tòa nhà vào sổ chi; khoản cư dân chịu được duyệt thành phụ thu kỳ sau. Không sửa trực tiếp hóa đơn đã phát hành.
7. **Phân quyền:** các quyền khác theo [ROLES.md](ROLES.md); báo cáo doanh thu/tài chính tháng toàn cơ sở chỉ admin, manager chỉ xem dữ liệu hóa đơn/giao dịch/công nợ phục vụ vận hành.
8. **Bảo mật:** một cơ sở vẫn cần kiểm tra quyền backend, giới hạn dữ liệu cư dân, bảo vệ file/CCCD, audit và sao lưu. Chưa có lý do tắt RLS hoặc dùng quyền database đặc biệt.

## 5. Trạng thái yêu cầu và nghiệm thu

- Danh mục có tổng 31 mã FR: **20 Active, 10 Deferred, 1 Removed**. Active là phạm vi hiện tại, không đồng nghĩa đã code hoặc đã nghiệm thu.
- Phần tài sản/bàn giao trong FR.00.2.2 được để sau; phần hợp đồng/quyết toán vẫn Active.
- NFR.01 đổi thành kiểm soát dữ liệu nội bộ; NFR.02 về độ trễ webhook để sau; NFR.04 chỉ giữ hiệu năng lập hóa đơn, để sau tải chốt công tơ IoT.
- FR.08.1.1 là Should Have và vẫn trong phạm vi hiện tại. Bổ sung FR.09 cho tài khoản/role, self-profile, cơ sở/phòng, hồ sơ cư dân, đơn giá, sổ quỹ và file/audit.
- Luồng nghiệm thu hiện tại: giữ chỗ → hợp đồng; chỉ số thủ công → hóa đơn PDF; thanh toán thủ công → công nợ/sổ quỹ; trả phòng bằng chỉ số thủ công; ticket → nghiệm thu; thông báo → cư dân.
- Không yêu cầu QR, MQTT, thiết bị vân tay, bàn giao tài sản hay nhắc bảo trì để nghiệm thu các luồng hiện tại.

## 6. Cách đọc tài liệu

Tài liệu này là nguồn xác định **phạm vi sản phẩm hiện hành**, cùng [danh mục FR](../.spec/functional-requirements/_index.md), [NFR](../.spec/non-functional-requirements/_index.md), [phân quyền](ROLES.md), [thiết kế UI](DESIGN.md) và [kế hoạch triển khai](IMPLEMENTATION_PLAN.md).

Bắt đầu theo [kế hoạch triển khai mới](IMPLEMENTATION_PLAN.md). ADR/ERD, SQL/Prisma và OpenAPI trong gói xác định thiết kế triển khai mới. Không cần duy trì schema hoặc client khác. Trạng thái triển khai thực tế do bạn cập nhật sau từng đợt kiểm thử.

## 7. Nguồn database/API hiện hành

[ERD](../.spec/design/06-database-erd.md) · [SQL baseline](../database/internal/migrations/0001_internal.sql) · [Prisma target](../database/internal/schema.prisma) · [OpenAPI v2](../.spec/api/openapi.yaml) · [khởi tạo mới](../database/internal/SETUP.md). Database mới không có tenant/membership hay bảng của tính năng để sau. Chỉ số thủ công là nguồn billable; nợ cũ không tạo nghĩa vụ trùng.

Chi tiết đã đối chiếu xuyên UI/FR/API/SQL tại [cross-layer contract](../.spec/design/08-cross-layer-contract.md); dùng cùng quyết định khi triển khai, áp dụng cùng quy tắc trong mọi module.
