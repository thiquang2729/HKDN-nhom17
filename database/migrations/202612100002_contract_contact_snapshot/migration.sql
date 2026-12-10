ALTER TABLE `Contract`
  ADD COLUMN `residentEmailSnapshot` VARCHAR(254) NULL,
  ADD COLUMN `residentPhoneSnapshot` VARCHAR(24) NULL;

UPDATE `Contract` AS c
JOIN `Resident` AS r ON r.id = c.residentId AND r.tenantId = c.tenantId
JOIN `User` AS u ON u.id = r.userId
SET c.residentEmailSnapshot = u.email,
    c.residentPhoneSnapshot = u.phone
WHERE c.status = 'terminated' AND u.status <> 'deleted';

UPDATE `Contract` AS c
JOIN `Resident` AS r ON r.id = c.residentId AND r.tenantId = c.tenantId
JOIN `User` AS u ON u.id = r.userId
SET c.residentPhoneSnapshot = (
  SELECT hold.phone
  FROM `RoomReservation` AS hold
  WHERE hold.tenantId = c.tenantId AND hold.contractId = c.id
  ORDER BY hold.receivedAt DESC, hold.id DESC
  LIMIT 1
)
WHERE c.status = 'terminated' AND u.status = 'deleted';
