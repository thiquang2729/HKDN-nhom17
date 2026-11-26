-- Cloudflare R2 Object Storage: central FileObject metadata table
-- Replaces legacy Base64 *DataUrl / dataUrl columns across 7 tables.

CREATE TABLE `FileObject` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NULL,
    `uploadedById` CHAR(36) NOT NULL,
    `purpose` VARCHAR(40) NOT NULL,
    `storageProvider` VARCHAR(24) NOT NULL DEFAULT 'r2',
    `bucket` VARCHAR(120) NOT NULL,
    `objectKey` VARCHAR(512) NOT NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `mediaKind` VARCHAR(16) NOT NULL DEFAULT 'image',
    `byteSize` INTEGER NOT NULL,
    `checksumSha256` CHAR(64) NOT NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'available',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `FileObject_objectKey_key`(`objectKey`),
    INDEX `FileObject_tenantId_purpose_createdAt_idx`(`tenantId`, `purpose`, `createdAt`),
    INDEX `FileObject_uploadedById_createdAt_idx`(`uploadedById`, `createdAt`),
    INDEX `FileObject_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `FileObject`
    ADD CONSTRAINT `FileObject_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `FileObject`
    ADD CONSTRAINT `FileObject_uploadedById_fkey`
    FOREIGN KEY (`uploadedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 1. User.avatarDataUrl -> User.avatarFileId
ALTER TABLE `User`
    DROP COLUMN `avatarDataUrl`,
    ADD COLUMN `avatarFileId` CHAR(36) NULL,
    ADD INDEX `User_avatarFileId_idx`(`avatarFileId`),
    ADD CONSTRAINT `User_avatarFileId_fkey`
        FOREIGN KEY (`avatarFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. MeterReading.evidenceDataUrl -> MeterReading.evidenceFileId
ALTER TABLE `MeterReading`
    DROP COLUMN `evidenceDataUrl`,
    ADD COLUMN `evidenceFileId` CHAR(36) NULL,
    ADD INDEX `MeterReading_evidenceFileId_idx`(`evidenceFileId`),
    ADD CONSTRAINT `MeterReading_evidenceFileId_fkey`
        FOREIGN KEY (`evidenceFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Payment.evidenceDataUrl -> Payment.evidenceFileId
ALTER TABLE `Payment`
    DROP COLUMN `evidenceDataUrl`,
    ADD COLUMN `evidenceFileId` CHAR(36) NULL,
    ADD INDEX `Payment_evidenceFileId_idx`(`evidenceFileId`),
    ADD CONSTRAINT `Payment_evidenceFileId_fkey`
        FOREIGN KEY (`evidenceFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. CashLedgerEntry.evidenceDataUrl -> CashLedgerEntry.evidenceFileId
ALTER TABLE `CashLedgerEntry`
    DROP COLUMN `evidenceDataUrl`,
    ADD COLUMN `evidenceFileId` CHAR(36) NULL,
    ADD INDEX `CashLedgerEntry_evidenceFileId_idx`(`evidenceFileId`),
    ADD CONSTRAINT `CashLedgerEntry_evidenceFileId_fkey`
        FOREIGN KEY (`evidenceFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Ticket.evidenceDataUrl -> Ticket.evidenceFileId
ALTER TABLE `Ticket`
    DROP COLUMN `evidenceDataUrl`,
    ADD COLUMN `evidenceFileId` CHAR(36) NULL,
    ADD INDEX `Ticket_evidenceFileId_idx`(`evidenceFileId`),
    ADD CONSTRAINT `Ticket_evidenceFileId_fkey`
        FOREIGN KEY (`evidenceFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. TicketAttachment.dataUrl -> TicketAttachment.fileId
ALTER TABLE `TicketAttachment`
    DROP COLUMN `dataUrl`,
    ADD COLUMN `fileId` CHAR(36) NULL,
    ADD INDEX `TicketAttachment_fileId_idx`(`fileId`),
    ADD CONSTRAINT `TicketAttachment_fileId_fkey`
        FOREIGN KEY (`fileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. NoticeAttachment.dataUrl -> NoticeAttachment.fileId
ALTER TABLE `NoticeAttachment`
    DROP COLUMN `dataUrl`,
    ADD COLUMN `fileId` CHAR(36) NULL,
    ADD INDEX `NoticeAttachment_fileId_idx`(`fileId`),
    ADD CONSTRAINT `NoticeAttachment_fileId_fkey`
        FOREIGN KEY (`fileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
