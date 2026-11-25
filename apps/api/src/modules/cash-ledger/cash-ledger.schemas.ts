import { z } from 'zod';

const evidenceDataUrlSchema = z
  .string()
  .max(7_000_000, 'Chứng từ đính kèm vượt quá giới hạn 5 MB.')
  .regex(/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/);

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày YYYY-MM-DD');

export const listCashLedgerQuerySchema = z.object({
  direction: z.enum(['all', 'in', 'out', 'income', 'expense']).optional(),
  source: z.enum(['all', 'manual', 'payment', 'ticket', 'adjustment']).optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
  search: z.string().trim().max(100).optional(),
});

export const createCashEntrySchema = z
  .object({
    direction: z.enum(['in', 'out', 'income', 'expense']),
    category: z.string().trim().min(2).max(80),
    description: z.string().trim().min(2).max(255),
    detail: z.string().trim().max(500).optional(),
    amountVnd: z.number().int().positive().max(1_000_000_000_000),
    occurredAt: z.string().datetime().optional(),
    channelLabel: z.string().trim().min(2).max(60).optional(),
    evidenceCode: z.string().trim().min(2).max(64),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: evidenceDataUrlSchema.optional(),
  })
  .strict();

export const adjustCashEntrySchema = z
  .object({
    amountVnd: z.number().int().positive().max(1_000_000_000_000).optional(),
    reason: z.string().trim().min(3).max(500),
    occurredAt: z.string().datetime().optional(),
    channelLabel: z.string().trim().min(2).max(60).optional(),
    evidenceCode: z.string().trim().min(2).max(64).optional(),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: evidenceDataUrlSchema.optional(),
  })
  .strict();
