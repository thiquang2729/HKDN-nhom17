-- H6: Composite key on ServiceItem + ContractService registration table per contract
ALTER TABLE `ServiceItem`
  ADD UNIQUE INDEX `ServiceItem_id_tenantId_key`(`id`, `tenantId`);

CREATE TABLE `ContractService` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `contractId` CHAR(36) NOT NULL,
  `serviceId` CHAR(36) NOT NULL,
  `quantity` INTEGER NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `ContractService_contractId_serviceId_key`(`contractId`, `serviceId`),
  INDEX `ContractService_tenantId_contractId_idx`(`tenantId`, `contractId`),
  INDEX `ContractService_tenantId_serviceId_idx`(`tenantId`, `serviceId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ContractService_quantity_chk` CHECK (`quantity` >= 1),
  CONSTRAINT `ContractService_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ContractService_contractId_tenantId_fkey`
    FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ContractService_serviceId_tenantId_fkey`
    FOREIGN KEY (`serviceId`, `tenantId`) REFERENCES `ServiceItem`(`id`, `tenantId`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- H9: Track last editor & timestamp when correcting unlocked meter readings
ALTER TABLE `MeterReading`
  ADD COLUMN `updatedById` CHAR(36) NULL,
  ADD COLUMN `updatedByName` VARCHAR(120) NULL,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- H10: Normalize blank externalReference to NULL and enforce per-tenant uniqueness
UPDATE `Payment`
SET `externalReference` = NULL
WHERE `externalReference` IS NOT NULL AND TRIM(`externalReference`) = '';

ALTER TABLE `Payment`
  ADD UNIQUE INDEX `Payment_tenantId_externalReference_key`(`tenantId`, `externalReference`);

-- H10 & H15: Prevent duplicate automatic ledger postings per Payment/Ticket while supporting append-only ticket cost adjustments
ALTER TABLE `CashLedgerEntry`
  ADD COLUMN `sourceTicketSeq` INTEGER NULL;

UPDATE `CashLedgerEntry`
SET `sourceTicketSeq` = 1
WHERE `sourceTicketId` IS NOT NULL AND `adjustedFromId` IS NULL;

ALTER TABLE `CashLedgerEntry`
  ADD UNIQUE INDEX `CashLedgerEntry_tenantId_sourcePaymentId_direction_key`(`tenantId`, `sourcePaymentId`, `direction`),
  ADD UNIQUE INDEX `CashLedgerEntry_tenantId_sourceTicketId_sourceTicketSeq_key`(`tenantId`, `sourceTicketId`, `sourceTicketSeq`);
