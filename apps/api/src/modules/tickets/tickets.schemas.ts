import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

export const createResidentTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(2000),
    category: z.string().trim().min(2).max(60),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
    evidenceDataUrl: z
      .string()
      .max(1_500_000)
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
      .optional(),
  })
  .strict();

export const updateTicketSchema = z
  .object({
    status: z.enum(['new', 'assigned', 'in_progress', 'awaiting_acceptance']).optional(),
    assigneeId: uuid.nullable().optional(),
    costVnd: z.number().int().min(0).max(1_000_000_000).optional(),
    costAllocation: z.enum(['none', 'expense', 'surcharge']).optional(),
    workLogNote: z.string().trim().min(2).max(500).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật.');

export const residentTicketAcceptanceSchema = z
  .object({
    decision: z.enum(['completed', 'reopened']),
    rating: z.number().int().min(1).max(5).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
