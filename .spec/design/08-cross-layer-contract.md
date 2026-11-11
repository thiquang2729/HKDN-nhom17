# Cross-layer contract — consistency review 2026-11-11

Nguồn hành vi: [REQUIREMENTS](../../docs/REQUIREMENTS.md), [ROLES](../../docs/ROLES.md), FR Active. SQL/Prisma/API/UI phải tuân thủ các quyết định dưới đây; gói này là thiết kế cho codebase mới.

## Matrix và màu

GET /room-matrix trả RoomMatrixItem có displayStatus; không dùng Room.operationalStatus thay cho trạng thái thuê. SQL app.room_matrix ưu tiên maintenance → expiring → occupied → reserved → vacant. Phòng inactive không xuất hiện trong matrix nhưng vẫn có trong quản trị phòng khi lọc. Tooltip mở dữ liệu cư dân/hợp đồng/hóa đơn qua endpoint đã kiểm tra quyền.

Các trạng thái giữ chỗ ở là active/expiring/expired/settling. Qua ngày hết hạn nhưng chưa thanh lý không tự biến phòng thành trống: Matrix báo expiring/cần xử lý quá hạn; resident còn quan hệ ở được gửi ticket. Hợp đồng đã có hiệu lực nhưng ngày bắt đầu ở tương lai hiển thị reserved. Admin phải kết thúc hợp đồng cũ trước khi kích hoạt người mới nhận phòng hiện tại. Đây không phải tự gia hạn hay tự tính thêm tiền thuê ngoài thời hạn; Billing/Contracts phải dựa điều khoản và quyết định gia hạn/quyết toán của admin.

RoomMatrixItem.isContractOverdue phân biệt “Sắp hết hạn” và “Quá hạn hợp đồng” trong cùng trạng thái expiring. Các collection có filter được khai báo trong OpenAPI (tầng/phòng/trạng thái/kỳ/search); filter không làm rộng quyền hoặc dữ liệu resident.

| Trạng thái | Nhãn | Màu/ngữ nghĩa UI |
|---|---|---|
| vacant | Trống | Xám trung tính |
| reserved | Đã cọc | Vàng/cam trầm |
| occupied | Đang ở | Xanh lá trầm |
| expiring | Sắp hết hạn | Cam cần chú ý |
| maintenance | Bảo trì | Xám + nhãn/biểu tượng sửa chữa |

Đây là palette theo design hiện hành, đỏ được dùng cho lỗi/quá hạn thay vì trạng thái đang ở. Mọi trạng thái có chữ; màu đỏ dành lỗi/quá hạn/cần xử lý khẩn. Không đổi nghĩa trạng thái chỉ bằng màu.

## Hồ sơ và Identity

- GET/PATCH /me/account cho cả ba role, chỉ sửa displayName; POST /me/password xác minh mật khẩu cũ, lưu hash mới và revoke phiên khác.
- GET/PATCH /me/profile chỉ resident, whitelist họ tên/ngày sinh/giới tính/địa chỉ/ảnh của mình; giấy tờ đã dùng trong hợp đồng không tự sửa ở đây.
- Đổi email/SĐT đi /me/contact-change-challenges → /me/contact-changes, bound session actor; challenge purpose=contact_change khác initial_verification. Code hash, expiry, single-use/attempt limits do Identity kiểm tra; không lấy user ID/role từ body.
- Credential tables không mở cho business runtime. Private Identity pool dùng DB role hkdn_internal_identity theo identity-grants.sql, không có role/status UPDATE, account create hoặc business-table DML. Nó là danh tính kỹ thuật của service, không phải role sản phẩm thứ tư. Auth service phải kiểm tra code/password và actor/challenge ownership; SQL grants không thay kiểm tra đó.
- AccountCreate/RegistrationInput bắt buộc ít nhất email hoặc phone. Resident response có identityDocuments/vehicles theo quyền; không trả ciphertext/hash/key version.

## Hóa đơn và số điện nước

- Resident không xem draft invoice hoặc lines/PDF/evidence của draft. Sau phát hành hoặc hủy có lịch sử, chỉ xem hóa đơn có quan hệ của mình.
- InvoiceLine điện/nước có meterEvidence gồm chỉ số trước/sau, utility, thời gian và evidenceFileId. API compose từ dòng hóa đơn + reading được quyền; không cấp endpoint vận hành manual-readings cho resident. SQL RLS chỉ đọc reading đã gắn hóa đơn được phép hoặc quyết toán đã xác nhận của mình.
- period_close yêu cầu billingPeriodId; move_out yêu cầu contractId. Không phụ thuộc meter ID/IoT.
- Void là trạng thái cuối, không phát hành lại cùng record; muốn sửa phát hành record mới hợp lệ. Payment-exception payment/amount giữ nguyên, chỉ admin giải quyết bằng note/actor/time có audit.
- SettlementCalculation có depositHeldVnd/outstandingDebtVnd/utilityChargesVnd/depositAppliedVnd/refundVnd/remainingPayableVnd. Draft chưa tính có thể dùng null; trước confirm phải có object được module tính/kiểm tra, không tin tổng tiền do client tự khai.

## Ticket và upload

Ticket bắt đầu new, không có rating/feedback giả. Admin/manager đưa tiến độ sang assigned/in_progress/awaiting_acceptance/cancelled; reporting resident quyết định completed hoặc reopened và chấm điểm/phản hồi. Thợ ngoài không tạo role mới. Hoàn tất upload dùng checksum/byteSize, backend đối chiếu bytes/MIME/quét file; video duration do server đọc và lưu, không tin client. Ảnh profile phải đúng purpose, available và thuộc resident khi tự cập nhật.

## Giá, revisions và phần chưa thuộc scope

Biểu giá đã dùng không thêm/sửa/xóa tiers; tạo plan/thời hiệu mới. Fixed dùng một tier [0,∞); tiered không chồng và phải bao phủ lượng dùng được tính. Kiểm tra độ liên tục/cách làm tròn và tính giá thuộc Billing service, không tuyên bố SQL đã có toàn bộ engine tính giá.

Resource responses cung cấp ETag; If-Match áp dụng mutation có kiểm soát phiên bản. Logout không yêu cầu ETag chưa có. Snapshot/record append-only không được sửa bằng việc đổi version.

R09 tùy chọn nhận tin chưa thuộc FR Active/schema/API nên nằm ngoài scope hiện tại. Chức năng thông báo/bảng tin và đánh dấu đã đọc vẫn giữ; không tự thêm bảng notification_preferences hoặc mở lại nhắc bảo trì.

## Trạng thái thực thi

Các ràng buộc có trigger/policy được kiểm tra bằng regression SQL. Các bước Identity HTTP, tính giá/quyết toán/PDF, video scanning, outbox/delivery/export và ETag HTTP vẫn là yêu cầu triển khai API/app v2; không coi OpenAPI/schema là bằng chứng runtime đã hoàn tất.
