# HKDN — Phân quyền admin, manager, resident

**Cập nhật:** 2026-11-11. Chủ dự án đã xác nhận manager có quyền vận hành phòng/cư dân/điện nước/hóa đơn/thu tiền/công nợ; resident giữ quyền hợp đồng, ticket và bảng tin.

Áp dụng cho [phạm vi quản lý nội bộ một cơ sở](REQUIREMENTS.md). Chỉ có **3 role chính xác:** `admin`, `manager`, `resident`. Chức danh chủ nhà, kế toán, kỹ thuật viên hoặc bảo vệ không tạo thêm role. Admin Portal là tên cổng quản trị dùng cho admin và manager theo quyền, không phải role thứ tư.

## 1. Bảng phân quyền

| Chức năng | admin | manager | resident |
|---|---|---|---|
| Cấu hình hệ thống/cơ sở, đơn giá và dịch vụ | Toàn quyền | Không quản trị cấu hình toàn hệ thống | Không |
| Phòng, tầng và ma trận phòng | Toàn quyền | Quản lý vận hành phòng và tầng | Không truy cập dữ liệu quản trị |
| Hồ sơ cư dân | Toàn quyền | Quản lý hồ sơ cư dân | Xem/cập nhật hồ sơ của chính mình |
| Cọc giữ chỗ, chính sách cọc | Toàn quyền | Không được cấp thêm quyền ngoài tạo hợp đồng trong lần chốt role này | Chỉ xem tiền cọc trên hợp đồng của mình |
| Xem/tạo hợp đồng | Toàn quyền | Xem và thêm hợp đồng mới | Chỉ xem hợp đồng của mình |
| Sửa/xóa hợp đồng đã tạo | Toàn quyền theo ràng buộc dữ liệu nghiệp vụ | **Không** | Không |
| Kích hoạt/gia hạn/thanh lý, xác nhận quyết toán làm đổi trạng thái hợp đồng | Toàn quyền | **Không**; quyền thêm không bao gồm thay đổi hợp đồng đã tạo | Không |
| Nhập chỉ số điện/nước thủ công và ảnh | Toàn quyền | Được nhập/quản lý dữ liệu nghiệp vụ | Chỉ xem số liệu/ảnh trên hóa đơn của mình |
| Lập/phát hành/xem/xuất hóa đơn PDF | Toàn quyền | Được vận hành hóa đơn | Chỉ xem/tải hóa đơn của mình |
| Ghi nhận thanh toán thủ công và công nợ | Toàn quyền | Được ghi nhận tiền mặt/chuyển khoản, theo dõi nợ và nhắc nợ | Chỉ xem tình trạng thanh toán/nợ của mình |
| Ticket sửa chữa | Toàn quyền | Tiếp nhận, tạo, phân công, cập nhật tiến độ, xử lý theo luồng nghiệm thu và ghi chi phí; không tự chấm điểm/xác nhận thay resident | Gửi/theo dõi ticket của mình, nghiệm thu/đánh giá hoặc yêu cầu xử lý lại |
| Thông báo và bảng tin | Toàn quyền | Tạo/sửa/xóa, phát hành và quản lý bảng tin/thông báo của cơ sở | Đọc thông báo được gửi cho mình |
| Tạo tài khoản admin | Được | **Không** | Không |
| Tạo tài khoản manager | Được | **Không** | Không |
| Tạo tài khoản resident | Được | Được | Không tạo tài khoản cho người khác |
| Cấp/đổi role hoặc quyền hệ thống | Toàn quyền | Không; tài khoản manager tạo luôn là resident | Không |
| Báo cáo doanh thu tòa nhà, tổng hợp tài chính/báo cáo tháng | **Toàn quyền** | **Không xem/tải/xuất** | Không |
| Số tiền từng hóa đơn/giao dịch/công nợ phục vụ vận hành | Toàn quyền | Được xem trong nghiệp vụ được giao | Chỉ dữ liệu của mình |
| Báo cáo quản trị toàn cơ sở, sổ quỹ tổng hợp, audit và xuất cư trú | Toàn quyền | Chưa cấp quyền; không suy ra từ quyền vận hành | Không |

Quyền chưa được cấp rõ trong bảng thuộc admin. Quyền admin toàn bộ chức năng hiện hành vẫn tuân thủ ràng buộc dữ liệu: không sửa hóa đơn đã phát hành tùy ý, không xóa audit hoặc phá liên kết tiền/hợp đồng. Các tính năng Deferred/Removed không tự trở lại scope vì admin có toàn quyền.

## 2. Giới hạn hợp đồng của manager

- Cho phép nhập thông tin và **thêm một hợp đồng mới**, xem lại hợp đồng và PDF theo nghiệp vụ.
- Sau khi hợp đồng đã được lưu/tạo, manager không sửa điều khoản, thành viên, tiền cọc, ngày, giá hoặc trạng thái; không xóa/hủy/gia hạn/thanh lý hay xác nhận quyết toán làm đổi hợp đồng.
- Quyền vận hành phòng/hồ sơ cư dân không cho phép xóa dây chuyền, sửa liên kết hoặc dùng endpoint khác để thay đổi/xóa hợp đồng. Ghi nhận tiền hoặc sửa thông tin hồ sơ không tự viết lại điều khoản/snapshot hợp đồng đã lưu.
- Không mặc định kế thừa toàn bộ quyền của role quản lý cũ trong code. Việc chuyển trạng thái hợp đồng sau tạo do admin thực hiện theo ràng buộc nghiệp vụ.

## 3. Tài khoản và cập nhật hồ sơ

- Admin tạo và quản lý tài khoản với một trong ba role.
- Manager chỉ tạo tài khoản resident. Server kiểm tra role đích, không chỉ ẩn lựa chọn admin/manager; không cho manager dùng sửa tài khoản, import, gán membership hoặc sửa permission để nâng quyền.
- Manager không quản trị tài khoản admin/manager khác; việc cập nhật mật khẩu/thông tin tài khoản của chính mình theo luồng cá nhân vẫn được phép.
- Resident xem và cập nhật hồ sơ cá nhân của chính mình; các trường thông tin cá nhân như họ tên, ngày sinh, thông tin liên hệ, địa chỉ/ảnh hồ sơ được kiểm tra hợp lệ. Thay email/SĐT dùng quy trình xác minh liên hệ.
- Cập nhật hồ sơ không được đổi role, permission, chủ sở hữu hồ sơ, phòng, liên kết hợp đồng, tiền cọc, hóa đơn, thanh toán hoặc thông tin của người khác.
- Nếu có đăng ký công khai trong code hiện hữu, không cho người đăng ký tự chọn admin/manager. Cơ chế tạo/kích hoạt tài khoản phải tuân thủ ba role và bước gán quyền hợp lệ.

## 4. Doanh thu và báo cáo

- Manager được xem tiền và công nợ theo hóa đơn/giao dịch để thực hiện thu tiền; đây không phải quyền xem báo cáo doanh thu tòa nhà.
- Dashboard/KPI doanh thu, tổng thu/chi/dòng tiền toàn cơ sở, báo cáo tài chính tháng và file xuất tương ứng chỉ admin được truy cập.
- Chặn manager ở API, query tổng hợp, export, file/download và kênh cập nhật dữ liệu; không chỉ giấu menu hoặc nút.
- Response phục vụ manager không kèm sẵn tổng doanh thu, số liệu báo cáo tháng hoặc liên kết tải báo cáo. Không nhúng các giá trị đó trong trang/HTML rồi chỉ ẩn bằng CSS.

## 5. Ticket, bảng tin và dữ liệu cư dân

- Manager quản lý ticket và bảng tin trong cơ sở duy nhất. Người phụ trách xử lý trong hệ thống là tài khoản admin/manager; thợ ngoài có thể được ghi là thông tin công việc, không tạo role technician.
- Resident chỉ truy cập hồ sơ/hợp đồng/hóa đơn/ticket của chính mình và thông báo đúng người nhận; không xem dữ liệu cư dân khác bằng cách đổi ID.
- Chi phí ticket có thể ghi nhận theo nghiệp vụ; việc này không cấp quyền xem báo cáo doanh thu/sổ quỹ tổng hợp cho manager.
- Tệp hồ sơ, chứng từ, PDF, ảnh ticket và export đều tuân theo cùng quyền của đối tượng liên quan.

## 6. Tiêu chí kiểm tra khi triển khai

- [ ] Hệ thống chỉ nhận ba role admin/manager/resident; role không hợp lệ bị từ chối.
- [ ] Admin thực hiện được đầy đủ chức năng trong scope với các ràng buộc dữ liệu còn hiệu lực.
- [ ] Manager quản lý được phòng/cư dân, chỉ số thủ công, hóa đơn/PDF, thu tiền/công nợ, ticket và thông báo/bảng tin.
- [ ] Manager thêm/xem được hợp đồng nhưng không sửa/xóa hoặc thay đổi trạng thái hợp đồng đã tạo; kiểm tra cả thao tác gián tiếp.
- [ ] Manager tạo được resident; mọi cách tạo/gán/nâng quyền lên manager/admin đều bị từ chối ở backend.
- [ ] Manager không đọc được báo cáo doanh thu/tháng qua trang, API, export, file hoặc response tổng hợp.
- [ ] Resident cập nhật được hồ sơ của mình, xem hợp đồng/hóa đơn/PDF, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin.
- [ ] Resident không sửa role, quan hệ phòng/hợp đồng, hóa đơn/tiền hoặc dữ liệu người khác.
- [ ] Truy cập/thao tác nhạy cảm được ghi audit; ẩn menu không thay thế kiểm tra quyền.


## 7. Hợp đồng triển khai

Áp dụng [cross-layer contract](../.spec/design/08-cross-layer-contract.md). Bộ tài liệu là đầu vào để xây ứng dụng mới; không coi kiểm tra schema là bằng chứng HTTP/UI đã hoàn thành.
