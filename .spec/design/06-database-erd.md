# Database ERD — HKDN (MySQL / Prisma 6 thực tế)

**Updated:** 2026-12-10. **Physical source hiện hành:** [Prisma schema (29 models)](../../database/schema.prisma), 18 migrations trong `database/migrations/` và [checks.sql](../../database/checks.sql). *(Thư mục [database/internal/](../../database/internal/README.md) giữ thiết kế PostgreSQL 45 bảng gốc chỉ để tham khảo lịch sử, không chạy ở runtime.)*

## Mô hình dữ liệu hiện hành (MySQL)

Hệ thống chạy trên **MySQL (`hkdn_db`)** với `Organization` (kiêm cấu hình cơ sở `timezone`, `billingCloseDay`, `dueDays`, thông tin tài khoản ngân hàng), `Membership` (ánh xạ 3 vai trò sản phẩm `admin`/`landlord`, `manager`, `resident`) và cột `tenantId` để cô lập dữ liệu kèm khóa transaction `SELECT id FROM Organization WHERE id=? FOR UPDATE`.

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : holds
  USER ||--o{ SESSION : authenticates
  ORGANIZATION ||--o{ FLOOR : defines
  ORGANIZATION ||--o{ ROOM : owns
  ORGANIZATION ||--o{ RESIDENT : tracks
  ROOM ||--o{ ROOM_RESERVATION : holds
  ROOM ||--o{ CONTRACT : leases
  CONTRACT ||--o{ CONTRACT_PARTICIPANT : includes
  RESIDENT ||--o{ CONTRACT_PARTICIPANT : joins
  CONTRACT ||--o{ CONTRACT_SERVICE : subscribes
  SERVICE_ITEM ||--o{ CONTRACT_SERVICE : billed_by
  CONTRACT ||--o| CONTRACT_SETTLEMENT : closes
  ROOM ||--o{ METER_READING : measured
  BILLING_PERIOD ||--o{ METER_READING : period
  CONTRACT ||--o{ INVOICE : billed
  INVOICE ||--o{ INVOICE_LINE : snapshots
  INVOICE ||--o{ PAYMENT_REQUEST : requests
  INVOICE ||--o{ PAYMENT : receives
  INVOICE ||--o{ DEBT_REMINDER : reminds
  PAYMENT ||--o| CASH_LEDGER_ENTRY : receipt
  PAYMENT_REQUEST ||--o{ BANK_WEBHOOK_EVENT : reconciles
  ROOM ||--o{ TICKET : repairs
  TICKET ||--o{ TICKET_ATTACHMENT : media
  TICKET ||--o{ TICKET_WORK_LOG : logs
  NOTICE ||--o{ NOTICE_RECIPIENT : targets
  NOTICE ||--o{ NOTICE_ATTACHMENT : files
  NOTICE ||--o{ NOTICE_REVISION : history
  NOTICE ||--o{ NOTICE_READ : reads
  ROOM ||--o{ ROOM_CHAT_MESSAGE : chats
  ORGANIZATION ||--o{ FILE_OBJECT : stores
  ORGANIZATION ||--o{ OUTBOX_JOB : queues
  ORGANIZATION ||--o{ AUDIT_EVENT : audits
```

## Danh mục 29 bảng thực tế (`database/schema.prisma`)

### 1. Identity, Tenant & Audit (6 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `User` | `id`, `email`, `phone`, `displayName`, `passwordHash` (`scrypt`), `status`, `avatarFileId → FileObject`, `emailVerifiedAt` |
| `Organization` | `id`, `name`, `address`, `timezone`, `billingCloseDay` (1..28), `dueDays` (0..60), thông tin ngân hàng nhận chuyển khoản |
| `Membership` | `id`, `tenantId → Organization`, `userId → User`, `role` (`landlord`/`admin`, `manager`, `resident`), `status` |
| `Session` | `id`, `userId → User`, `accessTokenHash`, `refreshTokenHash`, `expiresAt`, `revokedAt` |
| `Registration` | `id`, `email`, `codeHash`, `payload`, `expiresAt`, `usedAt`, `attempts` (đăng ký tổ chức & xác minh OTP 6 số) |
| `AuditEvent` | `id`, `tenantId`, `actorUserId`, `actorRole`, `action`, `targetType`, `targetId`, `result`, `metadata`, `createdAt` |

### 2. Cơ sở, Phòng, Cư dân & Hợp đồng (7 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `Floor` | `id`, `tenantId`, `name`, `sortOrder` (unique theo cơ sở; API hỗ trợ `roomCount` tự sinh/giảm phòng `unconfigured`) |
| `Room` | `id`, `tenantId`, `floor` (`Int`), `code`, `roomType`, `areaSqm`, `capacity`, `rentAmountVnd`, `requiredDepositVnd`, `operationalStatus` (`unconfigured`/`vacant`/`maintenance`/`inactive`) |
| `Resident` | `id`, `tenantId`, `userId → User`, `fullName`, `phone`, `email`, `nationalIdEncrypted` (AES-256-GCM), `nationalIdHash` (HMAC-SHA256), `status` |
| `RoomReservation` | `id`, `tenantId`, `roomId → Room`, `residentId`, `guestName`, `guestPhone`, `depositAmountVnd`, `expiresAt`, `status`, thông tin hủy/hoàn cọc |
| `Contract` | `id`, `tenantId`, `roomId → Room`, `residentId → Resident`, `contractNumber`, `status` (`pending_activation`/`active`/`ended`), `startsOn`, `endsOn`, `rentAmountVnd`, `requiredDepositVnd`, `depositPaidVnd`, `version` |
| `ContractParticipant` | `id`, `tenantId`, `contractId → Contract`, `residentId → Resident`, `isPrimaryPayer`, `role` |
| `ContractSettlement` | `id`, `tenantId`, `contractId → Contract`, `mode` (`paid_invoice`/`manual`), `moveOutOn`, `finalChargesVnd`, `depositRefundVnd`, `additionalDueVnd`, `settledById`, `settledAt` |

### 3. Biểu giá, Dịch vụ & Chỉ số điện nước (6 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `TariffPlan` | `id`, `tenantId`, `utility` (`electricity`/`water`), `name`, `pricingMethod` (`fixed`/`tiered`), `validFrom`, `validTo`, `usedOnIssuedInvoice`, `version` |
| `TariffTier` | `id`, `tariffPlanId → TariffPlan`, `tierOrder`, `fromQuantity`, `toQuantity`, `unitPriceVnd` (bậc thang ≥ 2 bậc, bậc cuối `toQuantity = null`) |
| `ServiceItem` | `id`, `tenantId`, `code`, `name`, `billingBasis` (`per_room`/`per_person`/`per_vehicle`/`fixed`), `active`, `version` |
| `ServiceRate` | `id`, `serviceId → ServiceItem`, `validFrom`, `validTo`, `amountVnd`, `usedOnIssuedInvoice`, `version` |
| `ContractService` | `id`, `tenantId`, `contractId → Contract`, `serviceId → ServiceItem`, `quantity` (unique `(tenantId, contractId, serviceId)`) |
| `BillingPeriod` | `id`, `tenantId`, `code` (`YYYY-MM`), `startsOn`, `endsOn`, `dueOn`, `status` (`open`/`closed`) |
| `MeterReading` | `id`, `tenantId`, `roomId → Room`, `billingPeriodId → BillingPeriod`, `contractId`, `utility`, `readingType` (`period_close`/`move_out`), `previousValue`, `currentValue`, `evidenceFileId → FileObject`, `lockedForBilling`, `updatedById`, `version` |

*(Gộp bảng `BillingPeriod` và `MeterReading` thuộc nhóm 3 → tổng 7 bảng nếu tính riêng `BillingPeriod`.)*

### 4. Hóa đơn, Thanh toán (ApiPay & Thủ công), Công nợ & Sổ quỹ (7 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `Invoice` | `id`, `tenantId`, `contractId → Contract`, `billingPeriodId → BillingPeriod`, `invoiceNumber`, `status` (`draft`/`issued`/`partial`/`paid`/`overdue`/`void`), `currentTotalVnd`, `priorDebtDisplayVnd`, `paidVnd`, `outstandingVnd`, `dueOn`, `version` |
| `InvoiceLine` | `id`, `invoiceId → Invoice`, `kind`, `description`, `quantity`, `unitPriceVnd`, `amountVnd`, `meterReadingId`, `tariffPlanId`, `serviceRateId` |
| `PaymentRequest` | `id`, `tenantId`, `invoiceId → Invoice`, `channel` (`cash`/`bank_apipay`), `amountVnd`, `status` (`pending`/`awaiting_bank`/`completed`/`rejected`/`expired`), `providerPublicId`, `paymentCode` (`HKDN...`), `payUrl`, `qrUrl`, `bankCode`, `accountNumber`, `transferContent`, `evidenceFileId`, `expiresAt` |
| `BankWebhookEvent` | `id`, `tenantId`, `provider` (`apipay`), `transactionId` (unique với `provider`), `referenceCode`, `amountVnd`, `content`, `status` (`matched`/`unmatched`/`invoice_void`/`ignored_sandbox`/`ignored_event`), `paymentRequestId`, `paymentId`, `rawPayload` |
| `Payment` | `id`, `tenantId`, `invoiceId → Invoice`, `channel` (`cash`/`bank_manual`/`bank_apipay`), `amountVnd`, `allocatedVnd`, `excessVnd`, `excessResolved*`, `externalReference` (unique theo tenant), `idempotencyKey` (unique theo tenant), `evidenceFileId → FileObject`, `actorId`, `actorName` |
| `DebtReminder` | `id`, `tenantId`, `invoiceId → Invoice`, `channel` (`in_app`/`email`), `message`, `sentById`, `createdAt` |
| `CashLedgerEntry` | `id`, `tenantId`, `direction` (`in`/`out`), `category`, `amountVnd`, `description`, `sourcePaymentId`, `sourceTicketId`, `sourceTicketSeq`, `adjustedFromId` (bút toán bù trừ append-only), `evidenceFileId → FileObject`, `idempotencyKey`, `occurredAt` |

### 5. Sự cố sửa chữa (3 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `Ticket` | `id`, `tenantId`, `roomId → Room`, `contractId`, `reporterId`, `reportedByRole`, `category`, `priority`, `status`, `assigneeId`, `externalTechnician`, `costVnd`, `costAllocation` (`expense`/`surcharge`), `surchargeStatus`, `surchargeInvoiceId`, `rating`, `acceptanceNote`, `version` |
| `TicketAttachment` | `id`, `ticketId → Ticket`, `fileId → FileObject`, `mediaKind` (`image`/`video`), `durationSeconds` |
| `TicketWorkLog` | `id`, `ticketId → Ticket`, `actorId`, `fromStatus`, `toStatus`, `note`, `createdAt` |

### 6. Thông báo, Chat phòng, Tệp & Outbox (8 bảng)

| Model / Table | Cột chính / Quan hệ |
|---|---|
| `Notice` | `id`, `tenantId`, `title`, `body`, `priority`, `audienceScope`, `status` (`draft`/`scheduled`/`published`/`withdrawn`), `visibleFrom`, `expiresAt`, `revision`, `lockVersion`, `recipientSnapshotted`, `publishedByName` |
| `NoticeRecipient` | `id`, `noticeId → Notice`, `residentId`, `userId`, `residentName`, `roomCode`, `floor` |
| `NoticeAttachment` | `id`, `noticeId → Notice`, `fileId → FileObject` |
| `NoticeRevision` | `id`, `noticeId → Notice`, `revision`, `title`, `body`, `actorId`, `createdAt` |
| `NoticeRead` | `id`, `noticeId → Notice`, `userId`, `readRevision`, `readAt` |
| `RoomChatMessage` | `id`, `tenantId`, `roomId → Room`, `senderUserId → User`, `text`, `mediaKind`, `fileId → FileObject`, `fileName`, `mimeType`, `createdAt` |
| `FileObject` | `id`, `tenantId`, `uploadedById`, `purpose`, `storageProvider` (`r2`/`local`/`memory`), `bucket`, `objectKey`, `fileName`, `mimeType`, `mediaKind`, `byteSize`, `checksumSha256`, `status` |
| `OutboxJob` | `id`, `tenantId`, `jobType`, `status` (`pending`/`processing`/`sent`/`failed`), `attempts`, `payload`, `availableAt`, `lastError` |

*(Cộng toàn bộ các nhóm trên = **29 models** chính xác trong `database/schema.prisma`, với `BillingPeriod` nằm trong nhóm 3.)*

## Khởi tạo & Migration

- Dùng `npm run db:generate` và `npm run db:migrate` (`prisma migrate deploy --schema database/schema.prisma`) cho MySQL.
- Toàn bộ khóa ngoại SQL của các bảng mới (`RoomReservation`, `ContractSettlement`, `PaymentRequest`, `RoomChatMessage`, `ContractParticipant`) và ràng buộc `Payment_amounts_check` (gồm `'bank_apipay'`) đã được áp dụng qua 18 migrations trong `database/migrations/`.
