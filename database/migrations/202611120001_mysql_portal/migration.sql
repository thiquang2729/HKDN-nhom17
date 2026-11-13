-- CreateTable
CREATE TABLE `User` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(24) NULL,
    `avatarDataUrl` MEDIUMTEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'active',
    `emailVerifiedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_email_key`(`email`),
    UNIQUE INDEX `User_phone_key`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Organization` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `address` VARCHAR(500) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Membership` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `role` VARCHAR(32) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'active',

    UNIQUE INDEX `Membership_tenantId_userId_key`(`tenantId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Room` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `code` VARCHAR(32) NOT NULL,
    `floor` INTEGER NOT NULL,
    `roomType` VARCHAR(80) NOT NULL,
    `areaSqm` DECIMAL(10, 2) NULL,
    `capacity` INTEGER NOT NULL DEFAULT 1,
    `operationalStatus` VARCHAR(20) NOT NULL DEFAULT 'available',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Room_tenantId_code_key`(`tenantId`, `code`),
    UNIQUE INDEX `Room_id_tenantId_key`(`id`, `tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Resident` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `nationalIdEncrypted` TEXT NOT NULL,
    `nationalIdHash` CHAR(64) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'active',

    UNIQUE INDEX `Resident_tenantId_userId_key`(`tenantId`, `userId`),
    UNIQUE INDEX `Resident_tenantId_nationalIdHash_key`(`tenantId`, `nationalIdHash`),
    UNIQUE INDEX `Resident_id_tenantId_key`(`id`, `tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Contract` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `roomId` CHAR(36) NOT NULL,
    `residentId` CHAR(36) NOT NULL,
    `startsOn` DATE NOT NULL,
    `endsOn` DATE NOT NULL,
    `rentAmountVnd` DECIMAL(18, 0) NOT NULL,
    `requiredDepositVnd` DECIMAL(18, 0) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'active',

    INDEX `Contract_roomId_status_idx`(`roomId`, `status`),
    INDEX `Contract_residentId_status_idx`(`residentId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Session` (
    `id` CHAR(36) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `refreshHash` CHAR(64) NOT NULL,
    `accessExpiresAt` DATETIME(3) NOT NULL,
    `userId` CHAR(36) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Session_tokenHash_key`(`tokenHash`),
    UNIQUE INDEX `Session_refreshHash_key`(`refreshHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Registration` (
    `id` CHAR(36) NOT NULL,
    `contextHash` CHAR(64) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `organizationName` VARCHAR(160) NOT NULL,
    `facilityAddress` VARCHAR(500) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `codeHash` CHAR(64) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NOT NULL,
    `consumed` BOOLEAN NOT NULL DEFAULT false,
    `delivery` VARCHAR(20) NOT NULL DEFAULT 'queued',
    `lastSentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Registration_contextHash_key`(`contextHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditEvent` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NULL,
    `actorId` CHAR(36) NULL,
    `action` VARCHAR(80) NOT NULL,
    `targetId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditEvent_tenantId_createdAt_idx`(`tenantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Room` ADD CONSTRAINT `Room_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Resident` ADD CONSTRAINT `Resident_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Resident` ADD CONSTRAINT `Resident_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contract` ADD CONSTRAINT `Contract_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contract` ADD CONSTRAINT `Contract_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Session` ADD CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Contract` ADD CONSTRAINT `Contract_dates_check` CHECK (`endsOn` > `startsOn`);
ALTER TABLE `Contract` ADD CONSTRAINT `Contract_amounts_check` CHECK (`rentAmountVnd` >= 0 AND `requiredDepositVnd` >= 0);
ALTER TABLE `Room` ADD CONSTRAINT `Room_capacity_check` CHECK (`capacity` BETWEEN 1 AND 100);
ALTER TABLE `Room` ADD CONSTRAINT `Room_floor_check` CHECK (`floor` BETWEEN 0 AND 100);
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_role_check` CHECK (`role` IN ('landlord','manager','accountant','technician','security','staff','resident'));
