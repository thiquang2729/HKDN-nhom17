-- Add single-property settings fields to Organization (FR.09.2.1 / A01)
ALTER TABLE `Organization`
  ADD COLUMN `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  ADD COLUMN `billingCloseDay` INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN `dueDays` INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD CONSTRAINT `Organization_billingCloseDay_check` CHECK (`billingCloseDay` >= 1 AND `billingCloseDay` <= 28),
  ADD CONSTRAINT `Organization_dueDays_check` CHECK (`dueDays` >= 0 AND `dueDays` <= 60);

-- Create Floor table scoped to Organization (single property)
CREATE TABLE `Floor` (
  `id` CHAR(36) NOT NULL,
  `tenantId` CHAR(36) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `sortOrder` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `Floor_tenantId_sortOrder_idx`(`tenantId`, `sortOrder`),
  UNIQUE INDEX `Floor_tenantId_sortOrder_key`(`tenantId`, `sortOrder`),
  UNIQUE INDEX `Floor_tenantId_name_key`(`tenantId`, `name`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Floor`
  ADD CONSTRAINT `Floor_tenantId_fkey`
  FOREIGN KEY (`tenantId`) REFERENCES `Organization`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
