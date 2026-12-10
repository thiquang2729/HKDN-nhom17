# Cấu trúc triển khai thực tế

**Cập nhật:** 2026-12-10. Xem chi tiết cây thư mục đầy đủ tại [docs/PROJECT_STRUCTURE.md](../../docs/PROJECT_STRUCTURE.md).

```text
apps/
  api/                 # Express 5 + Prisma 6 (MySQL): src/portal/* + 12+ modules trong src/modules/* + in-process OutboxWorker + SSE hubs
  web/                 # React 19 + Vite 8 + Tailwind CSS 4 + shadcn: Admin Portal (dashboard-01) & Resident Portal (Mobile 4 tab + Desktop) + RoomChatWidget
packages/
  contracts/           # Generated OpenAPI types
  api-client/          # Typed OpenAPI client
database/
  schema.prisma        # Nguồn schema MySQL hiện hành (29 models)
  migrations/          # 18 SQL migrations MySQL đang chạy
  checks.sql           # Ràng buộc CHECK cho MySQL
  internal/            # Thiết kế PostgreSQL gốc (chỉ tham khảo, không chạy runtime)
infra/nginx/           # Cấu hình Nginx cho Docker Compose (upload lớn & SSE)
.spec/                 # FR, NFR, design docs, openapi.yaml
docs/                  # REQUIREMENTS, ROLES, DESIGN, CONTEXT, HANDOFF, TWO_DEVELOPER_PLAN, ...
compose.yaml           # Docker Compose (api + web, kết nối MySQL ngoài)
```

## Quy tắc ranh giới

- Route kiểm tra xác thực session, quyền theo role (`admin`/`landlord`, `manager`, `resident`) và khóa đồng thời bằng `mutate()` (`SELECT id FROM Organization WHERE id=? FOR UPDATE`).
- Luật nghiệp vụ thuần đặt trong `<module>.domain.ts`, schema Zod trong `<module>.schemas.ts`, giao tiếp liên module qua `index.ts`.
- Toàn bộ lưu trữ tệp đi qua `apps/api/src/modules/files/` (`CloudflareR2StorageAdapter` / `LocalObjectStorageAdapter`).
- Mọi lời gọi API ở Frontend đi qua `fetchWithSessionRefresh` (tự làm mới phiên 15 phút đồng bộ đa tab) và dùng 100% component chuẩn theo [AGENTS.md](../../AGENTS.md).

## Ownership hai người

Xem phân công chi tiết và trạng thái hoàn thành tại [TWO_DEVELOPER_PLAN.md](../../docs/TWO_DEVELOPER_PLAN.md) và lịch sử tích hợp tại [HANDOFF.md](../../docs/HANDOFF.md).
