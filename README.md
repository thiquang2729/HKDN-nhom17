# HKDN — Quản lý nội bộ

## Chạy ứng dụng

Node.js 22.12+ hoặc 24+, npm và Docker Compose. Stack thực tế: React/TypeScript/Vite, Tailwind v4, shadcn/ui, Express 5, PostgreSQL 16. [Cây thư mục và quy ước DTO/module](docs/PROJECT_STRUCTURE.md).

```sh
npm install
node tools/init-env.mjs
docker compose up -d db
npm run dev
```

Web: http://localhost:5173. API: http://localhost:3000/health/live; readiness database: `/health/ready`. Script môi trường sinh secret ngẫu nhiên cho local và không ghi đè `.env` có sẵn. Không có tài khoản hoặc mật khẩu admin mặc định.

**Swagger UI:** http://localhost:3000/api/docs/ khi chạy dev, hoặc http://localhost:8180/api/docs/ qua Docker. Bản JSON: `/api/openapi.json`. Swagger đọc toàn bộ `.spec/api/openapi.yaml`, không dùng spec riêng. Các endpoint nghiệp vụ mới là đặc tả, chưa implement nên **Try it out có thể trả 404**; chỉ health và tài liệu API đã hoạt động. Không nhập token production vào môi trường local; Swagger không lưu token qua lần tải lại trang.

Chạy toàn bộ qua Docker: `npm run docker:up`, mở http://localhost:8180 (đổi bằng `WEB_PORT` trong `.env`). Dừng bằng `npm run docker:down` (giữ dữ liệu). SQL/grants chỉ tự chạy khi volume database trống; không dùng `prisma db push`. Port database chỉ bind localhost cho phát triển, API container không public port.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run check
```

Repository: https://github.com/thiquang2729/HKDN-nhom17, nhánh làm việc `thi`. Đây là khung nền tảng, chưa phải ứng dụng nghiệp vụ hoàn chỉnh.

## Bộ tài liệu gốc

**Bản xuất:** 2026-11-11. **Mô hình:** quản lý nội bộ một tòa nhà hoặc một dãy trọ. **Role:** admin, manager, resident.

## Bắt đầu

Đọc [yêu cầu](docs/REQUIREMENTS.md) → [phân quyền](docs/ROLES.md) → [quy tắc liên tầng](.spec/design/08-cross-layer-contract.md) → [kế hoạch triển khai](docs/IMPLEMENTATION_PLAN.md). Toàn bộ thứ tự đọc tại [DOCUMENT_MAP.md](docs/DOCUMENT_MAP.md). [TAI_LIEU_TONG_HOP.md](TAI_LIEU_TONG_HOP.md) gộp nội dung Markdown để đọc hoặc đưa làm ngữ cảnh cho coding agent.

**Chia việc cho hai người:** [docs/TWO_DEVELOPER_PLAN.md](docs/TWO_DEVELOPER_PLAN.md).

## Nội dung

- 31 FR: 20 Active, 10 Deferred, 1 Removed; 5 NFR: 4 Active, 1 Deferred.
- Product/scope/role/UI, kiến trúc/module/deployment, hợp đồng liên tầng và ERD.
- 45 bảng, SQL/Prisma/model metadata, runtime/Identity grants và regression SQL.
- Một OpenAPI duy nhất ở .spec/api/openapi.yaml, HTTP /api/v2; types tại contracts/openapi.ts.
- Kế hoạch code mới, checklist nghiệm thu và prompt giao việc.
- Báo cáo kiểm tra, script kiểm links, schema, types và manifest SHA-256.

## Các quy tắc cốt lõi

Admin toàn quyền theo toàn vẹn dữ liệu. Manager quản lý phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ/ticket/bảng tin, chỉ thêm/xem hợp đồng và tạo resident; không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, tạo admin/manager hoặc xem doanh thu/báo cáo tháng. Resident chỉ hồ sơ/hợp đồng/hóa đơn/ticket của mình và thông báo đúng người nhận.

Điện/nước nhập tay kèm ảnh; hóa đơn PDF và thu tiền thủ công có chứng từ. Tài sản/bàn giao, IoT, QR/webhook và kiểm soát ra vào để sau. Nhắc lịch bảo trì đã bỏ.

[IMPLEMENTATION_NOTES.md](docs/IMPLEMENTATION_NOTES.md) phân định những gì SQL đã kiểm soát và những command/service cần bạn viết, gồm public signup có điều kiện, worker/outbox và PDF.

## Kiểm tra gói

Các script kiểm tra đặc tả gốc được giữ nguyên bên cạnh bộ app:

```sh
npm install
npm run check
```

check gồm docs links, OpenAPI, Prisma, TypeScript types và regression SQL. Mặc định SQL test là PGlite in-memory; PostgreSQL thật cần database test trống theo [SETUP.md](database/internal/SETUP.md). Không có secret hay tài khoản thật trong gói.

Đây là tài liệu và nguồn schema/contract phục vụ triển khai mới, không phải ứng dụng hoàn chỉnh. HTTP/UI/worker/PDF/provider phải được bạn code và nghiệm thu theo [acceptance](docs/ACCEPTANCE_CHECKLIST.md).
