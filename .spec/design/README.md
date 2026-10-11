# HKDN Design Documents

Các tài liệu trong thư mục này chứa quyết định kỹ thuật và triển khai. Chúng bổ sung cho SRS, không thay đổi FR/NFR.

| Document | Content |
|---|---|
| [00-architecture-kickoff.md](00-architecture-kickoff.md) | Bối cảnh, câu hỏi discovery, quyết định và các điểm mở. |
| [01-architecture-decisions.md](01-architecture-decisions.md) | ADR: modular monolith, RLS, object storage, VPS và CI/CD. |
| [02-bounded-contexts.md](02-bounded-contexts.md) | Module boundaries, ownership và events. |
| [03-technology-stack.md](03-technology-stack.md) | Stack TypeScript đã chọn. |
| [04-deployment-architecture.md](04-deployment-architecture.md) | VPS, Docker Compose, topology, CI/CD và backup. |
| [05-integration-and-resilience.md](05-integration-and-resilience.md) | Payment, MQTT, simulator, retry, idempotency và security. |
| [06-database-erd.md](06-database-erd.md) | ERD logic, ownership dữ liệu, quy tắc toàn vẹn, RLS và các quyết định CSDL còn mở. |
| [07-api-architecture.md](07-api-architecture.md) | REST/realtime API architecture, tenant security, resource contract và OpenAPI v1. |

## Open Decisions

1. Chọn payment provider và đăng ký API/webhook credentials.
2. Chọn VPS, domain và DNS public.
3. Chọn vendor công tơ/cổng vân tay nếu chuyển từ simulator sang phần cứng thật.
4. Chốt các quy tắc dữ liệu/tài chính và chiến lược telemetry trong `06-database-erd.md` trước khi tạo migration.
