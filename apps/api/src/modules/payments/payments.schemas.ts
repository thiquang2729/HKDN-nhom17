import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const recordPaymentSchema = z
  .object({
    idempotencyKey: z.string().trim().min(6).max(128),
    expectedVersion: z.number().int().min(1),
    channel: z.enum(['cash', 'bank_manual']),
    amountVnd: z.number().int().positive().max(1_000_000_000_000),
    receivedAt: z.string().datetime().optional(),
    reason: z.string().trim().min(3).max(500),
    externalReference: z.string().trim().max(120).optional(),
    evidenceCode: z.string().trim().min(2).max(64),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: z
      .string()
      .max(1_500_000)
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
      .optional(),
  })
  .strict();

export const resolveExcessSchema = z
  .object({
    note: z.string().trim().min(3).max(500),
  })
  .strict();

export const createDebtReminderSchema = z
  .object({
    invoiceId: uuid,
    channel: z.enum(['in_app', 'email']).default('in_app'),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const createCashEntrySchema = z
  .object({
    direction: z.enum(['in', 'out']),
    category: z.string().trim().min(2).max(80),
    description: z.string().trim().min(2).max(255),
    detail: z.string().trim().max(500).optional(),
    amountVnd: z.number().int().positive().max(1_000_000_000_000),
    occurredAt: z.string().datetime().optional(),
    channelLabel: z.string().trim().min(2).max(60),
    evidenceCode: z.string().trim().min(2).max(64),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: z
      .string()
      .max(1_500_000)
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
      .optional(),
  })
  .strict();
