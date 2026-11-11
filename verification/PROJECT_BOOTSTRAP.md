# Kiểm tra khởi tạo dự án — 2026-11-11

## Kết quả đã chạy

- `npm run lint`: pass.
- `npm run typecheck`: pass.
- `npm test`: 5 API/DTO tests pass.
- `npm run check`: docs links, OpenAPI, Prisma, contract types và 31/31 SQL regression PGlite pass.
- `npm run generate:types`: generated từ OpenAPI hiện hành.
- `npm run build`: Express TS và React/Vite production pass.
- `docker compose build --quiet`: cả API/web image pass.
- `docker compose up -d --wait`: PostgreSQL/API/web chạy thành công.
- HTTP qua Nginx `http://localhost:8180`: `/` 200, `/health/live` 200, `/health/ready` 200, `/api/v2/unknown` 404 với application/problem+json.
- PostgreSQL 16 thật: 45 public base tables; runtime/Identity đều không superuser, không bypass RLS. Bootstrap SQL và grants đã thực thi trên volume mới.
- `.env`, node_modules và build output được Git ignore.
- `npm audit --omit=dev`: 0 vulnerabilities.

## Cảnh báo và giới hạn

- Audit toàn bộ còn 10 cảnh báo dev tooling: 7 moderate trong chuỗi typescript-eslint/minimatch, 3 high trong Prisma/config/deepmerge-ts. Prisma 6.19.3 được giữ từ bộ đặc tả vì nâng major cần cập nhật config/schema tooling. Không dùng `npm audit fix --force` hoặc ép override major chưa kiểm chứng. Không đưa bộ tool này lên public server.
- Đã nâng Vitest lên 5.1 để loại cảnh báo critical của chuỗi Vitest/tinypool; thống nhất Vite 8 để tránh hai phiên bản Vite gây xung đột plugin type khi cài sạch trên Linux.
- Lockfile chứa optional platform binaries để dùng được trên Windows/Linux. Docker build đã xác nhận cài sạch bằng npm ci trên Alpine.
- Port 8080 bị hệ điều hành từ chối bind tại máy kiểm tra; Compose mặc định dùng 8180, cấu hình bằng WEB_PORT.
- Chưa chạy đủ 31 regression scenarios trên PostgreSQL thật; kết quả 31/31 bên trên là PGlite. PostgreSQL thật mới xác nhận bootstrap/grants/readiness.
- Chưa kiểm thử browser E2E, auth, actor transaction, nghiệp vụ hoặc production hardening. Không xem đây là nghiệm thu chức năng.
- MANIFEST_SHA256.json/provenance.json và báo cáo cũ là provenance của gói đặc tả đầu vào, không phải manifest của app sau khởi tạo.
- Git remote origin nối HKDN-nhom17; nhánh local thi track origin/thi. Chưa commit hoặc push các file khởi tạo.
