import { z } from 'zod';

export const ALLOWED_TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'UTC',
] as const;

export const updatePropertySettingsSchema = z
  .object({
    name: z.string().trim().min(2, 'Tên cơ sở cần ít nhất 2 ký tự.').max(160),
    address: z.string().trim().min(3, 'Địa chỉ cơ sở cần ít nhất 3 ký tự.').max(500),
    timezone: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .refine(
        (value) => (ALLOWED_TIMEZONES as readonly string[]).includes(value),
        'Múi giờ không được hỗ trợ.',
      ),
    billingCloseDay: z
      .number()
      .int('Ngày chốt kỳ phải là số nguyên.')
      .min(1, 'Ngày chốt kỳ phải từ 1 đến 28.')
      .max(28, 'Ngày chốt kỳ phải từ 1 đến 28.'),
    dueDays: z
      .number()
      .int('Số ngày hạn thanh toán phải là số nguyên.')
      .min(0, 'Số ngày hạn thanh toán không được âm.')
      .max(60, 'Số ngày hạn thanh toán tối đa 60 ngày.'),
  })
  .strict();

export const createFloorSchema = z
  .object({
    name: z.string().trim().min(1, 'Tên tầng không được để trống.').max(80),
    sortOrder: z
      .number()
      .int('Thứ tự tầng phải là số nguyên.')
      .min(-5, 'Thứ tự tầng không nhỏ hơn -5.')
      .max(100, 'Thứ tự tầng không lớn hơn 100.'),
    roomCount: z.number().int().min(1).max(100).optional(),
  })
  .strict()
  .refine((v) => v.roomCount === undefined || v.sortOrder >= 0, {
    path: ['sortOrder'], message: 'Tầng tạo phòng phải từ 0 đến 100.',
  });

export const updateFloorSchema = z
  .object({
    name: z.string().trim().min(1, 'Tên tầng không được để trống.').max(80).optional(),
    sortOrder: z
      .number()
      .int('Thứ tự tầng phải là số nguyên.')
      .min(-5, 'Thứ tự tầng không nhỏ hơn -5.')
      .max(100, 'Thứ tự tầng không lớn hơn 100.')
      .optional(),
    roomCount: z.number().int().min(0).max(100).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật.');
