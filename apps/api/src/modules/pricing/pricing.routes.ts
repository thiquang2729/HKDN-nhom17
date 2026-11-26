import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { day, fail, isAdminRole, iso, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  buildServiceItemEtag,
  buildServiceRateEtag,
  buildTariffPlanEtag,
  hasEffectiveDateOverlap,
  matchesIfMatchEtag,
  subtractOneDayIso,
  validateMethodTiers,
} from './pricing.domain.js';
import {
  createServiceRateSchema,
  createServiceSchema,
  createTariffPlanSchema,
  replaceContractServicesSchema,
  updateServiceRateSchema,
  updateServiceSchema,
  updateTariffTiersSchema,
} from './pricing.schemas.js';

function mapTariffPlan(p: {
  id: string;
  utility: string;
  name: string;
  pricingMethod: string;
  validFrom: Date;
  validTo: Date | null;
  version: number;
  usedOnIssuedInvoice: boolean;
  tiers: Array<{
    id: string;
    tariffPlanId: string;
    position: number;
    fromQuantity: Prisma.Decimal | number;
    toQuantity: Prisma.Decimal | number | null;
    unitPriceVnd: Prisma.Decimal | number;
  }>;
}) {
  return {
    id: p.id,
    etag: buildTariffPlanEtag(p.id, p.version),
    utility: p.utility,
    name: p.name,
    pricingMethod: p.pricingMethod,
    validFrom: iso(p.validFrom)!,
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
  };
}

function mapServiceItem(s: {
  id: string;
  code: string;
  name: string;
  billingBasis: string;
  active: boolean;
  version?: number;
  rates: Array<{
    id: string;
    serviceId: string;
    validFrom: Date;
    validTo: Date | null;
    amountVnd: Prisma.Decimal | number;
    version?: number;
    usedOnIssuedInvoice: boolean;
  }>;
}) {
  const svcVersion = s.version ?? 1;
  return {
    id: s.id,
    etag: buildServiceItemEtag(s.id, svcVersion),
    version: svcVersion,
    code: s.code,
    name: s.name,
    billingBasis: s.billingBasis,
    active: s.active,
    rates: s.rates.map((r) => {
      const rateVersion = r.version ?? 1;
      return {
        id: r.id,
        etag: buildServiceRateEtag(r.id, rateVersion),
        version: rateVersion,
        serviceId: r.serviceId,
        validFrom: iso(r.validFrom)!,
        validTo: iso(r.validTo),
        amountVnd: Number(r.amountVnd),
        usedOnIssuedInvoice: r.usedOnIssuedInvoice,
      };
    }),
  };
}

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
      data: plans.map(mapTariffPlan),
      canManage: isAdminRole(ctx.member.role),
    });
  });

  router.post('/me/pricing/tariffs', async (req, res) => {
    const input = createTariffPlanSchema.parse(req.body);
    if (input.validTo && input.validTo < input.validFrom) {
      return fail(422, 'Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
    }
    const tierError = validateMethodTiers(input.pricingMethod, input.tiers);
    if (tierError) return fail(422, tierError);

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const siblings = await tx.tariffPlan.findMany({
        where: { tenantId: ctx.tenantId, utility: input.utility },
        select: { id: true, name: true, validFrom: true, validTo: true },
      });

      const autoCloseEndIso = subtractOneDayIso(input.validFrom);
      const effectiveSiblings = siblings.map((other) => {
        const otherFrom = iso(other.validFrom)!;
        const otherTo = iso(other.validTo);
        if (otherTo === null && otherFrom < input.validFrom) {
          return { ...other, effectiveFrom: otherFrom, effectiveTo: autoCloseEndIso, shouldAutoClose: true };
        }
        return { ...other, effectiveFrom: otherFrom, effectiveTo: otherTo, shouldAutoClose: false };
      });

      const overlapping = effectiveSiblings.find((other) =>
        hasEffectiveDateOverlap(
          { validFrom: input.validFrom, validTo: input.validTo ?? null },
          { validFrom: other.effectiveFrom, validTo: other.effectiveTo },
        ),
      );
      if (overlapping) {
        return fail(
          409,
          `Khoảng hiệu lực bị chồng lấn với biểu giá "${overlapping.name}". Hãy chọn ngày bắt đầu lớn hơn ngày hiệu lực của biểu giá hiện hành.`,
        );
      }

      const idsToClose = effectiveSiblings
        .filter((item) => item.shouldAutoClose)
        .map((item) => item.id);
      if (idsToClose.length > 0) {
        await tx.tariffPlan.updateMany({
          where: { id: { in: idsToClose }, tenantId: ctx.tenantId },
          data: { validTo: new Date(autoCloseEndIso + 'T00:00:00Z') },
        });
      }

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

    const mapped = mapTariffPlan(data);
    res.setHeader('ETag', mapped.etag);
    res.status(201).json({ data: mapped });
  });

  router.patch('/me/pricing/tariffs/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateTariffTiersSchema.parse(req.body);
    const ifMatch = req.get('If-Match');

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.tariffPlan.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { tiers: { orderBy: { position: 'asc' } } },
      });
      if (!existing) return fail(404, 'Không tìm thấy biểu giá.');
      if (!matchesIfMatchEtag(buildTariffPlanEtag(existing.id, existing.version), ifMatch)) {
        return fail(
          412,
          'Biểu giá đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi lưu.',
        );
      }
      if (existing.usedOnIssuedInvoice) {
        const attemptsImmutableEdit =
          input.name !== undefined ||
          input.pricingMethod !== undefined ||
          input.validFrom !== undefined ||
          input.tiers !== undefined;
        if (attemptsImmutableEdit) {
          return fail(
            409,
            'Biểu giá đã áp dụng cho hóa đơn phát hành nên chỉ được đóng/cập nhật ngày hết hiệu lực (validTo). Hãy tạo biểu giá mới cho đơn giá mới.',
          );
        }
      }

      const nextMethod = (input.pricingMethod ?? existing.pricingMethod) as
        | 'fixed'
        | 'tiered';
      const nextValidFrom = input.validFrom ?? iso(existing.validFrom)!;
      const nextValidTo =
        input.validTo !== undefined ? input.validTo : iso(existing.validTo);

      if (nextValidTo && nextValidTo < nextValidFrom) {
        return fail(422, 'Ngày hết hiệu lực không được nhỏ hơn ngày bắt đầu.');
      }

      const nextTiers =
        input.tiers ??
        existing.tiers.map((t) => ({
          position: t.position,
          fromQuantity: Number(t.fromQuantity),
          toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
          unitPriceVnd: Number(t.unitPriceVnd),
        }));

      const tierError = validateMethodTiers(nextMethod, nextTiers);
      if (tierError) return fail(422, tierError);

      const siblings = await tx.tariffPlan.findMany({
        where: {
          tenantId: ctx.tenantId,
          utility: existing.utility,
          id: { not: id },
        },
        select: { id: true, name: true, validFrom: true, validTo: true },
      });
      const overlapping = siblings.find((other) =>
        hasEffectiveDateOverlap(
          { validFrom: nextValidFrom, validTo: nextValidTo ?? null },
          { validFrom: iso(other.validFrom)!, validTo: iso(other.validTo) },
        ),
      );
      if (overlapping) {
        return fail(
          409,
          `Khoảng hiệu lực bị chồng lấn với biểu giá "${overlapping.name}".`,
        );
      }

      if (input.tiers) {
        await tx.tariffTier.deleteMany({ where: { tariffPlanId: id } });
      }
      const updated = await tx.tariffPlan.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.pricingMethod !== undefined
            ? { pricingMethod: input.pricingMethod }
            : {}),
          ...(input.validFrom !== undefined
            ? { validFrom: new Date(input.validFrom + 'T00:00:00Z') }
            : {}),
          ...(input.validTo !== undefined
            ? { validTo: input.validTo ? new Date(input.validTo + 'T00:00:00Z') : null }
            : {}),
          version: { increment: 1 },
          ...(input.tiers
            ? {
                tiers: {
                  create: input.tiers.map((t) => ({
                    position: t.position,
                    fromQuantity: new Prisma.Decimal(t.fromQuantity),
                    toQuantity:
                      t.toQuantity === null ? null : new Prisma.Decimal(t.toQuantity),
                    unitPriceVnd: new Prisma.Decimal(t.unitPriceVnd),
                  })),
                },
              }
            : {}),
        },
        include: { tiers: { orderBy: { position: 'asc' } } },
      });
      await audit(tx, ctx, 'pricing.tariff.updated', id);
      return updated;
    });

    const mapped = mapTariffPlan(data);
    res.setHeader('ETag', mapped.etag);
    res.json({ data: mapped });
  });

  router.delete('/me/pricing/tariffs/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const ifMatch = req.get('If-Match');

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.tariffPlan.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy biểu giá.');
      if (!matchesIfMatchEtag(buildTariffPlanEtag(existing.id, existing.version), ifMatch)) {
        return fail(
          412,
          'Biểu giá đã thay đổi phiên bản (ETag không khớp). Vui lòng tải lại trước khi xóa.',
        );
      }
      if (existing.usedOnIssuedInvoice) {
        return fail(
          409,
          'Không thể xóa biểu giá đã áp dụng cho hóa đơn phát hành.',
        );
      }
      await tx.tariffPlan.delete({ where: { id } });
      await audit(tx, ctx, 'pricing.tariff.deleted', id);
      return { id };
    });

    res.json({ data });
  });

  router.get('/me/pricing/services', async (req, res) => {
    const ctx = await context(req, 'pricing.read');
    const services = await db.serviceItem.findMany({
      where: { tenantId: ctx.tenantId },
      include: { rates: { orderBy: { validFrom: 'desc' } } },
      orderBy: { code: 'asc' },
    });
    res.json({
      data: services.map(mapServiceItem),
      canManage: isAdminRole(ctx.member.role),
    });
  });

  router.post('/me/pricing/services', async (req, res) => {
    const input = createServiceSchema.parse(req.body);
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const code = input.code.toUpperCase();
      const duplicate = await tx.serviceItem.findFirst({
        where: { tenantId: ctx.tenantId, code },
      });
      if (duplicate) {
        return fail(409, `Mã dịch vụ "${code}" đã tồn tại.`);
      }

      const created = await tx.serviceItem.create({
        data: {
          tenantId: ctx.tenantId,
          code,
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
    const mapped = mapServiceItem(data);
    res.setHeader('ETag', mapped.etag);
    res.status(201).json({ data: mapped });
  });

  router.patch('/me/pricing/services/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateServiceSchema.parse(req.body);
    const ifMatch = req.get('If-Match');
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.serviceItem.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { rates: true },
      });
      if (!existing) return fail(404, 'Không tìm thấy dịch vụ.');
      const currentVersion = (existing as { version?: number }).version ?? 1;
      if (!matchesIfMatchEtag(buildServiceItemEtag(existing.id, currentVersion), ifMatch)) {
        return fail(
          412,
          'Dịch vụ đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi lưu.',
        );
      }
      // M4: Không cho đổi đơn vị tính (billingBasis) của dịch vụ đã áp dụng trên hóa đơn phát hành
      if (
        input.billingBasis !== undefined &&
        input.billingBasis !== existing.billingBasis &&
        (existing.rates ?? []).some((r) => r.usedOnIssuedInvoice)
      ) {
        return fail(
          409,
          'Không thể đổi đơn vị tính (billingBasis) của dịch vụ đã áp dụng trên hóa đơn phát hành.',
        );
      }
      const updated = await tx.serviceItem.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.billingBasis !== undefined ? { billingBasis: input.billingBasis } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: { increment: 1 },
        },
        include: { rates: { orderBy: { validFrom: 'desc' } } },
      });
      await audit(tx, ctx, 'pricing.service.updated', id);
      return updated;
    });
    const mapped = mapServiceItem(data);
    res.setHeader('ETag', mapped.etag);
    res.json({ data: mapped });
  });

  router.delete('/me/pricing/services/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const ifMatch = req.get('If-Match');
    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const existing = await tx.serviceItem.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { rates: true },
      });
      if (!existing) return fail(404, 'Không tìm thấy dịch vụ.');
      const currentVersion = (existing as { version?: number }).version ?? 1;
      if (!matchesIfMatchEtag(buildServiceItemEtag(existing.id, currentVersion), ifMatch)) {
        return fail(
          412,
          'Dịch vụ đã thay đổi phiên bản (ETag không khớp). Vui lòng tải lại trước khi xóa.',
        );
      }
      if (existing.rates.some((r) => r.usedOnIssuedInvoice)) {
        return fail(
          409,
          'Không thể xóa dịch vụ đã áp dụng trên hóa đơn phát hành. Hãy chuyển sang Tạm ngừng.',
        );
      }
      await tx.serviceItem.delete({ where: { id } });
      await audit(tx, ctx, 'pricing.service.deleted', id);
      return { id };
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
      const service = await tx.serviceItem.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { rates: true },
      });
      if (!service) return fail(404, 'Không tìm thấy dịch vụ.');

      const autoCloseEndIso = subtractOneDayIso(input.validFrom);
      const effectiveRates = service.rates.map((other) => {
        const otherFrom = iso(other.validFrom)!;
        const otherTo = iso(other.validTo);
        if (otherTo === null && otherFrom < input.validFrom) {
          return { ...other, effectiveFrom: otherFrom, effectiveTo: autoCloseEndIso, shouldAutoClose: true };
        }
        return { ...other, effectiveFrom: otherFrom, effectiveTo: otherTo, shouldAutoClose: false };
      });

      const overlapping = effectiveRates.find((other) =>
        hasEffectiveDateOverlap(
          { validFrom: input.validFrom, validTo: input.validTo ?? null },
          { validFrom: other.effectiveFrom, validTo: other.effectiveTo },
        ),
      );
      if (overlapping) {
        return fail(
          409,
          'Khoảng hiệu lực bị chồng lấn với mức giá dịch vụ hiện có. Hãy chọn ngày bắt đầu lớn hơn ngày hiệu lực hiện hành.',
        );
      }

      const rateIdsToClose = effectiveRates
        .filter((item) => item.shouldAutoClose)
        .map((item) => item.id);
      if (rateIdsToClose.length > 0) {
        await tx.serviceRate.updateMany({
          where: { id: { in: rateIdsToClose }, serviceId: id },
          data: { validTo: new Date(autoCloseEndIso + 'T00:00:00Z') },
        });
      }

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
    const createdRateVersion = (data as { version?: number }).version ?? 1;
    const createdRateEtag = buildServiceRateEtag(data.id, createdRateVersion);
    res.setHeader('ETag', createdRateEtag);
    res.status(201).json({
      data: {
        id: data.id,
        etag: createdRateEtag,
        version: createdRateVersion,
        serviceId: data.serviceId,
        validFrom: iso(data.validFrom)!,
        validTo: iso(data.validTo),
        amountVnd: Number(data.amountVnd),
        usedOnIssuedInvoice: data.usedOnIssuedInvoice,
      },
    });
  });

  router.patch('/me/pricing/services/:id/rates/:rateId', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const rateId = uuid.parse(req.params.rateId);
    const input = updateServiceRateSchema.parse(req.body);
    const ifMatch = req.get('If-Match');

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const service = await tx.serviceItem.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { rates: true },
      });
      if (!service) return fail(404, 'Không tìm thấy dịch vụ.');

      const existing = service.rates.find((r) => r.id === rateId);
      if (!existing) return fail(404, 'Không tìm thấy mức giá dịch vụ.');
      const currentRateVersion = (existing as { version?: number }).version ?? 1;
      if (!matchesIfMatchEtag(buildServiceRateEtag(existing.id, currentRateVersion), ifMatch)) {
        return fail(
          412,
          'Mức giá dịch vụ đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi lưu.',
        );
      }
      if (existing.usedOnIssuedInvoice) {
        if (input.validFrom !== undefined || input.amountVnd !== undefined) {
          return fail(
            409,
            'Mức giá đã dùng trên hóa đơn phát hành chỉ được cập nhật ngày hết hiệu lực (validTo). Hãy tạo mức giá mới cho đơn giá mới.',
          );
        }
      }

      const nextValidFrom = input.validFrom ?? iso(existing.validFrom)!;
      const nextValidTo =
        input.validTo !== undefined ? input.validTo : iso(existing.validTo);
      if (nextValidTo && nextValidTo < nextValidFrom) {
        return fail(422, 'Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
      }

      const overlapping = service.rates.find(
        (other) =>
          other.id !== rateId &&
          hasEffectiveDateOverlap(
            { validFrom: nextValidFrom, validTo: nextValidTo ?? null },
            { validFrom: iso(other.validFrom)!, validTo: iso(other.validTo) },
          ),
      );
      if (overlapping) {
        return fail(409, 'Khoảng hiệu lực bị chồng lấn với mức giá dịch vụ khác.');
      }

      const updated = await tx.serviceRate.update({
        where: { id: rateId },
        data: {
          ...(input.validFrom !== undefined
            ? { validFrom: new Date(input.validFrom + 'T00:00:00Z') }
            : {}),
          ...(input.validTo !== undefined
            ? { validTo: input.validTo ? new Date(input.validTo + 'T00:00:00Z') : null }
            : {}),
          ...(input.amountVnd !== undefined
            ? { amountVnd: new Prisma.Decimal(input.amountVnd) }
            : {}),
          version: { increment: 1 },
        },
      });
      await audit(tx, ctx, 'pricing.service_rate.updated', rateId);
      return updated;
    });

    const updatedRateVersion = (data as { version?: number }).version ?? 1;
    const updatedRateEtag = buildServiceRateEtag(data.id, updatedRateVersion);
    res.setHeader('ETag', updatedRateEtag);
    res.json({
      data: {
        id: data.id,
        etag: updatedRateEtag,
        version: updatedRateVersion,
        serviceId: data.serviceId,
        validFrom: iso(data.validFrom)!,
        validTo: iso(data.validTo),
        amountVnd: Number(data.amountVnd),
        usedOnIssuedInvoice: data.usedOnIssuedInvoice,
      },
    });
  });

  router.delete('/me/pricing/services/:id/rates/:rateId', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const rateId = uuid.parse(req.params.rateId);
    const ifMatch = req.get('If-Match');

    const data = await mutate(req, 'pricing.manage', async (tx, ctx) => {
      const service = await tx.serviceItem.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { rates: true },
      });
      if (!service) return fail(404, 'Không tìm thấy dịch vụ.');

      const existing = service.rates.find((r) => r.id === rateId);
      if (!existing) return fail(404, 'Không tìm thấy mức giá dịch vụ.');
      const currentRateVersion = (existing as { version?: number }).version ?? 1;
      if (!matchesIfMatchEtag(buildServiceRateEtag(existing.id, currentRateVersion), ifMatch)) {
        return fail(
          412,
          'Mức giá dịch vụ đã thay đổi phiên bản (ETag không khớp). Vui lòng tải lại trước khi xóa.',
        );
      }
      if (existing.usedOnIssuedInvoice) {
        return fail(409, 'Không thể xóa mức giá đã áp dụng trên hóa đơn phát hành.');
      }
      if (service.rates.length <= 1) {
        return fail(409, 'Dịch vụ cần giữ lại ít nhất một mức giá.');
      }

      await tx.serviceRate.delete({ where: { id: rateId } });
      await audit(tx, ctx, 'pricing.service_rate.deleted', rateId);
      return { id: rateId };
    });

    res.json({ data });
  });

  // H6 & FR.09.3.1: Contract-level service subscriptions (quantity per contract)
  router.get('/me/contracts/:contractId/services', async (req, res) => {
    const ctx = await context(req, 'contract.read');
    const contractId = uuid.parse(req.params.contractId);
    const today = day();

    const contract = await db.contract.findFirst({
      where: { id: contractId, tenantId: ctx.tenantId },
      select: { id: true, status: true },
    });
    if (!contract) return fail(404, 'Không tìm thấy hợp đồng.');

    const rows = await db.contractService.findMany({
      where: { tenantId: ctx.tenantId, contractId },
      include: {
        service: {
          include: {
            rates: {
              where: {
                validFrom: { lte: today },
                OR: [{ validTo: null }, { validTo: { gte: today } }],
              },
              orderBy: { validFrom: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ service: { code: 'asc' } }],
    });

    res.json({
      data: rows.map((row) => ({
        id: row.id,
        contractId: row.contractId,
        serviceId: row.serviceId,
        code: row.service.code,
        name: row.service.name,
        billingBasis: row.service.billingBasis,
        active: row.service.active,
        quantity: row.quantity,
        currentRateVnd: row.service.rates[0] ? Number(row.service.rates[0].amountVnd) : 0,
      })),
      canManage: isAdminRole(ctx.member.role) && contract.status !== 'terminated',
    });
  });

  router.put('/me/contracts/:contractId/services', async (req, res) => {
    const contractId = uuid.parse(req.params.contractId);
    const input = replaceContractServicesSchema.parse(req.body);
    const today = day();

    const data = await mutate(req, 'contract.manage', async (tx, ctx) => {
      const contract = await tx.contract.findFirst({
        where: { id: contractId, tenantId: ctx.tenantId },
      });
      if (!contract) return fail(404, 'Không tìm thấy hợp đồng.');
      if (contract.status === 'terminated') {
        return fail(409, 'Không thể sửa đăng ký dịch vụ của hợp đồng đã thanh lý.');
      }

      if (input.items.length > 0) {
        const serviceIds = input.items.map((i) => i.serviceId);
        const foundServices = await tx.serviceItem.findMany({
          where: { tenantId: ctx.tenantId, id: { in: serviceIds }, active: true },
          select: { id: true },
        });
        if (foundServices.length !== serviceIds.length) {
          return fail(404, 'Một hoặc nhiều dịch vụ không tồn tại hoặc đã ngừng áp dụng.');
        }
      }

      await tx.contractService.deleteMany({
        where: { tenantId: ctx.tenantId, contractId },
      });

      if (input.items.length > 0) {
        await tx.contractService.createMany({
          data: input.items.map((item) => ({
            tenantId: ctx.tenantId,
            contractId,
            serviceId: item.serviceId,
            quantity: item.quantity,
          })),
        });
      }

      await audit(tx, ctx, 'contract.services.updated', contractId);

      const saved = await tx.contractService.findMany({
        where: { tenantId: ctx.tenantId, contractId },
        include: {
          service: {
            include: {
              rates: {
                where: {
                  validFrom: { lte: today },
                  OR: [{ validTo: null }, { validTo: { gte: today } }],
                },
                orderBy: { validFrom: 'desc' },
                take: 1,
              },
            },
          },
        },
        orderBy: [{ service: { code: 'asc' } }],
      });

      return saved.map((row) => ({
        id: row.id,
        contractId: row.contractId,
        serviceId: row.serviceId,
        code: row.service.code,
        name: row.service.name,
        billingBasis: row.service.billingBasis,
        active: row.service.active,
        quantity: row.quantity,
        currentRateVnd: row.service.rates[0] ? Number(row.service.rates[0].amountVnd) : 0,
      }));
    });

    res.json({ data });
  });

  return router;
}
