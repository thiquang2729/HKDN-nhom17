-- CreateTable: ContractParticipant (FR.00.2.2 — thành viên ở cùng & người đại diện thanh toán)
CREATE TABLE `ContractParticipant` (
    `id` CHAR(36) NOT NULL,
    `tenantId` CHAR(36) NOT NULL,
    `contractId` CHAR(36) NOT NULL,
    `residentId` CHAR(36) NOT NULL,
    `isPrimaryPayer` BOOLEAN NOT NULL DEFAULT false,
    `joinedOn` DATE NOT NULL,
    `leftOn` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ContractParticipant_tenantId_contractId_idx`(`tenantId`, `contractId`),
    INDEX `ContractParticipant_tenantId_residentId_idx`(`tenantId`, `residentId`),
    UNIQUE INDEX `ContractParticipant_contractId_residentId_key`(`contractId`, `residentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Backfill existing contracts so each contract's residentId is recorded as primary payer
INSERT INTO `ContractParticipant` (`id`, `tenantId`, `contractId`, `residentId`, `isPrimaryPayer`, `joinedOn`, `createdAt`)
SELECT UUID(), `tenantId`, `id`, `residentId`, true, `startsOn`, CURRENT_TIMESTAMP(3)
FROM `Contract`;

-- Foreign keys for ContractParticipant
ALTER TABLE `ContractParticipant`
    ADD CONSTRAINT `ContractParticipant_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `ContractParticipant_contractId_tenantId_fkey` FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `ContractParticipant_residentId_tenantId_fkey` FOREIGN KEY (`residentId`, `tenantId`) REFERENCES `Resident`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Foreign keys for RoomReservation
ALTER TABLE `RoomReservation`
    ADD CONSTRAINT `RoomReservation_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `RoomReservation_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Foreign keys for ContractSettlement
CREATE UNIQUE INDEX `ContractSettlement_contractId_tenantId_key` ON `ContractSettlement`(`contractId`, `tenantId`);
ALTER TABLE `ContractSettlement`
    ADD CONSTRAINT `ContractSettlement_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `ContractSettlement_contractId_tenantId_fkey` FOREIGN KEY (`contractId`, `tenantId`) REFERENCES `Contract`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Foreign keys & index for PaymentRequest.evidenceFileId
CREATE INDEX `PaymentRequest_evidenceFileId_idx` ON `PaymentRequest`(`evidenceFileId`);
ALTER TABLE `PaymentRequest`
    ADD CONSTRAINT `PaymentRequest_evidenceFileId_fkey` FOREIGN KEY (`evidenceFileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys & index for RoomChatMessage
CREATE INDEX `RoomChatMessage_fileId_idx` ON `RoomChatMessage`(`fileId`);
ALTER TABLE `RoomChatMessage`
    ADD CONSTRAINT `RoomChatMessage_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `RoomChatMessage_roomId_tenantId_fkey` FOREIGN KEY (`roomId`, `tenantId`) REFERENCES `Room`(`id`, `tenantId`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `RoomChatMessage_senderUserId_fkey` FOREIGN KEY (`senderUserId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `RoomChatMessage_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `FileObject`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
