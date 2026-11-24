# AGENTS.md — Quy tắc làm việc trong dự án HKDN

## 1. Bắt buộc đọc trước khi xây dựng hoặc chỉnh sửa giao diện (UI)

Trước khi viết bất kỳ màn hình hay component UI mới nào, **phải thực hiện đủ 4 bước sau**:

1. **Đọc tài liệu thiết kế & phân quyền**
   - `docs/DESIGN.md` (nguyên tắc thẩm mỹ, bảng màu, typography, component, phạm vi màn hình).
   - `docs/ROLES.md` (chỉ có 3 role: `admin`, `manager`, `resident`; kiểm tra quyền màn hình và hành động).
   - File FR tương ứng trong `.spec/functional-requirements/` và schema trong `.spec/api/openapi.yaml` (nếu có).

2. **Kiểm kê các component đang có trong dự án (không tự viết lại thứ đã có)**
   - Primitives dùng chung tại `apps/web/src/components/ui/`:
     `badge`, `button`, `card`, `table`, `dialog`, `alert-dialog`, `sheet`, `tabs`, `dropdown-menu`, `input`, `textarea`, `select`, `native-select`, `date-picker`, `calendar`, `field`, `label`, `radio-group`, `switch`, `progress`, `scroll-area`, `separator`, `skeleton`, `spinner`, `toast`, `toggle`, `toggle-group`, `tooltip`, `popover`, `pagination`, `chart`, `sidebar`, `alert`.
   - **Badge chuẩn:** Mọi badge/nhãn phân loại, mức độ ưu tiên, phiên bản hoặc nhãn trạng thái dạng badge **bắt buộc dùng `<Badge />`** tại `apps/web/src/components/ui/badge.tsx` (theo chuẩn `https://ui.shadcn.com/docs/components/base/badge` với các variant `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`, hỗ trợ icon `data-icon="inline-start" | "inline-end"` và prop `render`). Không tự viết `<span className="rounded-full ...">` rời rạc.
   - **Skeleton & Spinner chuẩn:**
     - Trạng thái đang tải bố cục (bảng, thẻ chỉ số, danh sách, chi tiết): **bắt buộc dùng `<Skeleton />`** tại `apps/web/src/components/ui/skeleton.tsx` (theo chuẩn `https://ui.shadcn.com/docs/components/base/skeleton`).
     - Trạng thái đang xử lý inline (trong nút bấm, badge, ô tìm kiếm, hành động gửi form): **bắt buộc dùng `<Spinner />`** tại `apps/web/src/components/ui/spinner.tsx` (theo chuẩn `https://ui.shadcn.com/docs/components/base/spinner`, hỗ trợ `data-icon="inline-start" | "inline-end"`).
   - **Switch, Tabs, Textarea, Toast, Toggle & ToggleGroup chuẩn (shadcn Base UI):**
     - Công tắc bật/tắt dùng `<Switch />` tại `apps/web/src/components/ui/switch.tsx` (`size="default" | "sm"`).
     - Chuyển tab dùng `<Tabs />`, `<TabsList variant="default" | "line" />`, `<TabsTrigger />`, `<TabsContent />` tại `apps/web/src/components/ui/tabs.tsx` (`orientation="horizontal" | "vertical"`).
     - Ô nhập nhiều dòng dùng `<Textarea />` tại `apps/web/src/components/ui/textarea.tsx`.
     - Thông báo nổi tạm thời dùng `toast.add(...)` / `toast.promise(...)` từ `apps/web/src/components/ui/toast.tsx` (`<Toaster />` đã gắn sẵn ở `apps/web/src/app/app.tsx`).
     - Nút bật/tắt đơn và nhóm lựa chọn (segmented/filter/toolbar) dùng `<Toggle />` (`apps/web/src/components/ui/toggle.tsx`) và `<ToggleGroup />` / `<ToggleGroupItem />` (`apps/web/src/components/ui/toggle-group.tsx`).
     - Vùng cuộn tùy biến dùng `<ScrollArea />` / `<ScrollBar />` tại `apps/web/src/components/ui/scroll-area.tsx`.
     - Chọn một tùy chọn dạng radio dùng `<RadioGroup />` / `<RadioGroupItem />` tại `apps/web/src/components/ui/radio-group.tsx`.
     - Thanh tiến độ dùng `<Progress />` (hỗ trợ `<ProgressLabel />`, `<ProgressValue />`, `<ProgressTrack />`, `<ProgressIndicator />`) tại `apps/web/src/components/ui/progress.tsx`.
   - Component nghiệp vụ Admin tại `apps/web/src/features/admin/components/`:
     - Trạng thái dạng chấm + chữ: `StatusIndicator` (`status-indicator.tsx`).
     - Bảng & phân trang: `TablePagination` + `usePagination` (`table-pagination.tsx`).
     - Phản hồi thao tác: `InlineActionFeedback` (`inline-action-feedback.tsx`).
     - Thông báo dữ liệu mẫu: `SampleDataNotice` (`sample-data-notice.tsx`).
     - Upload & xem trước ảnh/PDF: `EvidenceUploadField` (`evidence-upload-field.tsx`), `EvidencePreviewDialog` (`evidence-preview-dialog.tsx`).
     - Biểu đồ & mốc tháng: `MonthWindowNav`, `ActiveDonutChart`, `MonthlyDualBarChart`, `BillingReconciliationChart`, `UtilityConsumptionChart`.
   - Đọc trực tiếp file component trước khi dùng để khớp đúng props (ví dụ `Button` dùng `isDisabled`, `EvidencePreviewDialog` nhận `{ item, onOpenChange }`, `Dialog` từ `@/components/ui/dialog` không cần `DialogContent`).

3. **Xem trước 1–2 trang mẫu đang chạy để giữ đồng nhất phong cách**
   - Tham khảo các trang chuẩn trong `apps/web/src/features/admin/pages/`:
     - Danh sách + thanh chỉ số + lọc/tìm kiếm + sheet chi tiết: `debts-page.tsx`, `notices-page.tsx`.
     - Danh sách + biểu đồ tài chính: `invoices-page.tsx`, `cash-ledger-page.tsx`, `reports-page.tsx`.
   - Mọi trang mới phải nối vào `apps/web/src/ported/routes.tsx` và khớp metadata trong `apps/web/src/features/admin/navigation/admin-navigation.ts`.

4. **Kiểm tra dữ liệu & store dùng chung**
   - Nếu trang đang chạy với dữ liệu mẫu, đặt kiểu/data tại `apps/web/src/features/admin/data/sample-portal-data.ts` và state/action tại `apps/web/src/features/admin/data/admin-sample-store.tsx` thay vì hardcode rời rạc trong từng trang.

## 2. Quy tắc mật độ chữ & trải nghiệm hiện đại, dễ quét

- **Ít chữ, đúng trọng tâm:** Không viết câu mô tả dài lặp lại dưới tiêu đề trang, dưới tiêu đề bảng hay dưới từng ô input. Chỉ thêm gợi ý (`FieldDescription`) khi thực sự có quy tắc nghiệp vụ không thể tự hiểu.
- **Mỗi màn hình một hành động chính:** Chỉ 1 nút Navy (`Button` mặc định) ở góc trên bên phải header; các hành động phụ dùng `outline` hoặc `ghost`.
- **Bảng gọn, dễ quét:**
  - Không đổ cả đoạn văn dài vào ô bảng; để nội dung chi tiết trong `Sheet` bên phải khi bấm vào dòng.
  - Mỗi ô bảng tối đa 1–2 dòng ngắn; số liệu, tiền, ngày dùng `tabular-nums`.
  - Trạng thái & nhãn: dùng `StatusIndicator` (chấm tròn + chữ) hoặc `<Badge />` từ `@/components/ui/badge` (theo chuẩn shadcn Base UI Badge: `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`), giữ màu tiết chế, không tự tạo pill/chip tùy ý.
  - Thao tác trên dòng gọn (bấm vào dòng mở chi tiết + nút `⋯` mở `DropdownMenu`), tránh lặp nhiều nút chữ trên từng hàng.
- **Thanh chỉ số tóm tắt:** Dùng lưới 1 hàng chia đường kẻ mảnh (`divide-border rounded-xl border bg-card`), mỗi ô gồm nhãn ngắn + số nổi bật + phụ chú 2–3 từ.
- **Form & Dialog/Sheet:** Nhãn ngắn gọn, ưu tiên nút chọn phân đoạn (segmented control) cho 2–4 lựa chọn, không đặt hộp cảnh báo dài khi tiêu đề/nút đã nói rõ ý nghĩa.

## 3. Kiểm chứng bắt buộc sau khi sửa UI

Sau mỗi lần tạo hoặc sửa giao diện trong `apps/web`, luôn chạy kiểm tra:
- `npm run typecheck -w @hkdn/web`
- `npx eslint <các file vừa tạo/sửa>`
- `npm run build -w @hkdn/web`
