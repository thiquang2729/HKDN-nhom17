ALTER TABLE Organization ADD COLUMN paymentBankName VARCHAR(120) NULL, ADD COLUMN paymentAccountNumber VARCHAR(40) NULL, ADD COLUMN paymentAccountName VARCHAR(160) NULL;
CREATE TABLE PaymentRequest (
 id CHAR(36) NOT NULL,
 tenantId CHAR(36) NOT NULL,
 invoiceId CHAR(36) NOT NULL,
 amountVnd DECIMAL(18,0) NOT NULL,
 channel VARCHAR(24) NOT NULL,
 externalReference VARCHAR(120) NULL,
 evidenceFileId CHAR(36) NULL,
 status VARCHAR(24) NOT NULL DEFAULT 'pending',
 decisionNote VARCHAR(500) NULL,
 decidedById CHAR(36) NULL,
 decidedAt DATETIME(3) NULL,
 paymentId CHAR(36) NULL,
 createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY(id),
 UNIQUE INDEX PaymentRequest_paymentId_key(paymentId),
 INDEX PaymentRequest_tenantId_status_createdAt_idx(tenantId,status,createdAt),
 INDEX PaymentRequest_invoiceId_status_idx(invoiceId,status),
 CONSTRAINT PaymentRequest_invoiceId_tenantId_fkey FOREIGN KEY(invoiceId,tenantId) REFERENCES Invoice(id,tenantId) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
