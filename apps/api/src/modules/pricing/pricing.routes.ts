import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { fail, iso, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { validateTierContinuity } from './pricing.domain.js';
import {
  createServiceRateSchema,
  createServiceSchema,
  createTariffPlanSchema,
  updateServiceSchema,
  updateTariffTiersSchema,
} from './pricing.schemas.js';

export function createPricingRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.get('/me/pricing/tariffs', async (req, res) => {
    const ctx = await context(req, 'pricing.read');
    const plans = await db.tariffPlan.findMany({
      where: { tenantId: ctx.tenantId },
      include: { tiers: { orderBy: { position: 'asc' } } },
      orderBy: [{ utility: 'asc' }, { validFrom: 'desc' }],
    });
    res.json({
      data: plans.map((p) => ({
        id: p.id,
        utility: p.utility,
        name: p.name,
        pricingMethod: p.pricingMethod,
        validFrom: iso(p.validFrom),
        validTo: iso(p.validTo),
        version: p.version,
        usedOnIssuedInvoice: p.usedOnIssuedInvoice,
        tiers: p.tiers.map((t) => ({
          id: t.id,
          tariffPlanId: t.tariffPlanId,
          position: t.position,
          fromQuantity: Number(t.fromQuantity),
          toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
          unitPriceVnd: Number(t.unitPriceVnd),
        })),
      })),
    });
  });

  router.post('/me/pricing/tariffs', async (req, res) => {
    const input = createTariffPlanSchema.parse(req.body);
    if (input.validTo && input.validTo < input.validFrom) {
      return fail(422, 'Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
    }
    const continuityError = validateTierContinuity(input.tiers);
    if (continuityError) return fail(422, continuityError);

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const plan = await tx.tariffPlan.create({
        data: {
          tenantId: ctx.tenantId,
          utility: input.utility,
          name: input.name,
          pricingMethod: input.pricingMethod,
          validFrom: new Date(input.validFrom + 'T00:00:00Z'),
          validTo: input.validTo ? new Date(input.validTo + 'T00:00:00Z') : null,
          tiers: {
            create: input.tiers.map((t) => ({
              position: t.position,
              fromQuantity: new Prisma.Decimal(t.fromQuantity),
              toQuantity: t.toQuantity === null ? null : new Prisma.Decimal(t.toQuantity),
              unitPriceVnd: new Prisma.Decimal(t.unitPriceVnd),
            })),
          },
        },
        include: { tiers: { orderBy: { position: 'asc' } } },
      });
      await audit(tx, ctx, 'pricing.tariff.created', plan.id);
      return plan;
    });

    res.status(201).json({
      data: {
        id: data.id,
        utility: data.utility,
        name: data.name,
        pricingMethod: data.pricingMethod,
        validFrom: iso(data.validFrom),
        validTo: iso(data.validTo),
        version: data.version,
        usedOnIssuedInvoice: data.usedOnIssuedInvoice,
        tiers: data.tiers.map((t) => ({
          id: t.id,
          tariffPlanId: t.tariffPlanId,
          position: t.position,
          fromQuantity: Number(t.fromQuantity),
          toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
          unitPriceVnd: Number(t.unitPriceVnd),
        })),
      },
    });
  });

  router.patch('/me/pricing/tariffs/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateTariffTiersSchema.parse(req.body);
    const continuityError = validateTierContinuity(input.tiers);
    if (continuityError) return fail(422, continuityError);

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.tariffPlan.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy biểu giá.');
      if (existing.usedOnIssuedInvoice) {
        return fail(
          409,
          'Biểu giá đã áp dụng cho hóa đơn phát hành nên không thể sửa trực tiếp. Hãy tạo biểu giá mới với ngày hiệu lực mới.',
        );
      }
      if (input.validTo && new Date(input.validTo + 'T00:00:00Z') < existing.validFrom) {
        return fail(422, 'Ngày hết hiệu lực không được nhỏ hơn ngày bắt đầu.');
      }

      await tx.tariffTier.deleteMany({ where: { tariffPlanId: id } });
      const updated = await tx.tariffPlan.update({
        where: { id },
        data: {
          ...(input.name ? { name: input.name } : {}),
          ...(input.validTo !== undefined
            ? { validTo: input.validTo ? new Date(input.validTo + 'T00:00:00Z') : null }
            : {}),
          version: { increment: 1 },
          tiers: {
            create: input.tiers.map((t) => ({
              position: t.position,
              fromQuantity: new Prisma.Decimal(t.fromQuantity),
              toQuantity: t.toQuantity === null ? null : new Prisma.Decimal(t.toQuantity),
              unitPriceVnd: new Prisma.Decimal(t.unitPriceVnd),
            })),
          },
        },
        include: { tiers: { orderBy: { position: 'asc' } } },
      });
      await audit(tx, ctx, 'pricing.tariff.updated', id);
      return updated;
    });

    res.json({
      data: {
        id: data.id,
        utility: data.utility,
        name: data.name,
        pricingMethod: data.pricingMethod,
        validFrom: iso(data.validFrom),
        validTo: iso(data.validTo),
        version: data.version,
        usedOnIssuedInvoice: data.usedOnIssuedInvoice,
        tiers: data.tiers.map((t) => ({
          id: t.id,
          tariffPlanId: t.tariffPlanId,
          position: t.position,
          fromQuantity: Number(t.fromQuantity),
          toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
          unitPriceVnd: Number(t.unitPriceVnd),
        })),
      },
    });
  });

  router.get('/me/pricing/services', async (req, res) => {
    const ctx = await context(req, 'pricing.read');
    const services = await db.serviceItem.findMany({
      where: { tenantId: ctx.tenantId },
      include: { rates: { orderBy: { validFrom: 'desc' } } },
      orderBy: { code: 'asc' },
    });
    res.json({
      data: services.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        billingBasis: s.billingBasis,
        active: s.active,
        rates: s.rates.map((r) => ({
          id: r.id,
          serviceId: r.serviceId,
          validFrom: iso(r.validFrom),
          validTo: iso(r.validTo),
          amountVnd: Number(r.amountVnd),
          usedOnIssuedInvoice: r.usedOnIssuedInvoice,
        })),
      })),
    });
  });

  router.post('/me/pricing/services', async (req, res) => {
    const input = createServiceSchema.parse(req.body);
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const created = await tx.serviceItem.create({
        data: {
          tenantId: ctx.tenantId,
          code: input.code.toUpperCase(),
          name: input.name,
          billingBasis: input.billingBasis,
          rates: {
            create: {
              validFrom: new Date(input.validFrom + 'T00:00:00Z'),
              amountVnd: new Prisma.Decimal(input.initialRateVnd),
            },
          },
        },
        include: { rates: { orderBy: { validFrom: 'desc' } } },
      });
      await audit(tx, ctx, 'pricing.service.created', created.id);
      return created;
    });
    res.status(201).json({
      data: {
        id: data.id,
        code: data.code,
        name: data.name,
        billingBasis: data.billingBasis,
        active: data.active,
        rates: data.rates.map((r) => ({
          id: r.id,
          serviceId: r.serviceId,
          validFrom: iso(r.validFrom),
          validTo: iso(r.validTo),
          amountVnd: Number(r.amountVnd),
          usedOnIssuedInvoice: r.usedOnIssuedInvoice,
        })),
      },
    });
  });

  router.patch('/me/pricing/services/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateServiceSchema.parse(req.body);
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.serviceItem.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!existing) return fail(404, 'Không tìm thấy dịch vụ.');
      const updated = await tx.serviceItem.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.billingBasis !== undefined ? { billingBasis: input.billingBasis } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
      });
      await audit(tx, ctx, 'pricing.service.updated', id);
      return updated;
    });
    res.json({ data });
  });

  router.post('/me/pricing/services/:id/rates', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = createServiceRateSchema.parse(req.body);
    if (input.validTo && input.validTo < input.validFrom) {
      return fail(422, 'Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
    }
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const service = await tx.serviceItem.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!service) return fail(404, 'Không tìm thấy dịch vụ.');
      const rate = await tx.serviceRate.create({
        data: {
          serviceId: id,
          validFrom: new Date(input.validFrom + 'T00:00:00Z'),
          validTo: input.validTo ? new Date(input.validTo + 'T00:00:00Z') : null,
          amountVnd: new Prisma.Decimal(input.amountVnd),
        },
      });
      await audit(tx, ctx, 'pricing.service_rate.created', rate.id);
      return rate;
    });
    res.status(201).json({
      data: {
        id: data.id,
        serviceId: data.serviceId,
        validFrom: iso(data.validFrom),
        validTo: iso(data.validTo),
        amountVnd: Number(data.amountVnd),
        usedOnIssuedInvoice: data.usedOnIssuedInvoice,
      },
    });
  });

  return router;
}
