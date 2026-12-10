# AGENTS.md — Quy tắc làm việc trong dự án HKDN

## 1. Bắt buộc đọc trước khi xây dựng hoặc chỉnh sửa giao diện (UI)

Trước khi viết bất kỳ màn hình hay component UI mới nào, **phải thực hiện đủ 4 bước sau**:

1. **Đọc tài liệu thiết kế & phân quyền**
   - `docs/DESIGN.md` (nguyên tắc thẩm mỹ, bảng màu, typography, component, phạm vi màn hình).
   - `docs/ROLES.md` (chỉ có 3 role sản phẩm: `admin` [ánh xạ `landlord` trong DB], `manager`, `resident`; kiểm tra quyền màn hình và hành động).
   - File FR tương ứng trong `.spec/functional-requirements/` và schema/API thực tế tại `apps/api/src/` & `.spec/api/openapi.yaml` (nếu có).

2. **Kiểm kê các component đang có trong dự án (không tự viết lại thứ đã có)**
   - Primitives dùng chung tại `apps/web/src/components/ui/`:
     `alert`, `alert-dialog`, `badge`, `bubble`, `button`, `calendar`, `card`, `chart`, `date-picker`, `dialog`, `dropdown-menu`, `field`, `input`, `label`, `native-select`, `pagination`, `popover`, `progress`, `radio-group`, `scroll-area`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `spinner`, `switch`, `table`, `tabs`, `textarea`, `toast`, `toggle`, `toggle-group`, `tooltip`.
   - **Badge chuẩn:** Mọi badge/nhãn phân loại, mức độ ưu tiên, phiên bản hoặc nhãn trạng thái dạng badge **bắt buộc dùng `<Badge />`** tại `apps/web/src/components/ui/badge.tsx` (theo chuẩn `https://ui.shadcn.com/docs/components/base/badge` với các variant `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`, hỗ trợ icon `data-icon="inline-start" | "inline-end"` và prop `render`). Không tự viết `<span className="rounded-full ...">` rời rạc.
   - **Skeleton & Spinner chuẩn:**
     - Trạng thái đang tải bố cục (bảng, thẻ chỉ số, danh sách, chi tiết): **bắt buộc dùng `<Skeleton />`** tại `apps/web/src/components/ui/skeleton.tsx` (hoặc các skeleton dùng chung tại `apps/web/src/ported/components/page-skeleton.tsx`).
     - Trạng thái đang xử lý inline (trong nút bấm, badge, ô tìm kiếm, hành động gửi form): **bắt buộc dùng `<Spinner />`** tại `apps/web/src/components/ui/spinner.tsx` (hỗ trợ `data-icon="inline-start" | "inline-end"`).
   - **Switch, Tabs, Textarea, Toast, Toggle, ToggleGroup & Bubble chuẩn (shadcn):**
     - Công tắc bật/tắt dùng `<Switch />` tại `apps/web/src/components/ui/switch.tsx` (`size="default" | "sm"`).
     - Chuyển tab dùng `<Tabs />`, `<TabsList variant="default" | "line" />`, `<TabsTrigger />`, `<TabsContent />` tại `apps/web/src/components/ui/tabs.tsx` (`orientation="horizontal" | "vertical"`).
     - Ô nhập nhiều dòng dùng `<Textarea />` tại `apps/web/src/components/ui/textarea.tsx`.
     - Thông báo nổi tạm thời dùng `toast.add(...)` / `toast.promise(...)` từ `apps/web/src/components/ui/toast.tsx` (`<Toaster />` đã gắn sẵn ở `apps/web/src/app/app.tsx`; `useToast` legacy cũng ủy quyền sang `toast.add`).
     - Nút bật/tắt đơn và nhóm lựa chọn (segmented/filter/toolbar) dùng `<Toggle />` (`apps/web/src/components/ui/toggle.tsx`) và `<ToggleGroup />` / `<ToggleGroupItem />` (`apps/web/src/components/ui/toggle-group.tsx`).
     - Vùng cuộn tùy biến dùng `<ScrollArea />` / `<ScrollBar />` tại `apps/web/src/components/ui/scroll-area.tsx`.
     - Chọn một tùy chọn dạng radio dùng `<RadioGroup />` / `<RadioGroupItem />` tại `apps/web/src/components/ui/radio-group.tsx`.
     - Thanh tiến độ dùng `<Progress />` (`<ProgressLabel />`, `<ProgressValue />`, `<ProgressTrack />`, `<ProgressIndicator />`) tại `apps/web/src/components/ui/progress.tsx`.
     - Bong bóng tin nhắn chat dùng `<BubbleGroup />`, `<Bubble />`, `<BubbleContent />`, `<BubbleReactions />` tại `apps/web/src/components/ui/bubble.tsx`.
   - Component nghiệp vụ dùng chung:
     - Trạng thái dạng chấm + chữ: `StatusIndicator` (`apps/web/src/features/admin/components/status-indicator.tsx`).
     - Bảng & phân trang: `TablePagination` + `usePagination` (`apps/web/src/features/admin/components/table-pagination.tsx`).
     - Phản hồi thao tác: `InlineActionFeedback` (`apps/web/src/features/admin/components/inline-action-feedback.tsx`).
     - Upload & xem trước ảnh/PDF/video (deferred upload lên Cloudflare R2 / local storage): `EvidenceUploadField` (`evidence-upload-field.tsx`), `EvidencePreviewDialog` (`evidence-preview-dialog.tsx`), kết hợp `apps/web/src/lib/files-api.ts`.
     - Thông báo realtime & webhook: `AdminNotificationsBell` (`admin-notifications-bell.tsx`), `ApiPayWebhooksPanel` (`apipay-webhooks-panel.tsx`).
     - Biểu đồ & mốc tháng: `MonthWindowNav`, `ActiveDonutChart`, `MonthlyDualBarChart` (`variant="bar" | "line"`), `BillingReconciliationChart`, `UtilityConsumptionChart`.
     - Tiện ích dùng chung khác: `RoomChatWidget` (`apps/web/src/ported/RoomChatWidget.tsx`), `LoginForm` (`apps/web/src/components/login-form.tsx`), `RoomRentalContractPreview` (`apps/web/src/ported/admin/components/room-rental-contract.tsx`).
   - Đọc trực tiếp file component trước khi dùng để khớp đúng props (ví dụ `Button` dùng `isDisabled`, `EvidencePreviewDialog` nhận `{ item, onOpenChange }`, `Dialog` từ `@/components/ui/dialog` không cần `DialogContent`).

3. **Xem trước 1–2 trang mẫu đang chạy để giữ đồng nhất phong cách**
   - Tham khảo các trang chuẩn trong `apps/web/src/features/admin/pages/`:
     - Danh sách + thanh chỉ số + lọc/tìm kiếm + sheet chi tiết: `debts-page.tsx`, `notices-page.tsx`, `staff-page.tsx`.
     - Danh sách + biểu đồ tài chính: `invoices-page.tsx`, `cash-ledger-page.tsx`, `reports-page.tsx`.
     - Cổng cư dân responsive: `apps/web/src/ported/resident/app/{page,notices/page,tickets/page,account/page}.tsx`.
   - Mọi trang mới phải nối vào `apps/web/src/ported/routes.tsx` và khớp metadata trong `apps/web/src/features/admin/navigation/admin-navigation.ts`.

4. **Kiểm tra tầng gọi API & kiểu dữ liệu dùng chung (100% live API)**
   - Toàn bộ ứng dụng chạy qua dữ liệu API thật (`/api/v1/...`), **không còn store dữ liệu mẫu** (`admin-sample-store.tsx` và `sample-data-notice.tsx` đã bị xóa; `apps/web/src/features/admin/data/sample-portal-data.ts` chỉ giữ TypeScript types và hằng `TICKET_CATEGORIES`).
   - Mọi lời gọi API phải đi qua `fetchWithSessionRefresh` trong `apps/web/src/features/admin/lib/tenant-context.ts` (hoặc client module tương ứng trong `apps/web/src/features/admin/lib/*-api.ts`, `apps/web/src/ported/resident/lib/resident-api.ts`) để tự gia hạn phiên 15 phút đồng bộ đa tab, truyền `X-Tenant-Id` và hỗ trợ `If-Match` khi cập nhật.

## 2. Quy tắc mật độ chữ & trải nghiệm hiện đại, dễ quét

- **Ít chữ, đúng trọng tâm:** Không viết câu mô tả dài lặp lại dưới tiêu đề trang, dưới tiêu đề bảng hay dưới từng ô input. Chỉ thêm gợi ý (`FieldDescription`) khi thực sự có quy tắc nghiệp vụ không thể tự hiểu.
- **Mỗi màn hình một hành động chính:** Chỉ 1 nút Navy (`Button` mặc định) ở góc trên bên phải header; các hành động phụ dùng `outline` hoặc `ghost`.
- **Bảng gọn, dễ quét:**
  - Không đổ cả đoạn văn dài vào ô bảng; để nội dung chi tiết trong `Sheet` bên phải khi bấm vào dòng.
  - Mỗi ô bảng tối đa 1–2 dòng ngắn; số liệu, tiền, ngày dùng `tabular-nums`.
  - Trạng thái & nhãn: dùng `StatusIndicator` (chấm tròn + chữ) hoặc `<Badge />` từ `@/components/ui/badge`, giữ màu tiết chế, không tự tạo pill/chip tùy ý.
  - Thao tác trên dòng gọn (bấm vào dòng mở chi tiết + nút `⋯` mở `DropdownMenu`), tránh lặp nhiều nút chữ trên từng hàng.
- **Thanh chỉ số tóm tắt:** Dùng lưới 1 hàng chia đường kẻ mảnh (`divide-border rounded-xl border bg-card`), mỗi ô gồm nhãn ngắn + số nổi bật + phụ chú 2–3 từ.
- **Form & Dialog/Sheet:** Nhãn ngắn gọn, ưu tiên nút chọn phân đoạn (segmented control) cho 2–4 lựa chọn, không đặt hộp cảnh báo dài khi tiêu đề/nút đã nói rõ ý nghĩa.

## 3. Kiểm chứng bắt buộc sau khi sửa UI

Sau mỗi lần tạo hoặc sửa giao diện trong `apps/web`, luôn chạy kiểm tra:
- `npm run typecheck -w @hkdn/web`
- `npx eslint <các file vừa tạo/sửa>`
- `npm run build -w @hkdn/web`
