import { z } from 'zod';
import { uuid } from '../../portal/validation.js';
import {
  OPERATOR_TARGET_STATUSES,
  TICKET_COST_ALLOCATIONS,
  TICKET_MEDIA_LIMITS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from './tickets.domain.js';

const imageDataUrlSchema = z
  .string()
  .max(TICKET_MEDIA_LIMITS.maxImageDataUrlChars)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/);

const mediaDataUrlSchema = z
  .string()
  .max(TICKET_MEDIA_LIMITS.maxVideoDataUrlChars)
  .regex(/^data:(image\/(jpeg|png|webp)|video\/(mp4|webm));base64,[A-Za-z0-9+/]+={0,2}$/);

export const ticketAttachmentInputSchema = z
  .object({
    mediaKind: z.enum(['image', 'video']).default('image'),
    evidenceCode: z.string().trim().min(2).max(64),
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
    dataUrl: mediaDataUrlSchema.optional(),
    byteSize: z.number().int().min(1).max(20_000_000).optional(),
    durationSeconds: z
      .number()
      .int()
      .min(0)
      .max(TICKET_MEDIA_LIMITS.maxVideoDurationSeconds)
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.mediaKind === 'image' && !val.mimeType.startsWith('image/')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mimeType'],
        message: 'Định dạng MIME không khớp với loại tệp ảnh.',
      });
    }
    if (val.mediaKind === 'video') {
      if (!val.mimeType.startsWith('video/')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mimeType'],
          message: 'Định dạng MIME không khớp với loại tệp video.',
        });
      }
      if (val.durationSeconds === undefined || val.durationSeconds === null || val.durationSeconds <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['durationSeconds'],
          message: 'Video đính kèm bắt buộc khai báo thời lượng hợp lệ (1–30 giây).',
        });
      }
    }
  });

export const listTicketsQuerySchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  roomId: uuid.optional(),
  assigneeId: uuid.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createResidentTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(2000),
    category: z.string().trim().min(2).max(60),
    priority: z.enum(TICKET_PRIORITIES).default('normal'),
    evidenceDataUrl: imageDataUrlSchema.optional(),
    attachments: z.array(ticketAttachmentInputSchema).max(6).optional(),
  })
  .strict();

export const createAdminTicketSchema = z
  .object({
    roomId: uuid,
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(2000),
    category: z.string().trim().min(2).max(60),
    priority: z.enum(TICKET_PRIORITIES).default('normal'),
    assigneeId: uuid.nullable().optional(),
    externalContractorNote: z.string().trim().max(500).nullable().optional(),
    evidenceDataUrl: imageDataUrlSchema.optional(),
    attachments: z.array(ticketAttachmentInputSchema).max(6).optional(),
  })
  .strict();

export const updateTicketSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    status: z.enum(OPERATOR_TARGET_STATUSES).optional(),
    assigneeId: uuid.nullable().optional(),
    externalContractorNote: z.string().trim().max(500).nullable().optional(),
    costVnd: z.number().int().min(0).max(1_000_000_000).optional(),
    costAllocation: z.enum(TICKET_COST_ALLOCATIONS).optional(),
    workLogNote: z.string().trim().min(2).max(500).optional(),
    cancelledReason: z.string().trim().min(3).max(500).optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.status !== undefined ||
      v.assigneeId !== undefined ||
      v.externalContractorNote !== undefined ||
      v.costVnd !== undefined ||
      v.costAllocation !== undefined ||
      v.workLogNote !== undefined ||
      v.cancelledReason !== undefined,
    'Cần ít nhất một trường để cập nhật.',
  )
  .superRefine((val, ctx) => {
    if (val.status === 'cancelled' && (!val.cancelledReason || val.cancelledReason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cancelledReason'],
        message: 'Vui lòng nhập lý do hủy yêu cầu (tối thiểu 3 ký tự).',
      });
    }
  });

export const addWorkLogSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    note: z.string().trim().min(2).max(500),
    action: z.enum(['note', 'contractor_update', 'progress']).default('note'),
  })
  .strict();

export const recordTicketCostSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    costAllocation: z.enum(TICKET_COST_ALLOCATIONS),
    costVnd: z.number().int().min(0).max(1_000_000_000),
    note: z.string().trim().min(2).max(500).optional(),
  })
  .strict();

export const residentTicketAcceptanceSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    decision: z.enum(['completed', 'reopened']),
    rating: z.number().int().min(1).max(5).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.decision === 'reopened') {
      if (val.rating !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rating'],
          message: 'Không chấm điểm sao khi yêu cầu xử lý lại.',
        });
      }
      if (!val.note || val.note.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['note'],
          message: 'Vui lòng mô tả lý do cần xử lý lại (tối thiểu 3 ký tự).',
        });
      }
    }
  });
