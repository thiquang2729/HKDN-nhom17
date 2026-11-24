import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const batchInvoiceSchema = z
  .object({
    billingPeriodId: uuid,
    contractIds: z.array(uuid).min(1).optional(),
  })
  .strict();
