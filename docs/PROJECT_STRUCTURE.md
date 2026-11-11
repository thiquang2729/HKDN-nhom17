# Cấu trúc dự án

## Quyết định stack

Theo yêu cầu khởi tạo, dùng **npm workspaces + React TypeScript/Vite + Tailwind v4 + shadcn/ui + Express 5 TypeScript** thay cho pnpm/Turborepo, Next.js và NestJS trong đề xuất ban đầu. Giữ nguyên PostgreSQL, SQL/RLS và OpenAPI `/api/v2`. Modular monolith trước, chỉ tách service khi có nhu cầu thực tế.

```text
HKDN/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── config/                 # Validate env
│   │   │   ├── infrastructure/database/ # Runtime connection pool
│   │   │   ├── modules/health/          # Router + DTO mẫu, chạy thật
│   │   │   ├── shared/http/            # Errors, DTO validation
│   │   │   ├── app.ts                  # Composition root, không listen
│   │   │   └── server.ts               # Listen, shutdown
│   │   └── Dockerfile
│   └── web/
│       ├── src/
│       │   ├── app/                    # Providers, router
│       │   ├── components/ui/          # shadcn primitives
│       │   ├── features/foundation/    # Màn hình kiểm tra kết nối
│       │   ├── lib/                    # API client, utilities
│       │   └── styles/
│       ├── components.json             # shadcn CLI config
│       └── Dockerfile
├── packages/
│   ├── contracts/                      # Export generated OpenAPI DTO/types
│   └── api-client/                     # openapi-fetch typed client
├── contracts/openapi.ts                # Generated, không sửa tay
├── database/internal/                  # SQL, grants, Prisma, regression tests
├── infra/{docker,nginx}/
├── .github/workflows/ci.yml
├── .spec/                              # Nguồn đặc tả/API
├── docs/
└── compose.yaml
```

## Quy ước mở rộng module

Module nghiệp vụ được thêm khi triển khai, không tạo hàng loạt thư mục rỗng. Danh sách dự kiến: identity, property, residents, reservations, contracts, files, audit, utilities, pricing, billing, payments, debts, ledger, tickets, communications, reporting.

```text
modules/<module>/
  <module>.routes.ts       # Route + middleware auth/permission
  <module>.controller.ts   # Parse DTO, gọi service, map response/ETag
  dto/                    # Zod strict schemas + type aliases OpenAPI
  application/            # Use cases/services, transaction boundaries
  domain/                 # Business rules thuần, test độc lập
  infrastructure/         # Repositories/SQL, không export sang module khác
  index.ts                # Public interface duy nhất
```

- DTO là dữ liệu vào/ra API, không phải model database. DTO nghiệp vụ phải khớp `components['schemas']` từ `@hkdn/contracts`; Zod kiểm tra runtime, TypeScript không thay validation.
- Hướng phụ thuộc: route → controller → application → domain/repository interface. Infrastructure implement interface; domain không import Express.
- Không trả trực tiếp row database hoặc Prisma entity. Whitelist input, map output, không lộ credential/CCCD/hash.
- Module khác chỉ dùng public application interface, không import repository nội bộ.
- Actor phải lấy từ session được xác thực, không từ request body/header tự khai. Chưa triển khai Identity; không có bypass/dev admin.
- Khi viết business queries: transaction + actor/RLS theo SQL baseline, không chạy bằng owner. Identity có pool riêng, chưa khởi tạo ở skeleton.
- Tiền VND, idempotency, locks, If-Match/ETag, audit và outbox phải triển khai theo contract trước nghiệm thu nghiệp vụ.
- Web phát triển theo `features/<module>/{api,components,pages}`; admin/resident dùng route/layout riêng khi có Identity. Không coi ẩn UI là phân quyền.
- Worker/UI package chung chỉ tách khi bắt đầu có consumer thực tế; chưa tạo worker giả hoặc dùng quyền admin.

## Thêm shadcn component

Chạy trong `apps/web`: `npx shadcn@latest add dialog input table`. Button nền đã có source tại `src/components/ui/button.tsx`; đây là mô hình copy source của shadcn, không phải thư viện runtime tên shadcn.

## Giới hạn hiện tại

Đã có skeleton, client typed, health, DTO validation, CI và Docker. Chưa có auth, business API, actor transaction, queue/outbox, PDF, bootstrap admin hoặc E2E. Không đánh dấu các luồng nghiệp vụ hoàn thành chỉ vì build/schema test qua. Docker Compose hiện dành cho local/integration; production cần HTTPS, secret manager, backup/restore và hardening riêng.
