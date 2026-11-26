import { z } from 'zod';
import { uuid } from '../../portal/validation.js';
import { validateReadingPurpose } from './utilities.domain.js';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có định dạng YYYY-MM-DD.');

export const evidenceImageDataUrlSchema = z
  .string()
  .min(32, 'Ảnh đồng hồ không hợp lệ.')
  .max(1_500_000, 'Ảnh đồng hồ vượt quá dung lượng cho phép (~1 MB sau nén).')
  .regex(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
    'Ảnh đồng hồ phải có định dạng JPEG, PNG hoặc WebP.',
  );

export const createBillingPeriodSchema = z
  .object({
    code: z.string().trim().min(2, 'Mã kỳ tối thiểu 2 ký tự.').max(32),
    label: z.string().trim().min(2, 'Tên kỳ tối thiểu 2 ký tự.').max(160),
    startsOn: isoDate,
    endsOn: isoDate,
    dueOn: isoDate,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.endsOn < val.startsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endsOn'],
        message: 'Ngày kết thúc kỳ phải lớn hơn hoặc bằng ngày bắt đầu.',
      });
    }
    if (val.dueOn < val.startsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dueOn'],
        message: 'Hạn thanh toán phải lớn hơn hoặc bằng ngày bắt đầu kỳ.',
      });
    }
  });

export const createMeterReadingSchema = z
  .object({
    roomId: uuid,
    billingPeriodId: uuid.optional(),
    contractId: uuid.optional(),
    previousReadingId: uuid.optional(),
    utility: z.enum(['electricity', 'water']),
    purpose: z.enum(['period_close', 'move_out']).default('period_close'),
    previousValue: z.number().min(0).max(999_999_999).optional(),
    currentValue: z.number().min(0).max(999_999_999),
    readAt: z.string().datetime({ offset: true }).optional(),
    evidenceCode: z.string().trim().min(2, 'Mã chứng từ ảnh tối thiểu 2 ký tự.').max(64),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: evidenceImageDataUrlSchema,
    auditNote: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const purposeError = validateReadingPurpose(val.purpose, val.billingPeriodId, val.contractId);
    if (purposeError) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [val.purpose === 'period_close' ? 'billingPeriodId' : 'contractId'],
        message: purposeError,
      });
    }
  });

export const updateMeterReadingSchema = z
  .object({
    previousValue: z.number().min(0).max(999_999_999).optional(),
    currentValue: z.number().min(0).max(999_999_999),
    readAt: z.string().datetime({ offset: true }).optional(),
    evidenceCode: z.string().trim().min(2).max(64).optional(),
    evidenceFileName: z.string().trim().max(255).optional(),
    evidenceDataUrl: evidenceImageDataUrlSchema.optional(),
    auditNote: z
      .string()
      .trim()
      .min(3, 'Bắt buộc nhập lý do điều chỉnh chỉ số (tối thiểu 3 ký tự).')
      .max(500),
  })
  .strict();

const optionalQueryUuid = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  uuid.optional(),
);

export const listMeterReadingsQuerySchema = z.object({
  roomId: optionalQueryUuid,
  billingPeriodId: optionalQueryUuid,
  contractId: optionalQueryUuid,
  utility: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.enum(['electricity', 'water']).optional(),
  ),
  purpose: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.enum(['period_close', 'move_out']).optional(),
  ),
  locked: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.enum(['true', 'false']).optional(),
  ),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(100),
});
