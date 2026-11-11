# Design hiện hành — HKDN internal v2

Thiết kế cho một tòa nhà/dãy trọ, ba role, điện nước và thu tiền thủ công. Các file 00–08 trong thư mục này đã được viết lại theo phạm vi mới, không chỉ gắn nhãn lịch sử.

| Tài liệu | Nội dung |
|---|---|
| [00-architecture-kickoff.md](00-architecture-kickoff.md) | Đầu vào và baseline hiện hành |
| [01-architecture-decisions.md](01-architecture-decisions.md) | Quyết định một cơ sở, actor/RLS, SQL target và contract duy nhất |
| [02-bounded-contexts.md](02-bounded-contexts.md) | Modules/ownership/events hiện hành |
| [03-technology-stack.md](03-technology-stack.md) | Stack; không bắt buộc MQTT/bank/device |
| [04-deployment-architecture.md](04-deployment-architecture.md) | Deployment/backup |
| [05-integration-and-resilience.md](05-integration-and-resilience.md) | Async, idempotency, file/audit |
| [06-database-erd.md](06-database-erd.md) | ERD và 45 bảng SQL/Prisma |
| [07-api-architecture.md](07-api-architecture.md) | API v2 và giới hạn ba role |
| [08-cross-layer-contract.md](08-cross-layer-contract.md) | Quyết định đồng bộ UI/FR/API/SQL và phân định kiểm tra DB/service |

[Yêu cầu](../../docs/REQUIREMENTS.md) · [Role](../../docs/ROLES.md) · [FR](../functional-requirements/_index.md) · [NFR](../non-functional-requirements/_index.md).

[09-implementation-structure.md](09-implementation-structure.md) mô tả cấu trúc codebase mới và ranh giới package/module.
