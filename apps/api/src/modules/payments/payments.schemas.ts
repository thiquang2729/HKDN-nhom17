import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const recordPaymentSchema = z
  .object({
    idempotencyKey: z.string().trim().min(6).max(128),
    expectedVersion: z.number().int().min(1),
    paymentRequestId: uuid.optional(),
    channel: z.enum(['cash', 'bank_manual']),
    amountVnd: z.number().int().positive().max(1_000_000_000_000),
    receivedAt: z.string().datetime().optional(),
    reason: z.string().trim().min(3).max(500),
    externalReference: z.string().trim().max(120).optional(),
    evidenceCode: z.string().trim().min(2).max(64),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceFileId: uuid.optional(),
  })
  .strict();

export const resolveExcessSchema = z
  .object({
    note: z.string().trim().min(3).max(500),
    resolutionKind: z.enum(['refund', 'retain']).optional().default('refund'),
  })
  .strict();
