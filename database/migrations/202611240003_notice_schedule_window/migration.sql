-- Add optional display schedule window (visibleFrom) and auto-withdraw expiration (expiresAt) on Notice

ALTER TABLE `Notice`
  ADD COLUMN `visibleFrom` DATETIME(3) NULL,
  ADD COLUMN `expiresAt` DATETIME(3) NULL;

CREATE INDEX `Notice_tenantId_status_expiresAt_idx` ON `Notice`(`tenantId`, `status`, `expiresAt`);
