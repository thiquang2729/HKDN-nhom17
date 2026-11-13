# HKDN — Express / React / MySQL

Project chạy trực tiếp với **MySQL localhost:3306**, database **hkdn_db**.

- Backend: TypeScript, Node.js, Express 5, Prisma 6 (provider mysql).
- Frontend: TypeScript, React 19, Vite, Tailwind CSS 4; giữ bộ UI Radix/shadcn của project.
- Giao diện đăng ký, đăng nhập, hồ sơ, cổng cư dân, tổng quan, phòng, cư dân và nhân sự được chuyển từ D:/DEV/source-hkdn sang Vite.

## Chạy local

Yêu cầu Node.js 22.12+ hoặc 24+ và MySQL đang chạy. Database hkdn_db phải tồn tại.

```powershell
cd D:\CODE\HKDN-House
npm ci
npm run setup:local
# Điền DATABASE_URL trong .env nếu chạy trên máy khác.
npm run db:generate
npm run db:migrate
npm run dev
```

Web: http://localhost:5173 — API: http://localhost:3001/health/ready.
Không chạy npm run dev lần nữa nếu hai cổng này đang có phiên chạy của project.

## Sử dụng

1. Mở /dang-ky để đăng ký chủ nhà và tên/địa chỉ tòa nhà.
2. Xác minh email tại /xac-thuc, sau đó đăng nhập tại /dang-nhap.
3. Trong Cư dân: thêm/sửa hồ sơ, tạo hoặc đổi mật khẩu cư dân, lưu trữ khi không còn hợp đồng.
4. Trong Phòng: thêm phòng, tìm/lọc, chọn phòng, thêm người thuê mới hoặc gán cư dân có sẵn, kết thúc hợp đồng.
5. Trong Nhân sự: chủ nhà tạo tài khoản hoặc mời tài khoản có sẵn, sửa chức vụ, đình chỉ/kích hoạt và thu hồi quyền.
6. Cư dân đăng nhập bằng tài khoản chủ nhà đã tạo; /tai-khoan hỗ trợ ảnh đại diện, tự lưu tên và đổi mật khẩu.

## Email local và email thật

`MAIL_TRANSPORT=local` hiển thị mã OTP chỉ trong trình duyệt đã đăng ký, có nhãn **chế độ phát triển**, không gửi email thật. Chọn `MAIL_TRANSPORT=smtp` để gửi mã xác minh qua email.

Muốn gửi email xác minh thật: đặt `MAIL_TRANSPORT=smtp` cùng `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` và `MAIL_FROM` trong `.env`, rồi khởi động lại API. Gmail dùng máy chủ `smtp.gmail.com`, cổng `465`, `SMTP_SECURE=true` và mật khẩu ứng dụng Gmail (không dùng mật khẩu đăng nhập Gmail). Docker Compose chuyển các biến SMTP từ `.env` vào dịch vụ API. Production bắt buộc SMTP và `WEB_ORIGIN` HTTPS, không cho phép mã local. Giữ `APP_SECRET` ổn định vì được dùng bảo vệ dữ liệu CCCD. Không commit `.env`.

## Phạm vi dữ liệu

Tài khoản, phiên đăng nhập, tổ chức/tòa nhà, nhân sự, phòng, cư dân, hợp đồng và nhật ký thao tác được lưu trong MySQL.

Giống source tham chiếu: dashboard hiện có các ô báo cáo trống; trang chủ cư dân có số liệu minh họa và nhãn rõ ràng. Đây không phải báo cáo/hóa đơn thực từ MySQL. Các trang tài chính/chỉ số trước đó của HKDN-nhom17 được giữ ở /admin/meter-readings, /admin/invoices, /admin/debts, /admin/cash-ledger, /admin/reports, /admin/settings và vẫn dùng dữ liệu mẫu.

Mỗi tổ chức đăng ký tương ứng một nhà/tòa nhà. Chủ nhà quản lý cư dân và nhân sự; chủ nhà/quản lý thao tác phòng. Quyền được kiểm tra lại trên server theo membership đang hoạt động; thay đổi đình chỉ/thu hồi và đổi mật khẩu quản trị vô hiệu hóa phiên liên quan.

## Schema và kiểm tra

- Schema hiện hành: database/schema.prisma.
- Migration SQL hiện hành: database/migrations/202611120001_mysql_portal/migration.sql.
- API hiện hành: apps/api/src/portal (HTTP /api/v1).
- Frontend đã chuyển: apps/web/src/ported.
- database/internal, .spec và tài liệu cũ mô tả thiết kế PostgreSQL/v2 ban đầu; **không dùng chúng để tạo database MySQL**. Manifest/provenance cũ là dấu vết gói ban đầu, không phải checksum bản chuyển đổi.

```powershell
npm run check
npm run lint
npm test
npm run build
npm run test:mysql
```

test:mysql tạo database thử tên ngẫu nhiên hkdn_check_..., chạy kiểm tra rồi xóa riêng database thử; không kiểm tra phá hủy trên hkdn_db. Tài khoản MySQL chạy kiểm thử cần quyền tạo/xóa database thử. Có thể đặt MYSQL_CLI nếu mysql.exe nằm nơi khác.

Docker không cần cho cấu hình local này. Nếu dùng compose tùy chọn, đặt DATABASE_URL_DOCKER dùng host.docker.internal và thông tin SMTP phù hợp; migration vẫn chạy trên máy trước khi bật container.
