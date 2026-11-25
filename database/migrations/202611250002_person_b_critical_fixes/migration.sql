-- C2 & C4: Allow re-issuing a replacement invoice after voiding while keeping uniqueness for non-void invoices
ALTER TABLE `Invoice`
  ADD COLUMN `activeSlotKey` VARCHAR(80) NULL,
  ADD INDEX `Invoice_tenantId_billingPeriodId_contractId_idx`(`tenantId`, `billingPeriodId`, `contractId`);

UPDATE `Invoice`
SET `activeSlotKey` = CONCAT(`billingPeriodId`, ':', `contractId`)
WHERE `status` <> 'void';

ALTER TABLE `Invoice`
  DROP INDEX `Invoice_tenantId_billingPeriodId_contractId_key`,
  ADD UNIQUE INDEX `Invoice_tenantId_activeSlotKey_key`(`tenantId`, `activeSlotKey`);

-- C3: Link InvoiceLine to Ticket for surcharge billing & void unlocking
ALTER TABLE `InvoiceLine`
  ADD COLUMN `sourceTicketId` CHAR(36) NULL,
  ADD INDEX `InvoiceLine_sourceTicketId_idx`(`sourceTicketId`),
  ADD CONSTRAINT `InvoiceLine_sourceTicketId_fkey`
    FOREIGN KEY (`sourceTicketId`) REFERENCES `Ticket`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- C5: Audit & resolution metadata for excess payment handling
ALTER TABLE `Payment`
  ADD COLUMN `excessResolutionKind` VARCHAR(24) NULL,
  ADD COLUMN `excessResolvedAt` DATETIME(3) NULL,
  ADD COLUMN `excessResolvedById` CHAR(36) NULL,
  ADD COLUMN `excessResolvedByName` VARCHAR(120) NULL;

-- C6: Track offsetting ledger chains and DB-backed idempotency key
ALTER TABLE `CashLedgerEntry`
  ADD COLUMN `adjustedFromId` CHAR(36) NULL,
  ADD COLUMN `idempotencyKey` VARCHAR(128) NULL,
  ADD UNIQUE INDEX `CashLedgerEntry_tenantId_idempotencyKey_key`(`tenantId`, `idempotencyKey`),
  ADD INDEX `CashLedgerEntry_tenantId_adjustedFromId_idx`(`tenantId`, `adjustedFromId`),
  ADD INDEX `CashLedgerEntry_tenantId_sourcePaymentId_idx`(`tenantId`, `sourcePaymentId`),
  ADD INDEX `CashLedgerEntry_tenantId_sourceTicketId_idx`(`tenantId`, `sourceTicketId`);
