CREATE TABLE RoomReservation (
  id CHAR(36) NOT NULL,
  tenantId CHAR(36) NOT NULL,
  roomId CHAR(36) NOT NULL,
  fullName VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  amountVnd DECIMAL(18,0) NOT NULL,
  receivedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expiresAt DATETIME(3) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  residentId CHAR(36) NULL,
  contractId CHAR(36) NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  INDEX RoomReservation_tenantId_status_expiresAt_idx (tenantId, status, expiresAt),
  INDEX RoomReservation_roomId_status_expiresAt_idx (roomId, status, expiresAt)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;