import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const listDebtsQuerySchema = z.object({
  status: z.enum(['overdue', 'partially_paid', 'issued']).optional(),
  overdueOnly: z.enum(['true', 'false']).optional(),
  roomId: uuid.optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const createDebtReminderSchema = z
  .object({
    invoiceId: uuid.optional(),
    invoiceIds: z.array(uuid).min(1).max(100).optional(),
    scope: z.enum(['overdue', 'all_unpaid']).optional(),
    channel: z.enum(['in_app', 'email']).default('in_app'),
    reason: z.string().trim().min(3, 'Lý do gửi nhắc nợ cần tối thiểu 3 ký tự.').max(500),
  })
  .strict()
  .refine(
    (data) => Boolean(data.invoiceId || (data.invoiceIds && data.invoiceIds.length > 0) || data.scope),
    {
      message: 'Cần chỉ định hóa đơn cụ thể (invoiceId/invoiceIds) hoặc phạm vi nhắc nợ (scope).',
    },
  );

export const listRemindersQuerySchema = z.object({
  invoiceId: uuid.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const listPaymentExceptionsQuerySchema = z.object({
  resolved: z.enum(['true', 'false', 'all']).default('false'),
});
