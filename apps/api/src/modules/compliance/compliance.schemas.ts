import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không đúng định dạng YYYY-MM-DD.')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, 'Ngày không hợp lệ.');

export const REGISTRATION_TYPES = ['temporary_residence', 'stay_notification'] as const;
export type RegistrationType = (typeof REGISTRATION_TYPES)[number];

export const REGISTRATION_STATUSES = [
  'unregistered',
  'notified',
  'registered',
  'deregistered',
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const EXPORT_TEMPLATES = ['asm_v1', 'ct01_summary_v1'] as const;
export type ExportTemplateVersion = (typeof EXPORT_TEMPLATES)[number];

export const COMPLIANCE_ALERTS = [
  'all',
  'action_needed',
  'overdue_30d',
  'expiring_soon',
  'expired',
  'deregistration_needed',
] as const;
export type ComplianceAlertFilter = (typeof COMPLIANCE_ALERTS)[number];

export const listComplianceResidentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  floor: z.coerce.number().int().min(0).max(100).optional(),
  roomId: uuid.optional(),
  status: z.enum(REGISTRATION_STATUSES).optional(),
  alert: z.enum(COMPLIANCE_ALERTS).optional(),
});

export const upsertResidenceRegistrationSchema = z
  .object({
    registrationType: z.enum(REGISTRATION_TYPES),
    status: z.enum(REGISTRATION_STATUSES),
    registeredOn: isoDate.nullable().optional(),
    expiresOn: isoDate.nullable().optional(),
    declarationCode: z.string().trim().max(64).nullable().optional(),
    policeAuthority: z.string().trim().max(160).nullable().optional(),
    reason: z.string().trim().max(160).nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.registeredOn && val.expiresOn && val.expiresOn < val.registeredOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresOn'],
        message: 'Ngày hết hạn tạm trú không được trước ngày đăng ký.',
      });
    }
    if (
      val.registrationType === 'temporary_residence' &&
      val.registeredOn &&
      val.expiresOn
    ) {
      const start = new Date(`${val.registeredOn}T00:00:00Z`);
      const end = new Date(`${val.expiresOn}T00:00:00Z`);
      const maxEnd = new Date(start);
      maxEnd.setUTCFullYear(maxEnd.getUTCFullYear() + 2);
      if (end > maxEnd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expiresOn'],
          message:
            'Theo Điều 27 Luật Cư trú 2020, mỗi lần đăng ký tạm trú tối đa 02 năm.',
        });
      }
    }
  });

export const createResidenceExportSchema = z
  .object({
    templateVersion: z.enum(EXPORT_TEMPLATES).default('asm_v1'),
    from: isoDate.optional(),
    to: isoDate.optional(),
    floor: z.coerce.number().int().min(0).max(100).optional(),
    roomId: uuid.optional(),
    status: z.enum(REGISTRATION_STATUSES).optional(),
    includeDeparted: z.boolean().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.to < val.from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'Ngày kết thúc lọc không được trước ngày bắt đầu.',
      });
    }
  });

export type ListComplianceResidentsQuery = z.infer<
  typeof listComplianceResidentsQuerySchema
>;
export type UpsertResidenceRegistrationInput = z.infer<
  typeof upsertResidenceRegistrationSchema
>;
export type CreateResidenceExportInput = z.infer<typeof createResidenceExportSchema>;
