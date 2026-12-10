# Design System: HKDN

**Cập nhật:** 2026-12-10. Đồng bộ giữa đặc tả UI và triển khai thực tế tại `apps/web/src/`.

## 1. Visual Theme & Atmosphere

HKDN là product UI vận hành bất động sản: **điềm tĩnh, chính xác, có chủ đích và dễ quét**. Giao diện dùng cấu trúc, khoảng trắng và typography để tổ chức thông tin; không dựa vào trang trí, card dày đặc hoặc màu sắc cạnh tranh.

Admin là desktop-first (bố cục shadcn `dashboard-01`), giống một sổ vận hành rõ ràng. Resident Portal hỗ trợ cả mobile (thanh điều hướng dưới đáy 4 tab) và desktop responsive (thanh điều hướng ngang căn giữa, bố cục 2 cột thoáng, không sao chép sidebar Admin).

## 2. Color Palette & Roles

- **Navy điều hành (`#18364C`):** điều hướng đang chọn, hành động chính và liên kết quan trọng.
- **Nền giấy nhạt (`#F6F7F8`):** nền ứng dụng, không ngả xanh hoặc dùng gradient toàn trang.
- **Bề mặt trắng (`#FFFFFF`):** nội dung, sidebar, bảng và form.
- **Chữ than (`#26343D`):** tiêu đề, số liệu và nội dung chính.
- **Xám thông tin (`#6E7B84` / `--muted-foreground`):** metadata, mô tả, dữ liệu thứ cấp *(lưu ý không dùng `text-muted` vì `--muted` là màu nền nhạt)*.
- **Đường chia mảnh (`#E4E8EA`):** phân tách hàng, vùng và section.
- **Trạng thái có ngữ cảnh:** xanh lá trầm cho hoàn tất/đang ở, cam trầm cho cần chú ý/sắp hết hạn, đỏ trầm cho quá hạn/lỗi.

## 3. Typography Rules

- Dùng **Be Vietnam Pro** (`@fontsource/be-vietnam-pro`) xuyên suốt cả Admin Portal và Resident Portal.
- Dùng sentence case; không dùng all-caps làm nhãn trang trí.
- Hierarchy đến từ cỡ chữ, weight và khoảng cách, không đến từ nhiều màu hay badge.
- Số tiền, chỉ số và ngày quan trọng dùng `tabular-nums`, căn chỉnh thẳng cột.

## 4. Component Stylings

- **Buttons:** góc bo nhẹ, navy chỉ dành cho một hành động chính trong mỗi màn hình. Các hành động phụ là `outline` hoặc `ghost`.
- **Status & Badge:** dùng `StatusIndicator` (chấm tròn nhỏ + chữ) hoặc `<Badge />` từ `@/components/ui/badge` (chuẩn shadcn Base UI Badge với các variant `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`); giữ màu tiết chế theo semantic, không tự viết pill/chip rời rạc.
- **Chat Bubble:** dùng `<BubbleGroup />`, `<Bubble />`, `<BubbleContent />` tại `@/components/ui/bubble` cho `RoomChatWidget` dùng chung cả Admin và Resident.
- **Cards/containers:** dùng cho nhóm thông tin liên quan, cân đối padding (`gap-2 py-4` cho thẻ KPI, `px-5` cho nội dung thẻ bảng/biểu đồ).
- **Tables/lists:** ưu tiên nền trắng phẳng và đường chia ngang mảnh; nội dung chi tiết mở trong `Sheet` bên phải khi bấm vào dòng.
- **Inputs/forms:** dùng `FieldGroup`, `Field`, `FieldLabel`, `Input`, `Textarea`, `Select`, `DatePicker`, `Switch`, `ToggleGroup`.
- **Feedback:** dùng `toast.add(...)` từ `@/components/ui/toast`, `<Alert />` kèm nút Thử lại cho trạng thái lỗi, `<Skeleton />` cho tải bố cục và `<Spinner />` cho thao tác inline.

## 5. Layout Principles

- **Admin desktop (`dashboard-01`):** `SidebarProvider` + `AdminSidebar` (`variant="inset"`, `collapsible="icon"`, `NavUser` dropdown ở footer) + `SidebarInset` bo góc; header gọn chỉ gồm `SidebarTrigger`, tiêu đề trang căn giữa (không hiển thị `screenCode`) và chuông thông báo realtime `<AdminNotificationsBell />`; gắn nổi `<RoomChatWidget />`.
- **Resident mobile (`< lg`):** khung `max-w-md` với thanh tiêu đề Navy (chuông thông báo, icon chat có badge chưa đọc, icon lịch sử thanh toán, avatar) và bottom nav **4 tab** (`Trang chủ`, `Bảng tin`, `Sửa chữa`, `Tài khoản`).
- **Resident desktop (`>= lg`):** mở rộng `max-w-5xl` căn giữa, đưa 4 mục điều hướng lên thanh ngang trên header, bố cục 2 cột cho Trang chủ & Tài khoản, `Sheet` sự cố trượt từ bên phải (`side="right"` trên desktop, `side="bottom"` trên mobile). Bọc bởi `ResidentLayout` dùng `<Outlet />` để chuyển tab không re-mount thanh điều hướng.
- Motion chỉ phản hồi hành động của người dùng và tôn trọng `prefers-reduced-motion`.

### Quy tắc triển khai UI (bắt buộc đọc trước khi code)

- **Kiểm kê component trước khi làm:** Đọc trước danh sách component tại `apps/web/src/components/ui/` (33+ primitives) và `apps/web/src/features/admin/components/` (`StatusIndicator`, `TablePagination`, `InlineActionFeedback`, `EvidenceUploadField`, `EvidencePreviewDialog`, `AdminNotificationsBell`, `ApiPayWebhooksPanel`, `MonthWindowNav`, `MonthlyDualBarChart`, `BillingReconciliationChart`, `UtilityConsumptionChart`). Không dùng store dữ liệu mẫu (đã xóa `admin-sample-store.tsx` và `sample-data-notice.tsx`).
- **Tối giản chữ & mật độ hiển thị:** Tránh đoạn mô tả dài lặp lại dưới tiêu đề bảng hay ô input.
- **Xem thêm quy trình đầy đủ tại:** [AGENTS.md](../AGENTS.md).

## 6. Danh mục màn hình & trạng thái triển khai — 2026-12-10

Áp dụng cho một tòa nhà/dãy trọ nội bộ theo [REQUIREMENTS.md](REQUIREMENTS.md). Mã màn hình giữ ổn định để truy vết.

### Quyền truy cập màn hình

Chỉ có `admin` (`landlord`), `manager`, `resident` theo [ROLES.md](ROLES.md). `AdminLayout` kiểm tra quyền route và hiển thị cảnh báo `ShieldAlert` khi truy cập trái phép, đồng thời backend chặn `403` mọi API vượt quyền.

### Dùng chung

- [x] **F01 · Đăng nhập/phiên (`/dang-nhap`, `/truy-cap`, `/dang-xuat`):** bố cục 2 cột shadcn `login-02` kèm ảnh tòa nhà (`login-building.jpg`), nút ẩn/hiện mật khẩu, link Đăng ký (`/dang-ky`), tự làm mới phiên 15 phút đồng bộ đa tab (`keepAliveTimer` 12 phút + `fetchWithSessionRefresh`) trên cả Admin và Resident. *(Không có chức năng quên mật khẩu.)*
- [x] **F02 · Đăng ký/xác minh liên hệ (`/dang-ky`, `/xac-thuc`):** đăng ký chủ cơ sở & xác minh OTP 6 số (tự khóa `403` ở production khi đã có cơ sở, trừ khi bật `ALLOW_PUBLIC_REGISTRATION=true`).
- [x] **F03 · Tài khoản cá nhân (`/admin/account`, `/resident/account`, `/tai-khoan`):** trang hồ sơ tích hợp trực tiếp trong từng cổng (đổi avatar resize 512px lên R2, cập nhật họ tên, đổi mật khẩu ≥ 12 ký tự, đăng xuất). `/tai-khoan?portal=admin` tự chuyển hướng sang `/admin/account`.
- [x] **F04 · Nhân sự & phân quyền nội bộ (`/admin/accounts`, redirect `/admin/staff`):** nhãn menu **Nhân sự** (`StaffPage`); admin tạo/mời/đổi trạng thái/thu hồi; manager chỉ xem nhân sự và chỉ tạo `resident`.

### Quản lý phòng, cư dân và hợp đồng

- [x] **A01 · Cấu hình cơ sở và tầng (`/admin/settings` — tab 1):** thông tin cơ sở, địa chỉ, lịch chốt/hạn đóng, timezone và quản lý tầng kèm `roomCount` tự sinh/giảm phòng `unconfigured` (bảng *Danh sách phòng*).
- [x] **A02 & A03 · Phòng & chi tiết phòng (`/admin/rooms`):** hiển thị theo tầng với 6 trạng thái (`unconfigured` — chưa nhập thông tin, `vacant`, `reserved`, `occupied`, `expiring`, `maintenance`; ẩn `inactive`), đặt cọc kèm dịch vụ & upload chứng từ, cấu hình chi tiết phòng (khóa sửa mã phòng/tầng).
- [x] **A04 & A05 · Danh sách & chi tiết cư dân (`/admin/residents`):** tìm/lọc, tạo/sửa hồ sơ, mã hóa CCCD, tạo/đổi mật khẩu tài khoản cư dân, lưu trữ khi không còn hợp đồng.
- [x] **A06 · Cọc và giữ chỗ (`/admin/reservations`):** quản lý phiếu giữ chỗ (`ReservationsManager`), xem thông tin phòng/dịch vụ/ảnh chứng từ cọc (`EvidencePreviewDialog`), chuyển thành hợp đồng (bắt buộc đã có tài khoản cư dân active trùng SĐT), hủy có hoàn cọc hoặc hủy không hoàn cọc.
- [x] **A07, A08 & A10 · Hợp đồng & Quyết toán (`/admin/contracts`):** danh sách hợp đồng, gom thao tác chính (*Tạo hợp đồng*, *Làm mới*, *Nhắc hết hạn 30/15 ngày*) vào menu `⋯`, quản lý thành viên ở cùng & người trả tiền chính, kích hoạt/gia hạn (Admin), xem trước/in hợp đồng (`RoomRentalContractPreview`), quyết toán trả phòng 2 chế độ (`paid_invoice` nhanh kèm `previewKey` & `manual` kèm chỉ số `move_out`).
- [x] **A11 · Báo cáo quản trị (`/admin/reports`, chỉ admin):** tỷ lệ lấp đầy, hóa đơn, thực thu, công nợ, dòng tiền thu chi (loại trừ tiền cọc), tiêu thụ điện/nước thủ công, bảng tổng hợp theo phòng, lọc thời gian/tầng/phòng, xuất CSV (chống Formula Injection) & in PDF.
- [ ] **A12 · Xuất cư trú & audit (`/admin/compliance`, chỉ admin):** hiện là trang giữ chỗ (`AdminModulePlaceholderPage`), chưa triển khai API xuất `.xlsx` tạm trú và giao diện tra cứu `AuditEvent`.

### Điện nước, hóa đơn và vận hành

- [x] **B02 · Chỉ số điện nước (`/admin/meter-readings`):** nhập điện/nước đầu kỳ/chốt kỳ/trả phòng kèm ảnh đồng hồ (R2/local), kiểm tra chỉ số lùi, ước tính tiền, khóa khi lập hóa đơn.
- [x] **B05 · Dịch vụ và đơn giá (`/admin/settings?tab=pricing`):** gộp trong `/admin/settings`, cấu hình biểu giá cố định/bậc thang (≥ 2 bậc) theo thời hiệu và dịch vụ (`per_room`, `per_person`, `per_vehicle`, `fixed`), khóa đơn vị tính sau khi đã phát hành hóa đơn.
- [x] **B06, B07 & B08 · Hóa đơn & thu phí (`/admin/invoices`):** preflight, phát hành lô, danh sách & chi tiết hóa đơn, ảnh đồng hồ, xuất PDF, thu tiền thủ công kèm chứng từ, hủy hóa đơn, đóng kỳ; 1 khung biểu đồ chuyển 3 chế độ **`Cột` / `Đường` / `Tròn`** + dòng **Tổng cộng** cuối bảng (chỉ Admin) + tab **Lịch sử Webhook ngân hàng ApiPay** (`ApiPayWebhooksPanel`).
- [x] **B09 · Công nợ (`/admin/debts`) & Sổ quỹ (`/admin/cash-ledger`, chỉ admin):** tách thành 2 màn hình rõ ràng; theo dõi công nợ quá hạn, gửi nhắc nợ (in-app + email), xử lý tiền thừa (Admin); sổ quỹ append-only + bút toán bù trừ.
- [x] **B13 · Sự cố sửa chữa (`/admin/tickets`):** Kanban/danh sách, phân công nhân sự active/thợ ngoài, đính kèm ảnh/video, nhật ký xử lý, chi phí sổ quỹ/phụ thu, không có nhắc lịch bảo trì.
- [x] **B14 · Thông báo & bảng tin (`/admin/notices`) + Chuông realtime (`AdminNotificationsBell`):** soạn/hẹn lịch/phát hành/sửa phiên bản/thu hồi bảng tin, tỷ lệ đọc; bổ sung chuông thông báo realtime SSE trên thanh header Admin khi có thanh toán ngân hàng ApiPay hoặc cư dân gửi sự cố.
- [x] **Chat 2 chiều theo phòng (`RoomChatWidget`):** nút mở chat nổi trên Admin (danh sách phòng, hội thoại theo phòng, chế độ toàn màn hình) dùng shadcn `Bubble`, SSE realtime, gửi ảnh/video, dán ảnh clipboard và lightbox xem ảnh.

### Cổng cư dân (`/resident`) — Mobile 4 tab + Desktop responsive

- [x] **R01 · Tài khoản (`/resident/account`):** xem thông tin cư trú, cập nhật avatar/họ tên, đổi mật khẩu, đăng xuất. *(Chưa có luồng đổi Email/SĐT qua OTP.)*
- [x] **R02 & R03 · Trang chủ & Hợp đồng (`/resident`):** thông tin căn hộ & người ở, hợp đồng thuê + in/lưu PDF (`RoomRentalContractPreview` `readOnly`), thẻ Công nợ hiện tại (`ResidentDebtCard`), thẻ Hóa đơn cần thanh toán (`ResidentInvoiceCard` — chỉ hiển thị khi có hóa đơn), biểu đồ điện/nước 6 kỳ (`ResidentUsageCard`).
- [x] **R04 & R05 · Hóa đơn, Lịch sử thanh toán & VietQR ApiPay:** chi tiết dòng tính tiền, ảnh chụp công tơ điện/nước (`EvidencePreviewDialog`), tải PDF, hộp thoại **Thanh toán** hỗ trợ **Chuyển khoản VietQR (ApiPay)** (hiển thị mã QR, STK, nội dung CK có nút copy, link dự phòng, tự polling 4s cập nhật gạch nợ) song song với báo **Tiền mặt**; hộp thoại lịch sử thanh toán theo tháng kèm tải PDF.
- [x] **R07 · Yêu cầu sửa chữa (`/resident/tickets`):** gửi báo hỏng kèm tối đa 5 ảnh + 1 video ≤ 15 MB, lọc trạng thái, xem nhật ký xử lý, nghiệm thu hoàn tất (1–5 sao) hoặc yêu cầu làm lại.
- [x] **R08 · Bảng tin (`/resident/notices`):** dạng mobile feed gọn gàng, tìm kiếm, lọc `Tất cả / Chưa đọc / Quan trọng`, đọc tất cả, lưới ảnh phóng to & tệp PDF đính kèm.
- [x] **Chat phòng cư dân (`RoomChatWidget`):** mở từ nút trên thanh tiêu đề kèm badge chưa đọc, dùng shadcn `Bubble`, chỉ hiển thị lịch sử từ ngày bắt đầu hợp đồng (`startsOn`).

### Để sau / bỏ

- **R09:** tùy chọn nhận tin chi tiết — chưa thuộc phạm vi.
- **A09:** quản lý & bàn giao tài sản — để sau.
- **B01/B03/B04/R06:** công tơ IoT, chốt tự động và năng lượng realtime — để sau.
- **B11/B12:** kiểm soát ra vào sinh trắc học và nhật ký an ninh — để sau.
- **Lịch/nhắc bảo trì của B13:** đã bỏ khỏi yêu cầu.

## 7. Trạng thái, bảo mật và chất lượng giao diện

- [x] Có loading (`Skeleton`/`Spinner`), empty, validation/error kèm nút Thử lại; không còn dữ liệu mẫu/demo trên các trang vận hành.
- [x] Xử lý `401` (tự động refresh token đa tab), `403`, `404`; cô lập dữ liệu cư dân theo hợp đồng/phòng.
- [x] Xử lý conflict `409`/`412` (`ETag`/`If-Match`) trên thanh toán, biểu giá, thông báo, sự cố.
- [x] Realtime SSE cho thông báo quản trị và chat phòng có polling fallback 30s; các luồng lập hóa đơn/PDF/thu tiền vẫn chạy độc lập không phụ thuộc WebSocket.
- [x] Tệp tải lên R2/local có kiểm tra MIME/magic-bytes/size/SHA-256 và Presigned URL có hạn sau kiểm tra quyền.
- [x] Backend quyết định quyền; ẩn menu/nút đồng bộ với guard API.
- [x] Kiểm tra manager bị chặn báo cáo doanh thu/tháng, sổ quỹ, webhook ngân hàng và sửa/kích hoạt/quyết toán hợp đồng.
- [ ] Kiểm thử WCAG 2.2 AA và E2E trình duyệt tự động đầy đủ cả 3 role.

## 8. Hợp đồng dữ liệu hiện hành

Frontend làm việc với API `/api/v1` của `apps/api/src/portal` + `apps/api/src/modules/*`, truyền `X-Tenant-Id` (đã chọn từ session membership), gửi `If-Match` cho thao tác cập nhật và gọi `uploadFileApi` (deferred upload) khi người dùng xác nhận lưu. Xem thêm [HANDOFF.md](HANDOFF.md) và [cross-layer contract](../.spec/design/08-cross-layer-contract.md).
