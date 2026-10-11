# Bounded Contexts and Modules

**Status:** Approved baseline  
**Architecture:** Modular monolith

## Module Map

| Module | Owns | Primary responsibilities |
|---|---|---|
| Identity & Access | Users, roles, memberships, refresh sessions | Authentication, RBAC, tenant context, audit identity. |
| Tenant & Facilities | Tenants, facilities, floors, rooms, assets | Tenant provisioning and property/room master data. |
| Resident & Contracts | Residents, deposits, contracts, handover | Resident lifecycle, occupancy and contract state transitions. |
| Energy & Metering | Meters, telemetry, readings, meter snapshots | Ingest telemetry, device status, scheduled/on-demand freezes and alerts. |
| Billing & Payments | Pricing, invoices, invoice lines, payments, debt | Invoice lifecycle, VietQR payload, webhook reconciliation and idempotency. |
| Access Control | Credentials, device commands, access logs | Contract-driven access entitlement and biometric-device adapter. |
| Maintenance | Tickets, work items, maintenance plans | Ticket workflow, repair costing and recurring maintenance. |
| Communications | Notices, deliveries, notification preferences | Notice board and asynchronous push/email/ZNS delivery. |
| Reporting & Audit | Read models, audit events | Cross-module dashboards and immutable sensitive-action audit trail. |
| Integrations | Provider adapters, inbound contracts | MQTT, payment webhook, biometric, object-storage and notification abstractions. |

## Boundary Rules

- Mỗi module sở hữu entities, migrations, repositories và application services của mình.
- Module khác gọi public command/query interface; không import repository hay query bảng nội bộ trực tiếp.
- Thay đổi trạng thái có ảnh hưởng liên module phát `domain event` nội bộ và được xử lý bất đồng bộ khi không cần phản hồi ngay.
- `tenant_id` là bắt buộc trên mọi aggregate thuộc tenant; cross-tenant query chỉ có thể thực hiện bởi platform-admin flow được kiểm soát.

## Key Event Flows

| Event | Producer | Consumers |
|---|---|---|
| `ContractActivated` / `ContractTerminated` | Resident & Contracts | Access Control, Billing, Communications, Audit |
| `MeterSnapshotFrozen` | Energy & Metering | Billing, Reporting, Audit |
| `InvoiceIssued` | Billing & Payments | Communications, Reporting, Audit |
| `PaymentReconciled` | Billing & Payments | Communications, Reporting, Audit |
| `TicketCreated` / `TicketStatusChanged` | Maintenance | Communications, Reporting, Audit |
| `NoticePublished` | Communications | Notification delivery, Audit |

## Async Processing Pattern

- Sử dụng Redis-backed queue cho scheduled jobs, notification delivery, invoice generation và retry integration.
- Transactional outbox được khuyến nghị cho event quan trọng: ghi state + outbox trong cùng PostgreSQL transaction, worker publish/consume sau đó.
- Inbound payment webhook phải xác thực chữ ký, lưu provider event ID duy nhất và xử lý idempotent.
- Command thiết bị biometric cần retry có backoff; trạng thái offline được theo dõi thay vì coi gửi lệnh là thành công.
