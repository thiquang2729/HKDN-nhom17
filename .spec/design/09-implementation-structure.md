# Cấu trúc triển khai đề xuất

```text
apps/
  api/             # NestJS: controller, guards, application services, repositories
  worker/          # Invoice/PDF, notification, export, contract/debt reminders
  admin/           # Next.js, admin và manager theo quyền
  resident/        # Next.js mobile-first cho resident
packages/
  contracts/       # Generated OpenAPI types/client và event DTO
  database/        # SQL runner, Prisma client, actor transaction helpers
  ui/              # Shared primitives theo docs/DESIGN.md
database/internal/ # Physical schema và grants trong gói
.spec/             # FR/NFR/design/API
docs/              # Scope, role, UI, plan, acceptance
```

Đây là cấu trúc để bạn tạo mới, không yêu cầu có sẵn những thư mục app/package đó trong bộ tài liệu. package.json ở gốc gói chỉ phục vụ kiểm tra SQL/API/types/docs; khi tạo monorepo hãy đưa các tool tương ứng vào workspace phù hợp.

## Quy tắc ranh giới

Controller chỉ gọi application service của module. Module khác gọi public interface/event, không truy cập repository nội bộ. Domain state/outbox ghi cùng transaction; retry có idempotency. App dùng business runtime DB role và actor đã xác minh; Identity module giữ private pool riêng, không cho role sản phẩm chuyển DB role.

## Nguồn dùng để code

- [SQL/ORM](../../database/internal/README.md), [API](../api/openapi.yaml), [cross-layer rules](08-cross-layer-contract.md).
- [Plan](../../docs/IMPLEMENTATION_PLAN.md), [acceptance](../../docs/ACCEPTANCE_CHECKLIST.md).

## Ownership hai người

Phân công module/UI/worker/database và interface giao nhau ở [TWO_DEVELOPER_PLAN.md](../../docs/TWO_DEVELOPER_PLAN.md). A chủ trì Identity/Property/Residents/Contracts/Files/Audit/Reporting; B chủ trì Manual Utilities/Pricing/Billing/Payments/Debts/Ledger/Tickets/Communications/worker/client/shared UI.
