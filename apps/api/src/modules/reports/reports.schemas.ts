import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalIsoDate = z
  .string()
  .trim()
  .regex(isoDateRegex, 'Ngày lọc phải theo định dạng YYYY-MM-DD.')
  .optional()
  .or(z.literal('').transform(() => undefined));

const optionalFloor = z
  .union([z.coerce.number().int().min(0).max(200), z.literal('')])
  .optional()
  .transform((val) => (val === '' || val === undefined ? undefined : val));

const optionalRoomId = z
  .union([uuid, z.literal('')])
  .optional()
  .transform((val) => (val === '' || val === undefined ? undefined : val));

export const reportFilterQuerySchema = z
  .object({
    from: optionalIsoDate,
    to: optionalIsoDate,
    floor: optionalFloor,
    roomId: optionalRoomId,
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return data.from <= data.to;
      }
      return true;
    },
    {
      message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      path: ['from'],
    },
  );

export const exportReportQuerySchema = reportFilterQuerySchema.and(
  z.object({
    format: z.enum(['csv', 'pdf']).default('csv'),
  }),
);

export type ReportFilterQuery = z.infer<typeof reportFilterQuerySchema>;
export type ExportReportQuery = z.infer<typeof exportReportQuerySchema>;
