# Database internal v2

## Nguồn

SQL trong migrations/0001_internal.sql là physical schema: 45 bảng, RLS, trigger, index, bất biến tiền/lịch sử và command giao dịch. schema.prisma ánh xạ cùng bảng/cột/FK; model.json dùng cho kiểm tra đối chiếu. Đọc [SETUP.md](SETUP.md) để khởi tạo.

## Kết nối và quyền

- Owner/migrator tạo schema/object; không dùng làm kết nối app.
- hkdn_internal_runtime: business connection non-owner, NOSUPERUSER/NOBYPASSRLS; đặt app.actor_id/app.request_id trong transaction sau xác minh session.
- hkdn_internal_identity: private Identity connection cho password/session/challenge/contact; không role/status UPDATE hoặc business DML. Đây là danh tính DB kỹ thuật, không phải role sản phẩm thứ tư.
- Admin đầu tiên được provision riêng bằng hash và secret của môi trường; không seed password/OTP mặc định.

Chỉ dùng app.record_manual_payment, app.record_ticket_cost, app.record_cash_entry và app.record_contract_deposit cho các giao dịch tương ứng; không cấp INSERT trực tiếp payment/allocation/ledger cho business runtime.

## Kiểm tra

Từ gốc gói: npm install → npm run validate:prisma → npm run test:database. Mặc định regression chạy PGlite in-memory. Muốn chạy PostgreSQL thật, trỏ HKDN_INTERNAL_TEST_URL đến database/cluster thử nghiệm trống, dùng một lần. Script từ chối database có bảng, không drop/clear dữ liệu. Kết quả JSON có thể ghi qua HKDN_INTERNAL_TEST_RESULTS.

SQL không tạo cả ứng dụng. Identity HTTP/code/password checks, tính giá/rounding/quyết toán, file scanning/PDF, worker/outbox/delivery/export và ETag vẫn phải được triển khai/kiểm thử theo [cross-layer contract](../../.spec/design/08-cross-layer-contract.md).
