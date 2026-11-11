# Modules and ownership — internal v2

| Module | Dữ liệu sở hữu | Công việc |
|---|---|---|
| Identity | users, refresh_sessions, contact_verification_challenges | Phiên, xác minh liên hệ, ba role và tạo tài khoản bị giới hạn. |
| Property | property_settings, floors, rooms | Một cấu hình cơ sở, phòng và matrix. |
| Residents | residents, resident_document_files, vehicles | Hồ sơ/self-profile theo trường cho phép và tài liệu cá nhân. |
| Contracts | reservations, contracts, participants, documents, deposit_movements, settlements, settlement_readings | Giữ chỗ/cọc, tạo hợp đồng nguyên khối, admin lifecycle/quyết toán. |
| Manual utilities | manual_meter_readings | Chỉ số thủ công, evidence, kỳ/trả phòng; không MQTT/meters/telemetry. |
| Billing | tariffs/tiers, services/rates, contract_services, periods/batches, invoices/lines, payments/allocations/exceptions, surcharges, cash_ledger_entries | Tính tiền/PDF, thu thủ công, công nợ và dòng tiền có liên kết. |
| Tickets | categories, tickets, media, work_logs, costs | Báo hỏng, phân công admin/manager, nghiệm thu và chi phí. |
| Communications | notices, recipients, files, revisions, notifications | Bảng tin một cơ sở, lịch sử và thông báo in-app. |
| Reporting/Files/Audit | export_jobs, files, audit_events, outbox_events | Báo cáo/xuất cư trú admin-only, file theo quyền và event bền vững. |

Không có module SaaS tenant, tài sản/bàn giao, IoT, QR/webhook, cổng/vân tay hoặc nhắc bảo trì trong scope giao hàng. Tên bảng chi tiết và FK theo [ERD](06-database-erd.md).

Module khác không import repository nội bộ của nhau. Tạo hợp đồng bao gồm participants/services trong cùng transaction; manager không được thêm/sửa child record vào hợp đồng đã lưu. Event hiện hành gồm ContractActivated/Terminated, ManualReadingRecorded, InvoiceIssued, ManualPaymentRecorded, TicketCreated/StatusChanged, NoticePublished. Không có consumer bắt buộc cấp/thu hồi vân tay hoặc chốt công tơ.

## Hợp đồng chi tiết đã đối chiếu

Áp dụng [08-cross-layer-contract.md](08-cross-layer-contract.md) cho Matrix/DTO, account/contact/password, private Identity pool, ETag, invoice evidence/draft visibility, ticket acceptance và phần UI ngoài scope. Các kiểm tra ở DB và trách nhiệm service được phân biệt rõ; không coi API/schema là runtime đã hoàn thành.
