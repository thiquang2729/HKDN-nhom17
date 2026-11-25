-- FR.05.1.1 & FR.05.2.1: Full ticket lifecycle (versioning/ETag, operational creation,
-- external contractor note, contract-linked unbilled surcharges, cancellation, and media attachments).

ALTER TABLE `Ticket`
  DROP FOREIGN KEY `Ticket_residentId_tenantId_fkey`;

ALTER TABLE `Ticket`
  MODIFY COLUMN `residentId` CHAR(36) NULL,
  ADD COLUMN `contractId` CHAR(36) NULL,
  ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `externalContractorNote` VARCHAR(500) NULL,
  ADD COLUMN `surchargeStatus` VARCHAR(20) NOT NULL DEFAULT 'none',
  ADD COLUMN `surchargeInvoiceId` CHAR(36) NULL,
  ADD COLUMN `reportedById` CHAR(36) NULL,
  ADD COLUMN `reportedByName` VARCHAR(120) NULL,
  ADD COLUMN `reportedByRole` VARCHAR(20) NULL,
  ADD COLUMN `cancelledReason` VARCHAR(500) NULL,
  ADD INDEX `Ticket_tenantId_contractId_surchargeStatus_idx`(`tenantId`, `contractId`, `surchargeStatus`),
  ADD CONSTRAINT `Ticket_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `Ticket_contractId_tenantId_fkey` FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `TicketAttachment` (
  `id` CHAR(36) NOT NULL,
  `ticketId` CHAR(36) NOT NULL,
  `mediaKind` VARCHAR(16) NOT NULL DEFAULT 'image',
  `evidenceCode` VARCHAR(64) NOT NULL,
  `fileName` VARCHAR(255) NOT NULL,
  `mimeType` VARCHAR(80) NOT NULL,
  `dataUrl` MEDIUMTEXT NULL,
  `byteSize` INTEGER NULL,
  `durationSeconds` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `TicketAttachment_ticketId_idx`(`ticketId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `TicketAttachment_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `Ticket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TicketAttachment_duration_check` CHECK (`durationSeconds` IS NULL OR (`durationSeconds` >= 0 AND `durationSeconds` <= 30))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
