# HKDN — Đăng ký, đăng nhập và OTP Gmail

Dự án độc lập chạy được bằng **Next.js + NestJS + PostgreSQL**, giao diện tiếng Việt dựa trên ba mẫu F01, F02a, F02b và DESIGN.md của HKDN. Đây là OTP gửi qua Gmail SMTP, không phải Google OAuth/“Đăng nhập bằng Google”.

## Bắt đầu nhanh — toàn bộ bằng Docker

Yêu cầu Node.js 22.12+ (khuyến nghị 24 LTS), npm và Docker Compose v2; Docker Desktop/daemon phải đang chạy.

Mở terminal tại thư mục `hkdn-auth`:

```powershell
npm ci
npm run setup
```

Mở `.env`, điền **hai giá trị của chính bạn**:

```dotenv
SMTP_USER=dia-chi-gmail-cua-ban@gmail.com
SMTP_PASS=mat_khau_ung_dung_google_16_ky_tu
```

Không dùng mật khẩu đăng nhập Google và không gửi mật khẩu này vào chat. Các khóa JWT/OTP/mã hóa và mật khẩu PostgreSQL đã được `setup` sinh ngẫu nhiên. Script không ghi đè `.env` đã có.

```powershell
npm run smtp:check
docker compose up --build -d
docker compose ps
```

Mở **http://localhost:3000/dang-ky**. Đăng ký bằng email nhận thật → mở Gmail/Spam lấy 6 số → xác minh → đăng nhập. Sau đăng nhập có trang tài khoản xác nhận phiên thật và nút đăng xuất. Tài khoản mới chưa được cấp tenant/role: đúng quy tắc HKDN.

Các địa chỉ:

| Mục | Địa chỉ |
|---|---|
| Đăng ký | http://localhost:3000/dang-ky |
| Đăng nhập | http://localhost:3000/dang-nhap |
| Xác thực | http://localhost:3000/xac-thuc |
| API kiểm tra sẵn sàng | http://localhost:4000/api/v1/health/ready |
| PostgreSQL của bộ Compose | localhost:5434 |
| Adminer — quản lý cơ sở dữ liệu | http://localhost:8080 |

### Mở cơ sở dữ liệu bằng Adminer

Lệnh `docker compose up --build -d` khởi động cả **PostgreSQL + Adminer + API + Web**. Không cần chạy `docker run` riêng cho Adminer. `docker compose build` chỉ tạo image; hãy dùng lệnh `up --build -d` để vừa build vừa chạy.

Mở http://localhost:8080 và đăng nhập:

| Trường | Giá trị |
|---|---|
| Hệ thống / System | PostgreSQL |
| Máy chủ / Server | `db` (cổng mặc định 5432) |
| Tên người dùng / Username | `POSTGRES_USER` trong `.env`, mặc định `hkdn` |
| Mật khẩu / Password | `POSTGRES_PASSWORD` trong `.env`, do `npm run setup` tạo |
| Cơ sở dữ liệu / Database | `POSTGRES_DB` trong `.env`, mặc định `hkdn_auth` |

Sau khi API khởi động thành công, chọn schema **hkdn_auth** để xem các bảng. Adminer chạy trong cùng mạng Compose nên dùng server `db`, không dùng `localhost:5434`.

Nếu container Adminer cũ bạn chạy thủ công đang chiếm cổng 8080, chạy **một lần** `docker stop adminer`, rồi chạy lại `docker compose up --build -d`. Những lần sau Compose tự quản lý Adminer. Nếu cổng 8080 do ứng dụng khác sử dụng, đổi ánh xạ Adminer thành `127.0.0.1:8081:8080` và mở http://localhost:8081.

Cấu hình dùng [Docker Official Image của Adminer](https://hub.docker.com/_/adminer), đặt `ADMINER_DEFAULT_SERVER=db` và chờ PostgreSQL sẵn sàng trước khi khởi động Adminer.

Compose tạo database và volume riêng, không xóa/chỉnh PostgreSQL hiện có. Port 5434 tránh trùng PostgreSQL thường dùng 5432. Khởi động API tự chạy migration tạo schema riêng `hkdn_auth`, có khóa chống chạy đồng thời. Không sửa file migration nghiệp vụ trong ZIP gốc.

Nếu 3000/4000/5434 đã được dùng, dừng ứng dụng đang chiếm cổng hoặc đổi cổng Compose và các URL tương ứng. Đổi `NEXT_PUBLIC_API_URL` cần build lại web. Luôn truy cập bằng **localhost** đúng cấu hình, không trộn với **127.0.0.1** vì cookie/origin khác nhau.

## Lấy mật khẩu ứng dụng Gmail

1. Đăng nhập tài khoản Google dùng để gửi thư.
2. Bật **Xác minh 2 bước** tại https://myaccount.google.com/security.
3. Mở https://myaccount.google.com/apppasswords, tạo mật khẩu ứng dụng tên “HKDN”.
4. Điền Gmail vào `SMTP_USER`, mật khẩu ứng dụng vào `SMTP_PASS` trong `.env`. Khoảng trắng trong mật khẩu ứng dụng được tự loại bỏ khi dùng.
5. Chạy `npm run smtp:check`. Lệnh chỉ kiểm tra kết nối/xác thực SMTP, không gửi thư.
6. Sau khi sửa `.env`, tạo lại API: `docker compose up -d --force-recreate api`.

Nếu mục Mật khẩu ứng dụng không xuất hiện, kiểm tra 2-Step Verification và chính sách Google Workspace/Advanced Protection. Đây là điều kiện của tài khoản Google, code không thể tự cấp thông tin xác thực thay bạn. Gmail có giới hạn gửi thư; bản này phù hợp phát triển và quy mô nhỏ, khi triển khai lớn hãy dùng dịch vụ transactional email.

Tài liệu chính thức: [Nodemailer — Gmail](https://nodemailer.com/guides/using-gmail), [Google — App passwords](https://support.google.com/accounts/answer/185833).

## Dùng PostgreSQL Docker bạn đã có, chạy code local

Không cần khởi động database mới nếu bạn muốn dùng database hiện hữu.

1. Tạo một database trống, ví dụ `hkdn_auth`, trong PostgreSQL đang có. Dùng tài khoản có quyền tạo schema/bảng trong database này.
2. Trong `.env`, đổi `DATABASE_URL` thành URL đúng cổng/user/password/database của bạn. Nếu mật khẩu chứa `@`, `#`, `:`… phải URL-encode phần mật khẩu.
3. Giữ `WEB_ORIGIN=http://localhost:3000`, `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`, `COOKIE_SECURE=false` cho localhost HTTP.
4. Chạy:

```powershell
npm ci
npm run setup
npm run smtp:check
npm run dev
```

`npm run dev` chạy cả NestJS (4000) và Next.js (3000). Có thể chỉ dùng database của Compose với `docker compose up -d db` rồi `npm run dev`. Nếu chỉ sửa địa chỉ API trong `.env`, chạy lại `npm run setup` để đồng bộ `apps/web/.env.local`, rồi khởi động lại Next.js.

Build/chạy local theo chế độ production:

```powershell
npm run build
# Terminal 1
npm run start -w @hkdn/api
# Terminal 2
npm run start -w @hkdn/web
```

## Những gì đã triển khai

- Form đăng ký, đăng nhập, OTP 6 ô hỗ trợ dán toàn bộ mã, bàn phím, hiện/ẩn mật khẩu, validation, tải, lỗi, gửi lại đếm ngược và responsive mobile.
- Email-only theo yêu cầu; không giả vờ hỗ trợ OTP SMS.
- Mật khẩu tối thiểu 12 ký tự, băm bằng scrypt với salt riêng.
- Tài khoản chính thức chỉ được tạo sau khi xác minh. Phiếu đăng ký gắn với cookie HttpOnly của trình duyệt đã đăng ký, giảm rủi ro chiếm tài khoản qua đăng ký trước.
- OTP ngẫu nhiên an toàn, HMAC trong database, hết hạn 10 phút, dùng một lần, tối đa 5 lần nhập sai; gửi lại vô hiệu hóa mã cũ và có giới hạn theo email/IP.
- Hàng đợi email PostgreSQL có khóa nhận job, retry tối đa 3 lần, phục hồi job đang gửi khi tiến trình gián đoạn. Nội dung OTP trong hàng đợi được mã hóa AES-256-GCM, xóa sau khi gửi/hết hạn/thất bại cuối cùng. SMTP chấp nhận không đồng nghĩa thư chắc chắn vào Inbox; UI nói rõ kiểm tra Spam.
- Đăng ký lại email đã có vẫn có phản hồi và thử thách email như nhau; xác minh lại **không ghi đè mật khẩu hoặc tên tài khoản đã xác minh**. Không có chức năng đặt lại mật khẩu trong phạm vi ba màn này.
- JWT 15 phút, refresh token ngẫu nhiên 30 ngày chỉ lưu hash, xoay vòng, phát hiện replay và thu hồi cả họ phiên. Đăng xuất thu hồi cả access lẫn refresh qua kiểm tra phiên ở server.
- Token trong cookie HttpOnly/SameSite=Lax; không lưu token/mật khẩu/OTP trong localStorage. Trình duyệt chỉ lưu email đang đăng ký và thời điểm gửi lại trong sessionStorage.
- CORS chỉ origin đã cấu hình; mọi request ghi dữ liệu cần `Origin` đúng để chặn CSRF. Các lệnh HTTP thủ công cũng cần header này. API không tin `X-Forwarded-For` mặc định.
- Nhật ký sự kiện tối thiểu không chứa mã OTP/mật khẩu/nội dung email. Job vệ sinh xóa phiếu đăng ký sau 24 giờ, limiter cũ và phiên đã hết hạn. Audit được giữ lại; khi triển khai thật cần chính sách lưu trữ riêng.

## Cấu trúc

```text
apps/api/src/       NestJS, auth, SQL migration, Gmail worker
apps/web/app/       Next.js App Router và 3 màn hình + trang tài khoản
apps/web/components/  Form, icon SVG và layout dùng chung
scripts/           Sinh .env và kiểm tra SMTP
tests/             Kiểm thử tích hợp PostgreSQL/SMTP
docker-compose.yml PostgreSQL + Adminer + API + Web
```

## API

Tiền tố `/api/v1`.

| Method | Endpoint | Mục đích |
|---|---|---|
| POST | /auth/registrations | `{displayName,email,password}`, nhận 202 và cookie đăng ký |
| POST | /auth/contact-verification-challenges | `{contact,channel:"email"}` để gửi lại |
| GET | /auth/verification-delivery | Trạng thái gửi của cookie đăng ký hiện tại |
| POST | /auth/contact-verifications | `{contact,code}`, thành công 204 |
| POST | /auth/sessions | `{login,password}`, tạo cookie phiên |
| POST | /auth/tokens | Xoay refresh cookie |
| DELETE | /auth/sessions | Đăng xuất, xóa và thu hồi cookie |
| GET | /me | Tài khoản đã xác thực |
| GET | /me/tenant-memberships | Danh sách rỗng: chưa triển khai tổ chức |

Các endpoint bám tên trong OpenAPI gốc, nhưng đây là bản auth độc lập: đăng ký trả **202** cho hàng đợi email và chống tiết lộ tài khoản; session trả user và cookie HttpOnly thay vì đưa token vào JavaScript. Chỉ hỗ trợ email. Schema `hkdn_auth` không tự ghép vào schema tenant/RLS của toàn hệ thống. Khi tích hợp HKDN chính thức cần adapter/migration và đối chiếu API contract.

## Kiểm thử

```powershell
npm test
npm run typecheck
npm run build
```

`npm test` chạy NestJS thật, HTTP thật, SQL qua **PGlite (PostgreSQL WASM)** và SMTP server cục bộ. Không dùng Gmail của bạn và không gửi email ra Internet. Test bao gồm OTP gửi qua SMTP, hết hạn, dùng lại, giới hạn thử, resend, race xác minh, đăng ký trùng, refresh replay, logout và origin guard. Đó không phải bằng chứng rằng Gmail riêng hoặc Docker trên máy bạn đã được cấu hình thành công. Chạy `smtp:check` và luồng đăng ký thật sau khi điền bí mật riêng.

## Vận hành và xử lý lỗi

```powershell
docker compose logs -f api
docker compose logs -f web
docker compose stop
docker compose start
```

- Không nhận thư: kiểm tra `smtp:check`, Spam, SMTP_USER/PASS, thời gian chờ; UI báo nếu cả ba lần gửi thất bại.
- Mã đúng nhưng bị từ chối: dùng mã mới nhất, trong cùng trình duyệt/hostname đã đăng ký, trước 10 phút. Đã nhập sai 5 lần phải gửi lại sau thời gian chờ.
- Bị 429: đợi `Retry-After`; limiter lưu trong PostgreSQL nên khởi động lại server không xóa hạn mức.
- Không kết nối database: kiểm tra container chạy, port, database tồn tại và URL. Với API trong Compose hostname database là `db`, với API chạy local là `localhost`.
- Không đưa `.env` lên Git, không xóa volume khi chỉ muốn khởi động lại. Khi đổi mật khẩu PostgreSQL trên volume đã có, phải đổi mật khẩu trong database tương ứng; biến môi trường không sửa mật khẩu của database đã khởi tạo.
- Đưa lên Internet: dùng HTTPS; đặt `COOKIE_SECURE=true`, WEB_ORIGIN/API URL đúng tên miền và build lại web. Ưu tiên web/API cùng site. Thay đổi trust proxy chỉ sau khi cấu hình reverse proxy đáng tin cậy; hiện tại IP limiter sau proxy có thể áp dụng chung cho người dùng của proxy.

## Phạm vi bàn giao

Bộ mã cho 3 màn xác thực và trang kiểm chứng phiên. Không có dashboard nghiệp vụ, tenant management, reset password hoặc Google OAuth. Không tự giả lập đăng nhập thành công trong bản chạy chính. Gmail thật cần thông tin SMTP của chủ tài khoản; không thể đóng gói sẵn bí mật cá nhân này.
