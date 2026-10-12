# Handoff — Energy & Metering Frontend UI (Task 8)

## 1. Tổng quan công việc

- **Task**: Task 8 — Xây Energy & Metering (Phần FRONTEND UI).
- **Phụ trách**: Developer B.
- **Branch**: `dev-thi`.
- **Mục tiêu**: Hoàn thiện toàn diện giao diện Quản trị (Admin) và Cổng Cư Dân (Resident Portal Mobile) cho module Điện Nước / Năng Lượng theo đúng chuẩn Design System HKDN và thiết kế chi tiết từ Stitch (`code.html`, `DESIGN.md`, `screen.png`).
- **Dữ liệu**: Tích hợp Mock Data Store & Reactive Realtime Simulator tuân thủ nghiêm ngặt OpenAPI schemas từ `@hkdn/contracts` vì backend chưa hoàn thiện phần endpoints này.
- **Tuân thủ Git**: Không commit, không push lên git.

---

## 2. Chi tiết Giao diện Cổng Cư Dân (Resident Portal Mobile)

Được thiết kế bám sát 100% mẫu thiết kế Stitch tại `C:\Users\QuangThi\Documents\HKDN\Design\Energy admin\mb ennergy\`:

### 1. App Shell & Header (`apps/resident/app/(portal)/layout.tsx`)
- **Top Header**: Thanh tiêu đề chuẩn mobile có hiển thị động:
  - Tiêu đề màn hình: **Năng Lượng Tiêu Thụ**.
  - Phụ đề ngữ cảnh: `P.402 - Landmark 1` kèm chấm xanh trực tiếp (`w-1.5 h-1.5 rounded-full bg-status-success`).
  - Nút thông báo chuông (Bell) và Avatar tài khoản cư dân tròn navy với biểu tượng User.
- **Bottom Navigation**: Thanh điều hướng 4 tab chuẩn mobile app:
  1. *Trang chủ* (`/` - Home icon).
  2. *Hóa đơn* (`/invoices` - Receipt icon).
  3. *Năng lượng* (`/energy` - Zap icon, trạng thái active màu navy `#18364C` nổi bật).
  4. *Hợp đồng* (`/contracts` - FileText icon).

### 2. Live Status Context Header (`apps/resident/app/(portal)/energy/page.tsx`)
- Chấm xanh nhấp nháy (`animate-pulse`) hiển thị trạng thái kết nối trực tiếp `Trực tiếp (WebSocket Live)`.
- Đồng hồ cập nhật thời gian thực `Cập nhật hh:mm:ss`.
- Tích hợp nút mô phỏng chuyển đổi Online / Offline để kiểm tra tức thì trạng thái fallback cảnh báo mất kết nối.

### 3. Thẻ Công suất Tức thời (`LiveDemandCard.tsx`)
- Biểu tượng tia chớp `Zap` + nhãn `CÔNG SUẤT HIỆN TẠI` viết hoa tinh tế.
- Con số công suất cực lớn: `850 W` (`text-[40px] font-bold text-navy tracking-tight`).
- Nhãn ngữ cảnh thông minh: `Mức sử dụng ổn định (1 điều hòa + tủ lạnh đang chạy)` hoặc cảnh báo đỏ khi quá tải (>3.500 W).
- Đường kẻ phân cách viền mỏng `#E4E8EA`.
- 2 cột chỉ số:
  - **Tiêu thụ hôm nay**: `6,4 kWh`.
  - **Tạm tính hôm nay**: `~22.400 ₫`.

### 4. Thẻ Dự báo Tiền điện & Bậc giá (`TariffProjectionCard.tsx`)
- Tiêu đề: `Dự báo tiền điện kỳ 10/2026` · Chu kỳ `01-31/10`.
- Số tiền dự phóng to rõ: `497.000 ₫` `(Đã tích lũy 142 kWh)`.
- Thanh tiến trình bậc thang lũy tiến:
  - Nhãn hiển thị `Bậc 3 / 6`.
  - Thanh phân đoạn (Segmented bar) thể hiện tỷ lệ tiêu thụ qua Bậc 1 (25%), Bậc 2 (25%), Bậc 3 (21%) và phần còn lại.
  - Bảng chú giải 3 bậc:
    - Bậc 1 (0-50): `1.800 đ`
    - Bậc 2 (51-100): `2.100 đ`
    - Bậc 3 (101-200): `2.600 đ • Đang áp dụng` (in đậm navy).
- Hộp thông tin cảnh báo: `Còn 58 kWh nữa sẽ chạm mức Bậc 4 (3.100 đ/kWh)`.

### 5. Thẻ Lịch sử Tiêu thụ & Biểu đồ SVG (`ConsumptionChart.tsx`)
- Bộ chuyển đổi chế độ xem: `[Theo ngày]` và `[Theo tháng]`.
- Dòng thông tin thống kê: `7 ngày qua (kWh)` kèm đường nét đứt `TB: 6,0 kWh/ngày`.
- **Biểu đồ cột SVG vector sắc nét (viewBox 0 0 320 135)**:
  - 3 đường lưới ngang tại Y=20, 55, 90 cùng nhãn trục Y: 8, 5, 2.
  - Đường nét đứt trung bình tại Y=48.
  - 7 cột tương ứng các ngày: T2 (5.2), T3 (6.1), T4 (7.8), T5 (6.4), T6 (5.9), T7 (8.2 - Cột cao nhất màu navy đậm `#002135`), H.nay (6.4).
  - Tích hợp chế độ xem theo tháng với 4 tháng gần nhất (T7, T8, T9, T10).
- Chân thẻ tổng kết: `Tổng cộng 7 ngày: 46,0 kWh` · `Giảm 4% so với tuần trước` (chữ xanh status-success).

### 6. Thẻ Chẩn đoán Kỹ thuật (`DiagnosticsCard.tsx`)
- Biểu tượng lá chắn xác thực `ShieldCheck` trong khối viền xám nhạt.
- Tiêu đề `Công tơ điện tử MTR-E-402` + chấm tròn xanh trạng thái.
- Nội dung: `Tín hiệu truyền dữ liệu bình thường. Không ghi nhận cảnh báo lệch áp hoặc quá tải trong 30 ngày qua.`
- Chân thẻ: `Tần suất chốt số: 23:59 hàng ngày` · Nút mở popup chẩn đoán `Kiểm tra thiết bị >`.
- Popup chẩn đoán chi tiết: Độ trễ MQTT (42ms), Điện áp đo được (221.4V), Tần số lưới (50.02Hz), Kiểm định EVN 2026.

---

## 3. Danh sách Files liên quan

### Resident Portal:
- `apps/resident/app/(portal)/layout.tsx`: Header ngữ cảnh và Bottom Navigation 4 tab.
- `apps/resident/app/(portal)/energy/page.tsx`: Màn hình trang Năng lượng Cư dân.
- `apps/resident/lib/resident-energy-data.ts`: Mock Store & Realtime Simulating logic.
- `apps/resident/components/energy/LiveDemandCard.tsx`: Thẻ công suất hiện tại.
- `apps/resident/components/energy/TariffProjectionCard.tsx`: Thẻ dự báo tiền điện và bậc thang giá.
- `apps/resident/components/energy/ConsumptionChart.tsx`: Biểu đồ cột SVG lịch sử tiêu thụ.
- `apps/resident/components/energy/DiagnosticsCard.tsx`: Thẻ chẩn đoán thiết bị & popup thông số.

### Admin Portal:
- `apps/admin/app/(admin)/layout.tsx`
- `apps/admin/app/(admin)/energy/**` (page, [meterId], alerts, readings, snapshots)
- `apps/admin/components/energy/**`
- `apps/admin/lib/energy-data.ts`

---

## 4. Kiểm thử & Độ tin cậy (Verification)

- `pnpm lint` -> **PASS** (Không có lỗi lint).
- `pnpm build` -> **PASS** (Tất cả 8 packages trong monorepo biên dịch thành công).
- `pnpm test` -> **PASS** (Toàn bộ test suites pass 100%).
