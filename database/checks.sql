ALTER TABLE `Contract` ADD CONSTRAINT `Contract_dates_check` CHECK (`endsOn` > `startsOn`);
ALTER TABLE `Contract` ADD CONSTRAINT `Contract_amounts_check` CHECK (`rentAmountVnd` >= 0 AND `requiredDepositVnd` >= 0);
ALTER TABLE `Room` ADD CONSTRAINT `Room_capacity_check` CHECK (`capacity` BETWEEN 1 AND 100);
ALTER TABLE `Room` ADD CONSTRAINT `Room_floor_check` CHECK (`floor` BETWEEN 0 AND 100);
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_role_check` CHECK (`role` IN ('landlord','manager','accountant','technician','security','staff','resident'));
