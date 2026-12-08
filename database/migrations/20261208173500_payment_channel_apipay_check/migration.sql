ALTER TABLE `Payment`
  DROP CHECK `Payment_amounts_check`,
  ADD CONSTRAINT `Payment_amounts_check` CHECK (
    `amountVnd` > 0
    AND `allocatedVnd` >= 0
    AND `excessVnd` >= 0
    AND `channel` IN ('cash', 'bank_manual', 'bank_apipay')
  );
