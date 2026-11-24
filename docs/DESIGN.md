# Design System: HKDN

Đặc tả UI cho dự án mới. Gói không kèm artboard/ảnh màn hình; dùng các nguyên tắc và checklist dưới đây khi thiết kế, review và triển khai.

## 1. Visual Theme & Atmosphere

HKDN là product UI vận hành bất động sản: **điềm tĩnh, chính xác, có chủ đích và dễ quét**. Giao diện dùng cấu trúc, khoảng trắng và typography để tổ chức thông tin; không dựa vào trang trí, card dày đặc hoặc màu sắc cạnh tranh.

Admin là desktop-first, giống một sổ vận hành rõ ràng. Resident Portal là resident-first, giống bản kê dịch vụ/thanh toán cá nhân, không phải dashboard SaaS thu nhỏ.

## 2. Color Palette & Roles

- **Navy điều hành (`#18364C`):** điều hướng đang chọn, hành động chính và liên kết quan trọng.
- **Nền giấy nhạt (`#F6F7F8`):** nền ứng dụng, không ngả xanh hoặc dùng gradient.
- **Bề mặt trắng (`#FFFFFF`):** nội dung, sidebar, bảng và form.
- **Chữ than (`#26343D`):** tiêu đề, số liệu và nội dung chính.
- **Xám thông tin (`#6E7B84`):** metadata, mô tả, dữ liệu thứ cấp.
- **Đường chia mảnh (`#E4E8EA`):** phân tách hàng, vùng và section.
- **Trạng thái có ngữ cảnh:** xanh lá trầm cho hoàn tất/đang ở, cam trầm cho cần chú ý, đỏ trầm cho quá hạn/lỗi. Không dùng các màu này để trang trí.

## 3. Typography Rules

- Dùng **Be Vietnam Pro** xuyên suốt cả Admin Portal và Resident Portal.
- Dùng sentence case; không dùng all-caps làm nhãn trang trí.
- Hierarchy đến từ cỡ chữ, weight và khoảng cách, không đến từ nhiều màu hay badge.
- Số tiền và ngày quan trọng được căn chỉnh, dễ quét; dữ liệu thứ cấp dùng xám thông tin.

## 4. Component Stylings

- **Buttons:** góc bo nhẹ, navy chỉ dành cho một hành động chính trong mỗi màn hình. Các hành động phụ là outline hoặc text action yên tĩnh.
- **Status & Badge:** dùng `StatusIndicator` (chấm tròn nhỏ + chữ) hoặc `<Badge />` từ `@/components/ui/badge` (chuẩn shadcn Base UI Badge với các variant `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`); giữ màu tiết chế theo semantic, không tự viết pill/chip rời rạc.
- **Cards/containers:** chỉ dùng cho một nhóm thông tin có quan hệ chặt chẽ (ví dụ hồ sơ cư dân hoặc section hợp đồng). Không bọc từng hàng, từng form field hoặc từng action trong card.
- **Tables/lists:** ưu tiên nền trắng phẳng và đường chia ngang mảnh. Dòng được chọn dùng nền navy rất nhạt cùng chỉ dấu dọc mảnh.
- **Inputs/forms:** input có viền mảnh, chiều cao vừa phải và label rõ phía trên. Không dùng nền màu, shadow, icon trong ô màu hoặc phần tử bo tròn quá lớn. Form được chia bằng spacing và divider thay vì chuỗi card.
- **Icons:** line icon nhỏ, trung tính, chỉ dùng khi giúp nhận diện hành động. Không đặt icon trong ô màu trừ một ngoại lệ có ý nghĩa rõ ràng.
- **Feedback:** confirmation, error và loading ngắn gọn, nằm gần thao tác liên quan; không có banner/toast cỡ lớn làm gián đoạn.

## 5. Layout Principles

- **Admin desktop:** sidebar hẹp, top bar yên tĩnh, vùng nội dung căn trái trong lưới rõ ràng; ưu tiên list/table cho dữ liệu vận hành.
- **Resident mobile:** bề mặt phẳng, một thông tin ưu tiên duy nhất, section phân cách bằng divider và khoảng trắng; tránh xếp chồng card.
- **Resident desktop:** nội dung căn giữa với chiều rộng đọc dễ chịu; không sao chép sidebar Admin.
- Mỗi màn hình chỉ có một primary action. Chỉ dùng màu semantic khi có sự kiện cần xử lý.
- Motion chỉ phản hồi hành động của người dùng như mở panel, chọn dòng hoặc xác nhận. Tôn trọng `prefers-reduced-motion`.

### Quy tắc triển khai UI (bắt buộc đọc trước khi code)

- **Kiểm kê component trước khi làm:** Đọc trước danh sách component đang có tại `apps/web/src/components/ui/` và `apps/web/src/features/admin/components/` (như `StatusIndicator`, `TablePagination`, `InlineActionFeedback`, `SampleDataNotice`, `EvidenceUploadField`, `EvidencePreviewDialog`) và tham khảo các trang chuẩn (`debts-page.tsx`, `invoices-page.tsx`, `notices-page.tsx`, `cash-ledger-page.tsx`) để tái sử dụng đúng chuẩn, không tự tạo bản sao khác style.
- **Tối giản chữ & mật độ hiển thị:** Tránh đoạn mô tả dài dưới tiêu đề bảng, dưới từng ô input hoặc trong từng dòng bảng. Bảng chỉ hiển thị thông tin chính 1–2 dòng dễ quét; nội dung chi tiết mở trong `Sheet` bên phải khi bấm vào dòng.
- **Xem thêm quy trình đầy đủ tại:** `AGENTS.md` ở thư mục gốc dự án.


## 6. Checklist phạm vi hiện tại — 2026-11-11

Áp dụng cho một tòa nhà/dãy trọ nội bộ theo [REQUIREMENTS.md](REQUIREMENTS.md). Checkbox dùng để theo dõi thiết kế/triển khai mới; mã màn hình được giữ ổn định để truy vết.

### Quyền truy cập màn hình

Chỉ có admin, manager, resident theo [ROLES.md](ROLES.md). Admin Portal là cổng cho admin/manager theo quyền. Admin toàn quyền các màn trong scope. Manager được vận hành phòng/tầng, hồ sơ cư dân, chỉ số, hóa đơn/thu tiền/công nợ, ticket và thông báo/bảng tin; A07/A08 chỉ xem/thêm hợp đồng, F04 chỉ tạo resident. Manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo và không truy cập A11/báo cáo doanh thu/tháng hoặc dữ liệu tổng hợp tương ứng. Cấu hình hệ thống/đơn giá, cọc giữ chỗ, xác nhận quyết toán/thanh lý, audit/xuất cư trú chưa cấp cho manager, thuộc admin. Các quyền chi tiết theo ROLES.md, không suy ra quyền chỉ vì nhìn thấy một màn hình.

Resident chỉ truy cập hồ sơ/hợp đồng/hóa đơn/ticket của chính mình và bảng tin đúng người nhận.

### Dùng chung

- [ ] **F01 · Đăng nhập/phiên:** đăng nhập, refresh, đăng xuất, hết hạn và giới hạn đăng nhập.
- [ ] **F02 · Đăng ký/xác minh liên hệ:** giữ xác minh và tài khoản chờ được gán quyền; không tự cấp vai trò.
- [ ] **F03 · Tài khoản:** hồ sơ tài khoản/đăng xuất; bỏ chọn/chuyển tenant và tạo cơ sở SaaS.
- [ ] **F04 · Người dùng/phân quyền nội bộ:** admin quản trị ba role; manager chỉ tạo tài khoản resident, không chọn/gán role admin/manager. Backend kiểm tra cả tạo và nâng quyền; không có platform tenant provisioning.

### Quản lý phòng, cư dân và hợp đồng

- [ ] **A01 · Cấu hình cơ sở và tầng:** một cơ sở, địa chỉ, lịch chốt, timezone và các tầng; không có danh sách chuỗi.
- [ ] **A02 · Ma trận phòng:** hiển thị theo tầng và dữ liệu vận hành; dữ liệu cư dân/hợp đồng/hóa đơn; bỏ công suất live và cảnh báo IoT. Review giao diện trước khi đánh dấu hoàn thành.
- [ ] **A03 · Chi tiết phòng:** dữ liệu vật lý, giá thuê, sức chứa; liên kết hợp đồng/hóa đơn; chưa có danh mục tài sản.
- [ ] **A04 · Danh sách cư dân:** tìm/lọc, tạo/sửa và gắn tài khoản đúng liên hệ đã xác minh.
- [ ] **A05 · Chi tiết cư dân:** hồ sơ, giấy tờ/xe/hợp đồng và file theo quyền; che dữ liệu nhạy cảm khi không cần hiển thị đầy đủ.
- [ ] **A06 · Cọc và giữ chỗ:** xác nhận tiền thủ công/chứng từ, hạn, hủy và xung đột phòng.
- [ ] **A07 · Danh sách hợp đồng:** tìm/lọc và cảnh báo hết hạn 30/15 ngày.
- [ ] **A08 · Soạn/chi tiết hợp đồng (manager chỉ thêm/xem):** điều khoản, thành viên, người trả tiền chính, tiền cọc, dịch vụ và PDF; chưa có checklist bàn giao tài sản.
- [ ] **A10 · Quyết toán trả phòng (admin xác nhận):** chỉ số cuối nhập tay có ảnh, nợ, tiền lẻ kỳ, hoàn/cấn trừ cọc; chưa có IoT, đối soát tài sản hoặc thu hồi quyền cổng.
- [ ] **A11 · Báo cáo một cơ sở (chỉ admin):** lấp đầy, hóa đơn, thực thu, công nợ, thu chi và điện/nước từ dữ liệu thủ công; lọc thời gian/phòng, không lọc chuỗi.
- [ ] **A12 · Cư trú và audit:** xuất dữ liệu theo quyền; theo dõi job/file và hành động nhạy cảm.

### Điện nước, hóa đơn và vận hành

- [ ] **B02 · Chỉ số thủ công:** điện/nước, kỳ trước/kỳ này, ảnh bắt buộc, kiểm tra dữ liệu; đây là luồng chính, không phải fallback IoT.
- [ ] **B05 · Dịch vụ và đơn giá:** theo phòng/người/xe, fixed/tiered, thời hiệu; không sửa giá trị đã dùng trên hóa đơn phát hành. Chưa cần cấu hình VietQR.
- [ ] **B06 · Kỳ và phát hành hóa đơn:** kiểm tra dữ liệu, phát hành lô đủ điều kiện, danh sách thiếu số, tiến độ/lỗi.
- [ ] **B07 · Danh sách hóa đơn:** kỳ/phòng/trạng thái, số đã thu/còn nợ/quá hạn.
- [ ] **B08 · Chi tiết hóa đơn:** bảng kê/ảnh đồng hồ, PDF, thu thủ công bằng tiền mặt/chuyển khoản kèm chứng từ, lịch sử/audit và stale-state conflict. Chưa có QR.
- [ ] **B09 · Công nợ và sổ quỹ:** manager được xử lý công nợ/nhắc nợ và nghiệp vụ thu tiền; sổ quỹ tổng hợp, doanh thu/tổng thu chi/báo cáo tháng chỉ admin. Khoản thu thừa chờ xử lý thủ công có quyền/audit.
- [ ] **B13 · Sự cố sửa chữa (admin/manager quản lý):** Kanban, assignee, work log, nghiệm thu/đánh giá, chi phí/phụ thu; không có tab/lịch/job nhắc bảo trì.
- [ ] **B14 · Thông báo (admin/manager quản lý):** soạn, chọn người nhận trong cơ sở, phát hành và trạng thái gửi.

### Cổng cư dân — mobile-first, kiểm tra desktop

- [ ] **R01 · Hồ sơ/tài khoản:** resident xem/cập nhật hồ sơ của mình; thay liên hệ qua xác minh; không đổi role, phòng, liên kết hợp đồng hoặc dữ liệu tiền.
- [ ] **R02 · Hợp đồng:** điều khoản, tiền cọc và PDF; chưa có tài sản bàn giao.
- [ ] **R03 · Trang chủ:** hóa đơn/công nợ, ticket và cập nhật; bỏ đồng hồ điện live và nút thanh toán QR.
- [ ] **R04 · Danh sách hóa đơn:** các kỳ và số còn nợ.
- [ ] **R05 · Chi tiết hóa đơn:** bảng kê, chỉ số/ảnh, PDF, lịch sử thanh toán được quản lý ghi nhận; không hiển thị quét QR hay thông báo tự động xác nhận chuyển khoản.
- [ ] **R07 · Yêu cầu sửa chữa:** mô tả, mức độ, tối đa 5 ảnh và 1 video 30 giây; tiến độ, nghiệm thu 1–5 sao hoặc yêu cầu xử lý lại.
- [ ] **R08 · Bảng tin:** danh sách/chi tiết và file theo quyền.


### Để sau / bỏ

- **R09:** tùy chọn nhận tin chưa thuộc FR Active, SQL hoặc API v2; không là màn phải triển khai hiện tại. Giữ thông báo/bảng tin/đã đọc.

- **A09:** bàn giao tài sản; phần asset của A03/R02: để sau.
- **B01/B03/B04/R06:** quản trị công tơ IoT, freeze/snapshot tự động, cảnh báo và năng lượng realtime: để sau. Nhập số và dữ liệu chốt thủ công vẫn thuộc B02/B06/A10.
- **B10:** ngoại lệ từ webhook/đối soát tự động: để sau; thu thừa từ nhập tay vẫn xử lý ở B09 theo quyền.
- **B11/B12:** thiết bị/quyền ra vào và giám sát an ninh: để sau.
- **VietQR trong B08/R05:** để sau.
- **Lịch/nhắc bảo trì của B13:** bỏ; giữ sửa chữa ticket.

### Quyết định đã thống nhất sau rà soát

- Màu/trạng thái Matrix đã thống nhất theo [cross-layer contract](../.spec/design/08-cross-layer-contract.md): đang ở xanh lá, các trạng thái có nhãn chữ; áp dụng cùng quy tắc nhãn và màu ở các màn hình.
- FR.08.1.1 thống nhất Should Have; vẫn giữ màn xuất cư trú admin-only trong phạm vi.
- API v2 đích đã bổ sung DTO/route cần thiết; tài liệu UI không xác nhận controller/runtime đã triển khai.

## 7. Trạng thái, bảo mật và nghiệm thu giao diện

- [ ] Có loading, empty, validation/error/retry; không trình bày dữ liệu cũ/demo như dữ liệu mới.
- [ ] Xử lý 401/403/404; không để cư dân thấy dữ liệu của phòng/hợp đồng khác.
- [ ] Xử lý conflict 409/412 và giữ input; rà soát dữ liệu mới trước khi ghi nhận tiền/hợp đồng.
- [ ] Async có queued/in-progress/success/failed và cách tải lại; không phụ thuộc IoT/WebSocket để xuất PDF hay ghi nhận tiền.
- [ ] File có MIME/size policy, kiểm tra quyền, URL có hạn; che dữ liệu CCCD/chứng từ khi không cần xem đầy đủ.
- [ ] Xác nhận thao tác tài chính/hợp đồng hiển thị số tiền, trạng thái và hậu quả cụ thể.
- [ ] Backend quyết định quyền; ẩn menu/nút không thay thế authorization.
- [ ] WCAG 2.2 AA, keyboard/focus, nhãn form, semantic status có chữ và reduced motion.
- [ ] Admin kiểm tra desktop/zoom; Resident kiểm tra mobile nhỏ và desktop.
- [ ] Chỉ đánh dấu hoàn thành UI sau review thực tế; cập nhật tài liệu không tương đương nghiệm thu runtime.

- [ ] Kiểm tra manager bị chặn báo cáo doanh thu/tháng qua API/export/file; không nhúng số liệu cấm trong response rồi chỉ ẩn UI.
- [ ] Kiểm tra manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo hoặc nâng quyền lên admin/manager bằng endpoint khác.

## 8. Hợp đồng dữ liệu hiện hành

Thiết kế theo [API v2](../.spec/api/openapi.yaml), [ERD](../.spec/design/06-database-erd.md) và ROLES.md. Không nhận tenant/facility từ client. Chỉ số nhập tay không yêu cầu meter ID; người xử lý ticket là user ID admin/manager, không membership/technician ID. Invoice tách nghĩa vụ kỳ mới và phần hiển thị nợ cũ; không hiển thị KPI doanh thu cho manager. Tạo hợp đồng là một form/lệnh bundle; manager không có nút sửa/xóa/kích hoạt sau lưu.

## 9. Đồng bộ các luồng chi tiết

Theo [cross-layer contract](../.spec/design/08-cross-layer-contract.md): Matrix dùng displayStatus và ẩn phòng inactive; self-account/password áp dụng cả ba role; contact change tách initial verification; R05 dùng meterEvidence và không xem draft invoice; ticket completion/rating là nghiệm thu của resident, operator cập nhật tiến độ. Upload completion dùng checksum/byteSize, không dùng form nhập lý do.
