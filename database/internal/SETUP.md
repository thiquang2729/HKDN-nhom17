# Khởi tạo database cho dự án mới

## 1. Chuẩn bị

### Local bằng Docker (đã tích hợp)

```sh
node tools/init-env.mjs
npm run db:up
npm run db:generate
npm run test:database:postgres
```

`db:up` dùng PostgreSQL 16, khởi tạo SQL baseline và cả hai bộ grants khi volume trống. Kết nối local: host `localhost`, port `5432`, database `hkdn`; owner `hkdn_owner`, business `hkdn_internal_runtime`, Identity `hkdn_internal_identity`. Mật khẩu ngẫu nhiên nằm trong `.env`, không commit. Không kết nối app bằng owner.

Regression PostgreSQL tự tạo database `hkdn_test_<uuid>` riêng và xóa chính database test đó khi chạy xong; không reset database `hkdn`. Kết quả lưu tại `verification/database-postgres.json`. Chỉ chạy local bằng owner, không trỏ vào production. Nếu thay host/port cho test, đặt `DB_HOST`/`DB_PORT` trong môi trường. Nếu đổi port Compose, phải sửa đồng bộ port mapping và connection URL.

Nếu volume đã tồn tại, `db:up` không áp lại baseline, không reset dữ liệu và không tự cập nhật mật khẩu. Không xóa volume để chạy lại migration. Không dùng credentials test/dữ liệu fixture làm tài khoản thật.

PostgreSQL 16+, database **trống**, owner/migration login riêng. Thiết lập secret qua môi trường của bạn, không dùng tài khoản/mật khẩu mẫu từ tài liệu. Extensions cần có btree_gist; SQL từ chối schema public đã chứa bảng.

## 2. Tạo cấu trúc

Chạy bằng owner (psql đã cấu hình kết nối qua biến môi trường/service của bạn):

```sh
psql -v ON_ERROR_STOP=1 -f database/internal/migrations/0001_internal.sql
```

Script nằm trong transaction; không dùng prisma db push thay cho nó. Với các thay đổi schema về sau, tạo migration tiếp theo và cập nhật Prisma/metadata cùng kiểm tra.

## 3. Tạo danh tính DB kỹ thuật

DBA provision hkdn_internal_runtime và hkdn_internal_identity, đều NOSUPERUSER/NOBYPASSRLS/NOCREATEROLE/NOCREATEDB/NOREPLICATION, không sở hữu object và không kế thừa nhau/owner. Cấu hình LOGIN/password riêng bằng secret của môi trường; không dùng các lệnh test tạo NOLOGIN role để kết nối production.

Sau đó chạy bằng owner:

```sh
psql -v ON_ERROR_STOP=1 -f database/internal/runtime-grants.sql
psql -v ON_ERROR_STOP=1 -f database/internal/identity-grants.sql
```

App business và Identity dùng hai pool khác credentials; không cho request chọn role hoặc pool bằng body/header.

## 4. Provision admin và property đầu tiên

Viết một command bootstrap dành riêng vận hành: nhập liên hệ và tên, lấy password qua secret/interactive input, hash bằng thuật toán an toàn, tạo users.role=admin và trạng thái/xác minh hợp lệ sau xác thực người sở hữu. Ghi audit. Chỉ chạy khi chưa có admin hoặc bằng quy trình cấp quyền được kiểm soát; không ghi đè mật khẩu tài khoản hiện hữu.

Admin khởi tạo property_settings(id=1), cấu hình cơ sở/giá, rồi tạo manager/resident. Manager chỉ tạo resident; không cấp quyền ngang/cao hơn.

## 5. Client và kiểm thử

- npm run generate:types để tạo client contract.
- npm run validate:prisma chỉ kiểm schema, không kết nối/chạy migration.
- npm run test:database để chạy regression in-memory; HKDN_INTERNAL_TEST_URL chỉ dùng cho database thử nghiệm trống nếu chạy PostgreSQL thật.
- Triển khai HTTP/UI theo docs/IMPLEMENTATION_PLAN.md và nghiệm thu theo docs/ACCEPTANCE_CHECKLIST.md.
