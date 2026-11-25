import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

const SAFE_ATTACHMENT_DATA_URL_REGEX =
  /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/;

export const noticeAttachmentInputSchema = z
  .object({
    evidenceCode: z.string().trim().min(1).max(64),
    fileName: z.string().trim().min(1).max(255),
    dataUrl: z
      .string()
      .max(7_000_000, 'Tệp đính kèm vượt quá giới hạn 5 MB.')
      .regex(
        SAFE_ATTACHMENT_DATA_URL_REGEX,
        'Chỉ chấp nhận tệp đính kèm ảnh (JPEG, PNG, WebP) hoặc PDF hợp lệ.',
      )
      .nullable()
      .optional(),
    byteSize: z
      .number()
      .int()
      .min(0)
      .max(5 * 1024 * 1024, 'Kích thước tệp vượt quá 5 MB.')
      .nullable()
      .optional(),
  })
  .strict();

const optionalIsoDateTime = z
  .string()
  .datetime({ offset: true, message: 'Định dạng ngày giờ không hợp lệ.' })
  .nullable()
  .optional();

export const createNoticeSchema = z
  .object({
    title: z.string().trim().min(3, 'Tiêu đề cần ít nhất 3 ký tự.').max(200),
    body: z.string().trim().min(5, 'Nội dung cần ít nhất 5 ký tự.').max(5000),
    importance: z.enum(['normal', 'emergency']).default('normal'),
    targetScope: z
      .enum(['all_residents', 'selected_residents', 'floor', 'rooms'])
      .default('all_residents'),
    targetFilter: z.string().trim().max(500).nullable().optional(),
    residentIds: z.array(uuid).max(500).default([]),
    attachments: z.array(noticeAttachmentInputSchema).max(10).default([]),
    publishImmediately: z.boolean().default(true),
    visibleFrom: optionalIsoDateTime,
    expiresAt: optionalIsoDateTime,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.targetScope === 'selected_residents' && val.residentIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['residentIds'],
        message: 'Vui lòng chọn ít nhất một cư dân nhận thông báo.',
      });
    }
    if (
      (val.targetScope === 'floor' || val.targetScope === 'rooms') &&
      (!val.targetFilter || val.targetFilter.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetFilter'],
        message: 'Vui lòng nhập phạm vi tầng hoặc phòng áp dụng.',
      });
    }
    if (val.visibleFrom && val.expiresAt) {
      if (Date.parse(val.expiresAt) <= Date.parse(val.visibleFrom)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expiresAt'],
          message: 'Thời điểm hết hạn phải sau thời điểm bắt đầu hiển thị.',
        });
      }
    }
  });

export const reviseNoticeSchema = z
  .object({
    title: z.string().trim().min(3, 'Tiêu đề cần ít nhất 3 ký tự.').max(200).optional(),
    body: z.string().trim().min(5, 'Nội dung cần ít nhất 5 ký tự.').max(5000).optional(),
    importance: z.enum(['normal', 'emergency']).optional(),
    targetScope: z
      .enum(['all_residents', 'selected_residents', 'floor', 'rooms'])
      .optional(),
    targetFilter: z.string().trim().max(500).nullable().optional(),
    residentIds: z.array(uuid).max(500).optional(),
    attachments: z.array(noticeAttachmentInputSchema).max(10).optional(),
    changeNote: z.string().trim().max(500).optional(),
    visibleFrom: optionalIsoDateTime,
    expiresAt: optionalIsoDateTime,
  })
  .strict()
  .refine(
    (v) =>
      v.title !== undefined ||
      v.body !== undefined ||
      v.importance !== undefined ||
      v.targetScope !== undefined ||
      v.targetFilter !== undefined ||
      v.residentIds !== undefined ||
      v.attachments !== undefined ||
      v.visibleFrom !== undefined ||
      v.expiresAt !== undefined,
    'Cần ít nhất một trường để cập nhật thông báo.',
  );

export const withdrawNoticeSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, 'Vui lòng nhập lý do thu hồi (ít nhất 3 ký tự).')
      .max(500),
  })
  .strict();

export const listNoticesQuerySchema = z.object({
  status: z.enum(['all', 'draft', 'published', 'withdrawn']).optional(),
  importance: z.enum(['all', 'normal', 'emergency']).optional(),
  search: z.string().trim().max(120).optional(),
});
