# Kiểm tra bộ tài liệu xuất

## Phạm vi

Gói được chuẩn hóa cho triển khai mới, một API contract, một SQL/Prisma baseline. Không yêu cầu repo/app trước đó. Manifest liệt kê SHA-256 của từng tệp; nguồn đối chiếu trong provenance.json chỉ dùng kiểm tra nguồn gốc, không là đường dẫn cần truy cập để triển khai.

SQL/metadata/grants giữ đúng bản đã qua 33/33 tình huống trên PostgreSQL 16 và 31/31 PGlite, gồm tiền đồng thời, quyền ba role, cột/FK/nullability, room states, invoice evidence/draft, ticket acceptance và bất biến lịch sử. Kết quả đối chiếu được kèm trong verification/; đây là kiểm tra schema, không phải HTTP/UI của ứng dụng mới.

## Kiểm tra riêng bản xuất

- Liên kết nội bộ/Markdown, không phụ thuộc đường dẫn ổ D hoặc thư mục dự án trước.
- 31 FR và 5 NFR đúng scope; 45 bảng/model; role enum đúng admin/manager/resident; API đúng route/scope đã đối chiếu.
- SQL/metadata/grants được so checksum với nguồn đã kiểm tra.
- Generate types từ OpenAPI duy nhất, TypeScript strict, Prisma validate và Spectral.
- Chạy lại portable regression SQL trong gói bằng dependencies phiên bản khai báo.
- Kiểm tra ZIP đọc được, đủ file theo manifest, không có node_modules, secret hoặc dữ liệu cư dân thật.

Chi tiết lần kiểm tra bản xuất được ghi trong verification/package-checks.json. Phần HTTP/UI/Identity/tính giá/PDF/scanning/delivery/export và deployment của app vẫn theo checklist nghiệm thu, chưa được coi là đã code.
