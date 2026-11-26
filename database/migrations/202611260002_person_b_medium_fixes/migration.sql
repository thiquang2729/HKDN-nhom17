-- Person B Medium fixes (M3, M11):
-- 1. Optimistic concurrency version columns for ServiceItem, ServiceRate, Notice
-- 2. Historical recipient snapshot columns on NoticeRecipient + recipientSnapshotted flag on Notice
-- 3. Per-revision read tracking column readRevision on NoticeRead

ALTER TABLE `ServiceItem`
  ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `ServiceRate`
  ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `Notice`
  ADD COLUMN `lockVersion` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `recipientSnapshotted` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `NoticeRecipient`
  ADD COLUMN `userId` CHAR(36) NULL,
  ADD COLUMN `residentName` VARCHAR(120) NULL,
  ADD COLUMN `roomCode` VARCHAR(40) NULL,
  ADD COLUMN `floor` INTEGER NULL;

ALTER TABLE `NoticeRead`
  ADD COLUMN `readRevision` INTEGER NOT NULL DEFAULT 1;
