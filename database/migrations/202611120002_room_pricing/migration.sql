ALTER TABLE `Room`
  ADD COLUMN `rentAmountVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0,
  ADD COLUMN `requiredDepositVnd` DECIMAL(18, 0) NOT NULL DEFAULT 0;

UPDATE `Room` AS room
SET room.`rentAmountVnd` = COALESCE((
      SELECT contract.`rentAmountVnd` FROM `Contract` AS contract
      WHERE contract.`roomId` = room.`id` ORDER BY contract.`startsOn` DESC LIMIT 1
    ), 0),
    room.`requiredDepositVnd` = COALESCE((
      SELECT contract.`requiredDepositVnd` FROM `Contract` AS contract
      WHERE contract.`roomId` = room.`id` ORDER BY contract.`startsOn` DESC LIMIT 1
    ), 0);

ALTER TABLE `Room`
  ADD CONSTRAINT `Room_amounts_check`
  CHECK (`rentAmountVnd` >= 0 AND `requiredDepositVnd` >= 0);
