-- FR.06.1.1 & FR.06.2.1: Full notice lifecycle (draft/published/withdrawn),
-- importance (normal/emergency), targeted recipients, attachments, and revision history.

ALTER TABLE `Notice`
  ADD COLUMN `importance` VARCHAR(20) NOT NULL DEFAULT 'normal',
  ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `withdrawnById` CHAR(36) NULL,
  ADD COLUMN `withdrawnByName` VARCHAR(120) NULL,
  ADD COLUMN `withdrawalReason` VARCHAR(500) NULL,
  MODIFY COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'draft',
  MODIFY COLUMN `publishedAt` DATETIME(3) NULL;

CREATE TABLE `NoticeRecipient` (
  `id` CHAR(36) NOT NULL,
  `noticeId` CHAR(36) NOT NULL,
  `residentId` CHAR(36) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `NoticeRecipient_noticeId_residentId_key`(`noticeId`, `residentId`),
  INDEX `NoticeRecipient_residentId_idx`(`residentId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `NoticeRecipient_noticeId_fkey` FOREIGN KEY (`noticeId`) REFERENCES `Notice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `NoticeRecipient_residentId_fkey` FOREIGN KEY (`residentId`) REFERENCES `Resident`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NoticeAttachment` (
  `id` CHAR(36) NOT NULL,
  `noticeId` CHAR(36) NOT NULL,
  `evidenceCode` VARCHAR(64) NOT NULL,
  `fileName` VARCHAR(255) NOT NULL,
  `dataUrl` MEDIUMTEXT NULL,
  `byteSize` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `NoticeAttachment_noticeId_idx`(`noticeId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `NoticeAttachment_noticeId_fkey` FOREIGN KEY (`noticeId`) REFERENCES `Notice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NoticeRevision` (
  `id` CHAR(36) NOT NULL,
  `noticeId` CHAR(36) NOT NULL,
  `version` INTEGER NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `body` TEXT NOT NULL,
  `importance` VARCHAR(20) NOT NULL,
  `targetScope` VARCHAR(30) NOT NULL,
  `changeNote` VARCHAR(500) NOT NULL,
  `actorId` CHAR(36) NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `occurredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `NoticeRevision_noticeId_version_key`(`noticeId`, `version`),
  INDEX `NoticeRevision_noticeId_occurredAt_idx`(`noticeId`, `occurredAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `NoticeRevision_noticeId_fkey` FOREIGN KEY (`noticeId`) REFERENCES `Notice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
