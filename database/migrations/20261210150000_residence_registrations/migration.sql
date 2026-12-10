-- CreateTable
CREATE TABLE `ResidenceRegistration` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `residentId` CHAR(36) NOT NULL,
    `registrationType` VARCHAR(32) NOT NULL DEFAULT 'temporary_residence',
    `status` VARCHAR(24) NOT NULL DEFAULT 'unregistered',
    `registeredOn` DATE NULL,
    `expiresOn` DATE NULL,
    `declarationCode` VARCHAR(64) NULL,
    `policeAuthority` VARCHAR(160) NULL,
    `reason` VARCHAR(160) NULL,
    `note` VARCHAR(500) NULL,
    `updatedById` CHAR(36) NULL,
    `updatedByName` VARCHAR(120) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ResidenceRegistration_residentId_key`(`residentId`),
    UNIQUE INDEX `ResidenceRegistration_residentId_tenantId_key`(`residentId`, `tenantId`),
    INDEX `ResidenceRegistration_tenantId_status_expiresOn_idx`(`tenantId`, `status`, `expiresOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ResidenceExportJob` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `templateVersion` VARCHAR(40) NOT NULL DEFAULT 'asm_v1',
    `filtersJson` TEXT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'queued',
    `rowCount` INTEGER NOT NULL DEFAULT 0,
    `fileId` CHAR(36) NULL,
    `outboxJobId` CHAR(36) NULL,
    `requestedById` CHAR(36) NOT NULL,
    `requestedByName` VARCHAR(120) NOT NULL,
    `errorMessage` VARCHAR(500) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ResidenceExportJob_tenantId_createdAt_idx`(`tenantId`, `createdAt`),
    INDEX `ResidenceExportJob_tenantId_status_idx`(`tenantId`, `status`),
    INDEX `ResidenceExportJob_fileId_idx`(`fileId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ResidenceRegistration` ADD CONSTRAINT `ResidenceRegistration_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResidenceRegistration` ADD CONSTRAINT `ResidenceRegistration_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResidenceExportJob` ADD CONSTRAINT `ResidenceExportJob_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResidenceExportJob` ADD CONSTRAINT `ResidenceExportJob_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Check constraints
ALTER TABLE `ResidenceRegistration` ADD CONSTRAINT `ResidenceRegistration_type_check` CHECK (`registrationType` IN ('temporary_residence', 'stay_notification'));
ALTER TABLE `ResidenceRegistration` ADD CONSTRAINT `ResidenceRegistration_status_check` CHECK (`status` IN ('unregistered', 'notified', 'registered', 'deregistered'));
ALTER TABLE `ResidenceExportJob` ADD CONSTRAINT `ResidenceExportJob_status_check` CHECK (`status` IN ('queued', 'processing', 'completed', 'failed'));
