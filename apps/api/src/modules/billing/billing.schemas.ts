import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const batchInvoiceSchema = z
  .object({
    billingPeriodId: uuid,
    contractIds: z.array(uuid).min(1).optional(),
  })
  .strict();

export const voidInvoiceSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, 'Vui lòng nêu lý do hủy hóa đơn (tối thiểu 3 ký tự).')
      .max(500),
  })
  .strict();

export const listInvoicesQuerySchema = z.object({
  billingPeriodId: uuid.optional(),
  roomId: uuid.optional(),
  contractId: uuid.optional(),
  status: z.enum(['issued', 'partially_paid', 'paid', 'overdue', 'void']).optional(),
  search: z.string().trim().max(120).optional(),
});
