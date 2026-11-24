-- Add composite unique key on Contract so tenant-scoped foreign keys work cleanly
ALTER TABLE `Contract`
  ADD UNIQUE INDEX `Contract_id_tenantId_key` (`id`, `tenantId`);

-- B3: Pricing & Services
CREATE TABLE `TariffPlan` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `utility` VARCHAR(20) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `pricingMethod` VARCHAR(20) NOT NULL,
  `validFrom` DATE NOT NULL,
  `validTo` DATE NULL,
  `version` INTEGER NOT NULL DEFAULT 1,
  `usedOnIssuedInvoice` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `TariffPlan_tenantId_utility_validFrom_idx`(`tenantId`, `utility`, `validFrom`),
  PRIMARY KEY (`id`),
  CONSTRAINT `TariffPlan_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `TariffPlan_utility_check` CHECK (`utility` IN ('electricity', 'water')),
  CONSTRAINT `TariffPlan_method_check` CHECK (`pricingMethod` IN ('fixed', 'tiered')),
  CONSTRAINT `TariffPlan_dates_check` CHECK (`validTo` IS NULL OR `validTo` >= `validFrom`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TariffTier` (
  `id` CHAR(36) NOT NULL,
  `tariffPlanId` CHAR(36) NOT NULL,
  `position` INTEGER NOT NULL,
  `fromQuantity` DECIMAL(12, 3) NOT NULL,
  `toQuantity` DECIMAL(12, 3) NULL,
  `unitPriceVnd` DECIMAL(18, 0) NOT NULL,
  UNIQUE INDEX `TariffTier_tariffPlanId_position_key`(`tariffPlanId`, `position`),
  PRIMARY KEY (`id`),
  CONSTRAINT `TariffTier_tariffPlanId_fkey` FOREIGN KEY (`tariffPlanId`) REFERENCES `TariffPlan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TariffTier_values_check` CHECK (`fromQuantity` >= 0 AND (`toQuantity` IS NULL OR `toQuantity` > `fromQuantity`) AND `unitPriceVnd` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ServiceItem` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `code` VARCHAR(40) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `billingBasis` VARCHAR(24) NOT NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `ServiceItem_tenantId_code_key`(`tenantId`, `code`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ServiceItem_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `ServiceItem_basis_check` CHECK (`billingBasis` IN ('per_room', 'per_resident', 'per_vehicle'))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ServiceRate` (
  `id` CHAR(36) NOT NULL,
  `serviceId` CHAR(36) NOT NULL,
  `validFrom` DATE NOT NULL,
  `validTo` DATE NULL,
  `amountVnd` DECIMAL(18, 0) NOT NULL,
  `usedOnIssuedInvoice` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `ServiceRate_serviceId_validFrom_idx`(`serviceId`, `validFrom`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ServiceRate_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `ServiceItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ServiceRate_amount_check` CHECK (`amountVnd` >= 0 AND (`validTo` IS NULL OR `validTo` >= `validFrom`))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B2: Billing Periods & Manual Utilities
CREATE TABLE `BillingPeriod` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `label` VARCHAR(160) NOT NULL,
  `startsOn` DATE NOT NULL,
  `endsOn` DATE NOT NULL,
  `dueOn` DATE NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'open',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `BillingPeriod_tenantId_code_key`(`tenantId`, `code`),
  UNIQUE INDEX `BillingPeriod_id_tenantId_key`(`id`, `tenantId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `BillingPeriod_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `BillingPeriod_dates_check` CHECK (`endsOn` >= `startsOn` AND `status` IN ('open', 'closed'))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `MeterReading` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `roomId` CHAR(36) NOT NULL,
  `billingPeriodId` CHAR(36) NULL,
  `contractId` CHAR(36) NULL,
  `utility` VARCHAR(20) NOT NULL,
  `purpose` VARCHAR(24) NOT NULL DEFAULT 'period_close',
  `previousReadingId` CHAR(36) NULL,
  `previousValue` DECIMAL(12, 3) NOT NULL,
  `currentValue` DECIMAL(12, 3) NOT NULL,
  `consumption` DECIMAL(12, 3) NOT NULL,
  `unit` VARCHAR(16) NOT NULL,
  `readAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `evidenceCode` VARCHAR(64) NOT NULL,
  `evidenceFileName` VARCHAR(255) NULL,
  `evidenceDataUrl` MEDIUMTEXT NULL,
  `lockedForBilling` BOOLEAN NOT NULL DEFAULT false,
  `actorId` CHAR(36) NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `auditNote` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `MeterReading_tenantId_roomId_utility_readAt_idx`(`tenantId`, `roomId`, `utility`, `readAt`),
  INDEX `MeterReading_tenantId_billingPeriodId_roomId_utility_idx`(`tenantId`, `billingPeriodId`, `roomId`, `utility`),
  PRIMARY KEY (`id`),
  CONSTRAINT `MeterReading_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `MeterReading_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `MeterReading_billingPeriodId_tenantId_fkey` FOREIGN KEY (`billingPeriodId`, `tenantId`) REFERENCES `BillingPeriod`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `MeterReading_contractId_tenantId_fkey` FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `MeterReading_values_check` CHECK (`previousValue` >= 0 AND `currentValue` >= `previousValue` AND `consumption` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B4: Invoicing
CREATE TABLE `Invoice` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `invoiceNumber` VARCHAR(40) NOT NULL,
  `billingPeriodId` CHAR(36) NOT NULL,
  `roomId` CHAR(36) NOT NULL,
  `contractId` CHAR(36) NOT NULL,
  `residentId` CHAR(36) NOT NULL,
  `primaryPayerName` VARCHAR(120) NOT NULL,
  `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `dueOn` DATE NOT NULL,
  `currentTotalVnd` DECIMAL(18, 0) NOT NULL,
  `priorDebtDisplayVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0,
  `paidVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0,
  `outstandingVnd` DECIMAL(18, 0) NOT NULL,
  `version` INTEGER NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'issued',
  UNIQUE INDEX `Invoice_tenantId_invoiceNumber_key`(`tenantId`, `invoiceNumber`),
  UNIQUE INDEX `Invoice_tenantId_billingPeriodId_contractId_key`(`tenantId`, `billingPeriodId`, `contractId`),
  UNIQUE INDEX `Invoice_id_tenantId_key`(`id`, `tenantId`),
  INDEX `Invoice_tenantId_status_dueOn_idx`(`tenantId`, `status`, `dueOn`),
  INDEX `Invoice_tenantId_residentId_idx`(`tenantId`, `residentId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `Invoice_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Invoice_billingPeriodId_tenantId_fkey` FOREIGN KEY (`billingPeriodId`, `tenantId`) REFERENCES `BillingPeriod`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Invoice_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Invoice_contractId_tenantId_fkey` FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Invoice_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Invoice_amounts_check` CHECK (`currentTotalVnd` >= 0 AND `priorDebtDisplayVnd` >= 0 AND `paidVnd` >= 0 AND `outstandingVnd` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `InvoiceLine` (
  `id` CHAR(36) NOT NULL,
  `invoiceId` CHAR(36) NOT NULL,
  `kind` VARCHAR(24) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `quantity` DECIMAL(12, 3) NOT NULL,
  `unitLabel` VARCHAR(32) NOT NULL,
  `unitPriceVnd` DECIMAL(18, 0) NOT NULL,
  `amountVnd` DECIMAL(18, 0) NOT NULL,
  `meterReadingId` CHAR(36) NULL,
  INDEX `InvoiceLine_invoiceId_idx`(`invoiceId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `InvoiceLine_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `InvoiceLine_meterReadingId_fkey` FOREIGN KEY (`meterReadingId`) REFERENCES `MeterReading`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B5: Payments, Debts & Cash Ledger
CREATE TABLE `Payment` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `invoiceId` CHAR(36) NOT NULL,
  `idempotencyKey` VARCHAR(128) NOT NULL,
  `channel` VARCHAR(24) NOT NULL,
  `amountVnd` DECIMAL(18, 0) NOT NULL,
  `allocatedVnd` DECIMAL(18, 0) NOT NULL,
  `excessVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0,
  `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reason` VARCHAR(500) NOT NULL,
  `externalReference` VARCHAR(120) NULL,
  `evidenceCode` VARCHAR(64) NOT NULL,
  `evidenceFileName` VARCHAR(255) NULL,
  `evidenceDataUrl` MEDIUMTEXT NULL,
  `actorId` CHAR(36) NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `excessResolved` BOOLEAN NOT NULL DEFAULT false,
  `excessResolutionNote` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `Payment_tenantId_idempotencyKey_key`(`tenantId`, `idempotencyKey`),
  INDEX `Payment_tenantId_invoiceId_receivedAt_idx`(`tenantId`, `invoiceId`, `receivedAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `Payment_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Payment_invoiceId_tenantId_fkey` FOREIGN KEY (`invoiceId`, `tenantId`) REFERENCES `Invoice`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Payment_amounts_check` CHECK (`amountVnd` > 0 AND `allocatedVnd` >= 0 AND `excessVnd` >= 0 AND `channel` IN ('cash', 'bank_manual'))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `DebtReminder` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `invoiceId` CHAR(36) NOT NULL,
  `residentId` CHAR(36) NOT NULL,
  `channel` VARCHAR(24) NOT NULL DEFAULT 'in_app',
  `reason` VARCHAR(500) NOT NULL,
  `sentById` CHAR(36) NOT NULL,
  `sentByName` VARCHAR(120) NOT NULL,
  `sentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `DebtReminder_tenantId_invoiceId_sentAt_idx`(`tenantId`, `invoiceId`, `sentAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `DebtReminder_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `DebtReminder_invoiceId_tenantId_fkey` FOREIGN KEY (`invoiceId`, `tenantId`) REFERENCES `Invoice`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `DebtReminder_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CashLedgerEntry` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `occurredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `direction` VARCHAR(10) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `detail` VARCHAR(500) NULL,
  `amountVnd` DECIMAL(18, 0) NOT NULL,
  `actorId` CHAR(36) NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `channelLabel` VARCHAR(60) NOT NULL,
  `evidenceCode` VARCHAR(64) NOT NULL,
  `evidenceFileName` VARCHAR(255) NULL,
  `evidenceDataUrl` MEDIUMTEXT NULL,
  `sourceInvoiceId` CHAR(36) NULL,
  `sourcePaymentId` CHAR(36) NULL,
  `sourceTicketId` CHAR(36) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `CashLedgerEntry_tenantId_occurredAt_idx`(`tenantId`, `occurredAt`),
  INDEX `CashLedgerEntry_tenantId_direction_occurredAt_idx`(`tenantId`, `direction`, `occurredAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `CashLedgerEntry_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `CashLedgerEntry_check` CHECK (`direction` IN ('in', 'out') AND `amountVnd` > 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B6: Tickets
CREATE TABLE `Ticket` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `ticketNumber` VARCHAR(40) NOT NULL,
  `roomId` CHAR(36) NOT NULL,
  `residentId` CHAR(36) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `priority` VARCHAR(20) NOT NULL DEFAULT 'normal',
  `status` VARCHAR(30) NOT NULL DEFAULT 'new',
  `assigneeId` CHAR(36) NULL,
  `assigneeName` VARCHAR(120) NULL,
  `evidenceDataUrl` MEDIUMTEXT NULL,
  `costVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0,
  `costAllocation` VARCHAR(20) NOT NULL DEFAULT 'none',
  `rating` INTEGER NULL,
  `acceptanceNote` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `Ticket_tenantId_ticketNumber_key`(`tenantId`, `ticketNumber`),
  INDEX `Ticket_tenantId_status_createdAt_idx`(`tenantId`, `status`, `createdAt`),
  INDEX `Ticket_tenantId_residentId_idx`(`tenantId`, `residentId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `Ticket_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Ticket_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Ticket_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Ticket_check` CHECK (`costVnd` >= 0 AND (`rating` IS NULL OR (`rating` >= 1 AND `rating` <= 5)))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TicketWorkLog` (
  `id` CHAR(36) NOT NULL,
  `ticketId` CHAR(36) NOT NULL,
  `actorId` CHAR(36) NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `action` VARCHAR(40) NOT NULL,
  `note` VARCHAR(500) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `TicketWorkLog_ticketId_createdAt_idx`(`ticketId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `TicketWorkLog_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `Ticket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B7: Communications
CREATE TABLE `Notice` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `body` TEXT NOT NULL,
  `targetScope` VARCHAR(30) NOT NULL DEFAULT 'all_residents',
  `targetFilter` VARCHAR(500) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'published',
  `revision` INTEGER NOT NULL DEFAULT 1,
  `publishedById` CHAR(36) NOT NULL,
  `publishedByName` VARCHAR(120) NOT NULL,
  `publishedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `withdrawnAt` DATETIME(3) NULL,
  INDEX `Notice_tenantId_status_publishedAt_idx`(`tenantId`, `status`, `publishedAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `Notice_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NoticeRead` (
  `id` CHAR(36) NOT NULL,
  `noticeId` CHAR(36) NOT NULL,
  `userId` CHAR(36) NOT NULL,
  `readAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `NoticeRead_noticeId_userId_key`(`noticeId`, `userId`),
  INDEX `NoticeRead_userId_readAt_idx`(`userId`, `readAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `NoticeRead_noticeId_fkey` FOREIGN KEY (`noticeId`) REFERENCES `Notice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `NoticeRead_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- B1: Outbox Jobs
CREATE TABLE `OutboxJob` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `jobType` VARCHAR(40) NOT NULL,
  `idempotencyKey` VARCHAR(128) NOT NULL,
  `payloadJson` TEXT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'queued',
  `attempts` INTEGER NOT NULL DEFAULT 0,
  `lastError` TEXT NULL,
  `createdById` CHAR(36) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `OutboxJob_tenantId_idempotencyKey_key`(`tenantId`, `idempotencyKey`),
  INDEX `OutboxJob_tenantId_status_createdAt_idx`(`tenantId`, `status`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `OutboxJob_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
