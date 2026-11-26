import { z } from 'zod';
import { uuid } from '../../portal/validation.js';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có định dạng YYYY-MM-DD.');

export const utilityKindSchema = z.enum(['electricity', 'water']);
export const pricingMethodSchema = z.enum(['fixed', 'tiered']);
export const billingBasisSchema = z.enum(['per_room', 'per_resident', 'per_vehicle']);

export const tariffTierInputSchema = z
  .object({
    position: z.number().int().min(1).max(20),
    fromQuantity: z.number().min(0),
    toQuantity: z.number().positive().nullable(),
    unitPriceVnd: z.number().int().min(0).max(1_000_000_000),
  })
  .strict();

export const createTariffPlanSchema = z
  .object({
    utility: utilityKindSchema,
    name: z.string().trim().min(2).max(120),
    pricingMethod: pricingMethodSchema,
    validFrom: isoDate,
    validTo: isoDate.nullable().optional(),
    tiers: z.array(tariffTierInputSchema).min(1).max(20),
  })
  .strict();

export const updateTariffTiersSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    pricingMethod: pricingMethodSchema.optional(),
    validFrom: isoDate.optional(),
    validTo: isoDate.nullable().optional(),
    tiers: z.array(tariffTierInputSchema).min(1).max(20).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật.');

export const createServiceSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/i, 'Mã dịch vụ chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.'),
    name: z.string().trim().min(2).max(120),
    billingBasis: billingBasisSchema,
    initialRateVnd: z.number().int().min(0).max(1_000_000_000),
    validFrom: isoDate,
  })
  .strict();

export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    billingBasis: billingBasisSchema.optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật.');

export const createServiceRateSchema = z
  .object({
    validFrom: isoDate,
    validTo: isoDate.nullable().optional(),
    amountVnd: z.number().int().min(0).max(1_000_000_000),
  })
  .strict();

export const updateServiceRateSchema = z
  .object({
    validFrom: isoDate.optional(),
    validTo: isoDate.nullable().optional(),
    amountVnd: z.number().int().min(0).max(1_000_000_000).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Cần ít nhất một trường để cập nhật.');

export const contractServiceItemInputSchema = z
  .object({
    serviceId: uuid,
    quantity: z.number().int().min(1, 'Số lượng dịch vụ tối thiểu là 1.').max(100),
  })
  .strict();

export const replaceContractServicesSchema = z
  .object({
    items: z
      .array(contractServiceItemInputSchema)
      .max(50)
      .refine(
        (items) => new Set(items.map((i) => i.serviceId)).size === items.length,
        'Không được chọn trùng cùng một dịch vụ trên hợp đồng.',
      ),
  })
  .strict();
