# HKDN — Ngữ cảnh nghiệp vụ

**Cập nhật:** 2026-11-26. [Phạm vi hiện hành](REQUIREMENTS.md).

## Mô hình hiện tại

HKDN phục vụ nội bộ một tòa nhà hoặc một dãy trọ. Không có luồng SaaS tạo/chọn tenant, quản lý nhiều chủ nhà hoặc tổng hợp chuỗi cơ sở. Admin và Resident Portal dùng chung dữ liệu của cơ sở duy nhất theo quyền.

## Role sản phẩm

Chỉ có `admin`, `manager`, `resident` theo [ROLES.md](ROLES.md). Admin toàn quyền trong scope; manager có quyền vận hành, ticket và bảng tin nhưng chỉ thêm/xem hợp đồng, chỉ tạo resident, không xem báo cáo doanh thu/tháng. Resident tự cập nhật hồ sơ, xem hóa đơn/hợp đồng, ticket của mình và bảng tin được phép. Chức danh kế toán/kỹ thuật không tạo thêm role. Admin Portal là tên cổng dùng chung cho admin và manager.

## Thuật ngữ

- **Cơ sở (Facility):** tòa nhà/dãy trọ duy nhất được cấu hình trong hệ thống; có nhiều phòng và có thể có nhiều tầng.
- **Phòng (Room):** đơn vị cho thuê trong cơ sở. Trống/đã cọc/đang ở/sắp hết hạn được suy ra từ giữ chỗ và hợp đồng; trạng thái vật lý trống/bảo trì được quản lý riêng.
- **Cư dân (Resident):** người thuê/thành viên hợp đồng. Không dùng từ tenant để chỉ cư dân.
- **Người trả tiền chính (Primary payer):** một thành viên chịu trách nhiệm hóa đơn và cọc của hợp đồng.
- **Giữ chỗ (Reservation):** giữ một phòng có hạn sau khi ghi nhận cọc thủ công; chưa phải hợp đồng đang thuê.
- **Cọc bảo đảm (Security deposit):** tiền giữ theo hợp đồng; tách khỏi thanh toán hóa đơn.
- **Chỉ số thủ công (Manual meter reading):** chỉ số điện/nước do nhân viên nhập theo phòng và kỳ, kèm ảnh đồng hồ. Đây là nguồn dữ liệu hiện tại để lập hóa đơn và quyết toán.
- **Chỉ số chốt kỳ:** dữ liệu được xác nhận làm căn cứ tính tiền; không tự thay đổi theo lần nhập mới sau phát hành hóa đơn.
- **Hóa đơn (Invoice):** yêu cầu thanh toán đã phát hành theo hợp đồng/kỳ; chi tiết đơn giá, lượng dùng và số tiền được giữ nguyên; hỗ trợ xuất PDF.
- **Thanh toán (Payment):** thực thu tiền mặt/chuyển khoản được nhân viên có quyền ghi nhận kèm chứng từ, sau đó phân bổ vào hóa đơn.
- **Công nợ:** số còn phải thu sau các khoản thanh toán đã phân bổ; hỗ trợ thanh toán một phần và theo dõi quá hạn.
- **Tiền thừa:** phần thực thu chưa được phân bổ, chờ người có quyền xử lý; không tự thành cọc hoặc credit.
- **Ticket:** yêu cầu sửa chữa có thể gắn phòng, người báo, người xử lý, tiến độ, nghiệm thu và chi phí; không bắt buộc có danh mục tài sản.
- **Thu chi:** sổ theo dõi tiền thực thu và khoản chi, tránh tính hai lần khoản thanh toán/phụ thu.

## Mô hình kỹ thuật

property_settings singleton, users.role và app.actor_id là nền tảng của mô hình một cơ sở. SQL/Prisma ở database/internal; HTTP /api/v1 theo .spec/api/openapi.yaml. Backend xác minh session, đọc role/status mới từ database (chỉ chấp nhận `admin`/`landlord`, `manager`, `resident`) và không nhận tenant/role tùy ý từ client; trên Frontend, cổng Admin vận hành 100% qua dữ liệu API thật (không dùng store dữ liệu mẫu), tự động gia hạn phiên làm việc 15 phút đồng bộ đa tab (`fetchWithSessionRefresh` trong `tenant-context.ts`) và kiểm soát đồng thời bằng `ETag` / `If-Match` trên hóa đơn, chỉ số, biểu giá/dịch vụ, ticket và thông báo. Toàn bộ hình ảnh và tệp đính kèm (ảnh, PDF chứng từ/thông báo, video ticket) được lưu trên **Cloudflare R2 (Private Bucket)** qua bảng metadata trung tâm `FileObject` (đã loại bỏ hoàn toàn các cột base64 `*DataUrl` / `dataUrl` khỏi MySQL), upload qua `POST /api/v1/me/files/upload` (xác thực magic-bytes, MIME, dung lượng, SHA-256) chỉ khi người dùng bấm xác nhận/lưu (chọn tệp chỉ xem trước cục bộ bằng `URL.createObjectURL`), và xem/tải qua Presigned GET URL có hạn sau khi backend kiểm tra quyền đối tượng liên quan (`GET /api/v1/me/files/:id/url`).

## Toàn vẹn tiền, vận hành & quyết toán

current_total_vnd là nghĩa vụ mới của hóa đơn (tính theo ngày thực tế cho hợp đồng lẻ kỳ; điện/nước bậc thang tối thiểu 2 bậc và tách dòng theo từng bậc với bậc cuối không giới hạn trên; dịch vụ định kỳ khóa đổi `billingBasis` sau khi đã phát hành hóa đơn và chỉ tính đúng danh mục/số lượng đăng ký trên `ContractService`, dịch vụ `per_room` chia đều giữa các hợp đồng đăng ký cùng phòng). prior_debt_display_vnd chỉ hiển thị tham chiếu, không tạo thêm gốc phải thu. Payments cash/bank_manual bắt buộc `If-Match` + `idempotencyKey` (kiểm tra trùng cả `externalReference`), được phân bổ về hóa đơn gốc; tiền thừa chờ admin xử lý, tiền cọc thuộc hợp đồng. Sổ quỹ append-only: khi hủy ticket hoặc điều chỉnh chi phí sửa chữa `expense`, hệ thống tự sinh bút toán bù trừ ngược chiều gắn `adjustedFromId`. Sự cố (Ticket) chỉ gắn vào hợp đồng đã bắt đầu ở (`startsOn <= hôm nay`) và bắt buộc có nhân sự `active` hoặc thợ ngoài khi ở trạng thái xử lý. Thông báo tòa nhà đóng băng danh sách cư dân đang cư trú tại thời điểm phát hành (`recipientSnapshotted`), tính lại trạng thái đã đọc theo phiên bản (`readRevision >= revision`), và thu hồi hết hạn qua `OutboxWorker` (giữ `GET` hoàn toàn idempotent). Báo cáo tháng cắt ngày theo múi giờ `Asia/Ho_Chi_Minh`, chống CSV Formula Injection và truy vết gốc tiền cọc qua `adjustedFromId`. Khi chấm dứt/quyết toán hợp đồng, bắt buộc công nợ hóa đơn bằng `0`, phụ thu sửa chữa chưa lập hóa đơn bằng `0` và đã chốt đủ chỉ số điện/nước trả phòng (`move_out`, không ghi trùng) kèm ảnh.

Chi tiết theo [cross-layer contract](../.spec/design/08-cross-layer-contract.md).
