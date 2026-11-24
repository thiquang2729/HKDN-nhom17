import { z } from 'zod';

export const createNoticeSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    body: z.string().trim().min(5).max(5000),
    targetScope: z.enum(['all_residents', 'floor', 'rooms']).default('all_residents'),
    targetFilter: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const reviseNoticeSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    body: z.string().trim().min(5).max(5000).optional(),
    targetScope: z.enum(['all_residents', 'floor', 'rooms']).optional(),
    targetFilter: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật thông báo.');
