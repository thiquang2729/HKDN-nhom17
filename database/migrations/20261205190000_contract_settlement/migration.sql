ALTER TABLE RoomReservation ADD COLUMN refundVnd DECIMAL(18,0) NULL, ADD COLUMN cancellationNote VARCHAR(500) NULL, ADD COLUMN refundEvidenceCode VARCHAR(64) NULL;
ALTER TABLE Contract ADD COLUMN depositPaidVnd DECIMAL(18,0) NULL;
CREATE TABLE ContractSettlement (
  id CHAR(36) NOT NULL,
  tenantId CHAR(36) NOT NULL,
  contractId CHAR(36) NOT NULL,
  depositPaidVnd DECIMAL(18,0) NOT NULL,
  finalChargesVnd DECIMAL(18,0) NOT NULL,
  refundVnd DECIMAL(18,0) NOT NULL,
  collectVnd DECIMAL(18,0) NOT NULL,
  evidenceCode VARCHAR(64) NOT NULL,
  note VARCHAR(500) NOT NULL,
  actorId CHAR(36) NOT NULL,
  confirmedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE INDEX ContractSettlement_contractId_key (contractId),
  INDEX ContractSettlement_tenantId_confirmedAt_idx (tenantId, confirmedAt)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
