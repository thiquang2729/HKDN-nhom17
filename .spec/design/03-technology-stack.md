# Technology Stack — internal v2

| Lớp | Lựa chọn |
|---|---|
| Monorepo | pnpm/Turborepo, TypeScript |
| UI | Next.js; Admin Portal cho admin/manager, Resident Portal mobile-first |
| API/worker | NestJS; REST v2 và worker theo public module commands |
| Database | PostgreSQL 16+, schema một cơ sở, role enum/RLS, SQL-first + Prisma model |
| Queue | Redis/BullMQ cho invoice/PDF, thông báo, export và nhắc hợp đồng/công nợ |
| File | S3-compatible storage; database metadata/checksum/purpose, URL theo quyền |
| Auth | Session/JWT + refresh rotation, xác minh liên hệ, role/status đọc mới từ DB |
| Deploy | Docker Compose, reverse proxy HTTPS, database/Redis private |
| Verify | SQL behavioral tests với role non-bypass, Prisma validate, OpenAPI/reference checks; PostgreSQL thực và kiểm thử ứng dụng khi tích hợp |

MQTT, SDK thiết bị, payment provider/VietQR không phải dependency runtime bắt buộc của bản nội bộ. Chỉ thêm dependency phục vụ chức năng Active. package.json trong gói là công cụ kiểm tra đặc tả, chưa phải dependency manifest hoàn chỉnh của ứng dụng.
