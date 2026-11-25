import { Router } from 'express';
import { Prisma, type PrismaClient } from '@prisma/client';
import { fail, iso, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  buildReadingEtag,
  buildUtilityMonthlySeries,
  computeConsumption,
  roundMeterValue,
  UTILITY_UNITS,
  validatePreviousReadingLink,
  type UtilityType,
} from './utilities.domain.js';
import {
  createBillingPeriodSchema,
  createMeterReadingSchema,
  updateMeterReadingSchema,
} from './utilities.schemas.js';

const meterReadingInclude = {
  room: true,
  billingPeriod: true,
  contract: { include: { resident: { include: { user: true } } } },
} as const;

type FullMeterReading = Prisma.MeterReadingGetPayload<{ include: typeof meterReadingInclude }>;

function serializeMeterReading(r: FullMeterReading) {
  const contractCode = r.contractId ? 'HD-' + r.contractId.slice(0, 8).toUpperCase() : null;
  const periodLabel =
    r.billingPeriod?.label ??
    r.billingPeriod?.code ??
    (r.purpose === 'move_out'
      ? `Trả phòng${contractCode ? ` · ${contractCode}` : ''}`
      : 'Chốt kỳ');

  return {
    id: r.id,
    roomId: r.roomId,
    roomCode: r.room.code,
    utility: r.utility as UtilityType,
    purpose: r.purpose as 'period_close' | 'move_out',
    billingPeriodId: r.billingPeriodId,
    periodCode: r.billingPeriod?.code ?? null,
    periodLabel,
    contractId: r.contractId,
    contractCode,
    residentName: r.contract?.resident?.user?.displayName ?? null,
    previousReadingId: r.previousReadingId,
    previousValue: Number(r.previousValue),
    currentValue: Number(r.currentValue),
    consumption: Number(r.consumption),
    unit: r.unit,
    readAt: r.readAt.toISOString(),
    evidenceCode: r.evidenceCode,
    evidenceFileName: r.evidenceFileName,
    evidencePreviewUrl: r.evidenceDataUrl,
    lockedForBilling: r.lockedForBilling,
    actorId: r.actorId,
    actorName: r.actorName,
    auditNote: r.auditNote,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function getLatestRoomReadings(db: PrismaClient, tenantId: string, roomId: string) {
  const [electricity, water] = await Promise.all([
    db.meterReading.findFirst({
      where: { tenantId, roomId, utility: 'electricity' },
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    }),
    db.meterReading.findFirst({
      where: { tenantId, roomId, utility: 'water' },
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);
  return {
    electricity: electricity
      ? {
          id: electricity.id,
          currentValue: Number(electricity.currentValue),
          consumption: Number(electricity.consumption),
          readAt: electricity.readAt.toISOString(),
          lockedForBilling: electricity.lockedForBilling,
        }
      : null,
    water: water
      ? {
          id: water.id,
          currentValue: Number(water.currentValue),
          consumption: Number(water.consumption),
          readAt: water.readAt.toISOString(),
          lockedForBilling: water.lockedForBilling,
        }
      : null,
  };
}

export function createUtilitiesRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.get('/me/billing-periods', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const periods = await db.billingPeriod.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: [{ startsOn: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({
      data: periods.map((p) => ({
        id: p.id,
        code: p.code,
        label: p.label,
        startsOn: iso(p.startsOn),
        endsOn: iso(p.endsOn),
        dueOn: iso(p.dueOn),
        status: p.status,
      })),
    });
  });

  router.get('/me/billing-periods/:id', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const id = uuid.parse(req.params.id);
    const period = await db.billingPeriod.findFirst({
      where: { id, tenantId: ctx.tenantId },
    });
    if (!period) return fail(404, 'Không tìm thấy kỳ hóa đơn.');
    res.setHeader('ETag', `W/"bp-${period.id}-${period.status}"`);
    res.json({
      data: {
        id: period.id,
        code: period.code,
        label: period.label,
        startsOn: iso(period.startsOn),
        endsOn: iso(period.endsOn),
        dueOn: iso(period.dueOn),
        status: period.status,
      },
    });
  });

  router.post('/me/billing-periods', async (req, res) => {
    const input = createBillingPeriodSchema.parse(req.body);
    const period = await mutate(req, 'billing.manage', async (tx, ctx) => {
      const duplicate = await tx.billingPeriod.findFirst({
        where: { tenantId: ctx.tenantId, code: input.code },
      });
      if (duplicate) {
        return fail(409, `Kỳ hóa đơn với mã "${input.code}" đã tồn tại.`);
      }
      const created = await tx.billingPeriod.create({
        data: {
          tenantId: ctx.tenantId,
          code: input.code,
          label: input.label,
          startsOn: new Date(input.startsOn + 'T00:00:00Z'),
          endsOn: new Date(input.endsOn + 'T00:00:00Z'),
          dueOn: new Date(input.dueOn + 'T00:00:00Z'),
        },
      });
      await audit(tx, ctx, 'billing.period.created', created.id);
      return created;
    });
    res.setHeader('ETag', `W/"bp-${period.id}-${period.status}"`);
    res.status(201).json({
      data: {
        id: period.id,
        code: period.code,
        label: period.label,
        startsOn: iso(period.startsOn),
        endsOn: iso(period.endsOn),
        dueOn: iso(period.dueOn),
        status: period.status,
      },
    });
  });

  router.get('/me/meter-readings/options', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const [rooms, billingPeriods, contracts] = await Promise.all([
      db.room.findMany({
        where: { tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
        orderBy: [{ floor: 'asc' }, { code: 'asc' }],
      }),
      db.billingPeriod.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: [{ startsOn: 'desc' }, { createdAt: 'desc' }],
      }),
      db.contract.findMany({
        where: { tenantId: ctx.tenantId, status: { not: 'terminated' } },
        include: { room: true, resident: { include: { user: true } } },
        orderBy: [{ startsOn: 'desc' }],
      }),
    ]);

    res.json({
      data: {
        rooms: rooms.map((r) => ({
          id: r.id,
          code: r.code,
          floor: r.floor,
          operationalStatus: r.operationalStatus,
        })),
        billingPeriods: billingPeriods.map((p) => ({
          id: p.id,
          code: p.code,
          label: p.label,
          startsOn: iso(p.startsOn),
          endsOn: iso(p.endsOn),
          dueOn: iso(p.dueOn),
          status: p.status,
        })),
        contracts: contracts.map((c) => ({
          id: c.id,
          contractCode: 'HD-' + c.id.slice(0, 8).toUpperCase(),
          roomId: c.roomId,
          roomCode: c.room.code,
          residentId: c.residentId,
          residentName: c.resident.user.displayName,
          startsOn: iso(c.startsOn),
          endsOn: iso(c.endsOn),
          status: c.status,
        })),
      },
    });
  });

  router.get('/me/meter-readings/latest', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const roomId = uuid.parse(req.query.roomId);
    const utility =
      req.query.utility === 'electricity' || req.query.utility === 'water'
        ? req.query.utility
        : fail(422, 'Tham số utility phải là electricity hoặc water.');

    const latest = await db.meterReading.findFirst({
      where: { tenantId: ctx.tenantId, roomId, utility },
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      data: latest
        ? {
            previousReadingId: latest.id,
            previousValue: Number(latest.currentValue),
            readAt: latest.readAt.toISOString(),
            lockedForBilling: latest.lockedForBilling,
          }
        : {
            previousReadingId: null,
            previousValue: 0,
            readAt: null,
            lockedForBilling: false,
          },
    });
  });

  router.get('/me/meter-readings/summary', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const readings = await db.meterReading.findMany({
      where: { tenantId: ctx.tenantId },
      select: {
        utility: true,
        consumption: true,
        readAt: true,
        lockedForBilling: true,
        billingPeriod: { select: { startsOn: true } },
      },
      orderBy: [{ readAt: 'asc' }],
    });

    const series = buildUtilityMonthlySeries(
      readings.map((r) => ({
        utility: r.utility,
        consumption: Number(r.consumption),
        readAt: r.readAt,
        billingPeriodStartsOn: r.billingPeriod?.startsOn ?? null,
      })),
    );

    const locked = readings.filter((r) => r.lockedForBilling).length;
    const latestMonth = series[series.length - 1] ?? null;

    res.json({
      data: {
        series,
        latestMonth,
        counts: {
          total: readings.length,
          locked,
          unlocked: readings.length - locked,
        },
      },
    });
  });

  router.get('/me/meter-readings', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const roomId =
      typeof req.query.roomId === 'string' && req.query.roomId
        ? uuid.parse(req.query.roomId)
        : undefined;
    const billingPeriodId =
      typeof req.query.billingPeriodId === 'string' && req.query.billingPeriodId
        ? uuid.parse(req.query.billingPeriodId)
        : undefined;
    const contractId =
      typeof req.query.contractId === 'string' && req.query.contractId
        ? uuid.parse(req.query.contractId)
        : undefined;
    const utility =
      req.query.utility === 'electricity' || req.query.utility === 'water'
        ? req.query.utility
        : undefined;
    const purpose =
      req.query.purpose === 'period_close' || req.query.purpose === 'move_out'
        ? req.query.purpose
        : undefined;
    const locked =
      req.query.locked === 'true' ? true : req.query.locked === 'false' ? false : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const readings = await db.meterReading.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(roomId ? { roomId } : {}),
        ...(billingPeriodId ? { billingPeriodId } : {}),
        ...(contractId ? { contractId } : {}),
        ...(utility ? { utility } : {}),
        ...(purpose ? { purpose } : {}),
        ...(locked !== undefined ? { lockedForBilling: locked } : {}),
      },
      include: meterReadingInclude,
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    });

    const filtered = search
      ? readings.filter((r) => {
          const haystack = [
            r.room.code,
            r.evidenceCode,
            r.actorName,
            r.auditNote ?? '',
            r.billingPeriod?.label ?? '',
            r.billingPeriod?.code ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(search);
        })
      : readings;

    res.json({
      data: filtered.map(serializeMeterReading),
    });
  });

  router.get('/me/meter-readings/:id', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const id = uuid.parse(req.params.id);
    const reading = await db.meterReading.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: meterReadingInclude,
    });
    if (!reading) return fail(404, 'Không tìm thấy bản ghi chỉ số.');
    res.setHeader('ETag', buildReadingEtag(reading));
    res.json({ data: serializeMeterReading(reading) });
  });

  router.post('/me/meter-readings', async (req, res) => {
    const input = createMeterReadingSchema.parse(req.body);
    const readAt = input.readAt ? new Date(input.readAt) : new Date();

    const data = await mutate(req, 'utilities.write', async (tx, ctx) => {
      const room = await tx.room.findFirst({
        where: { id: input.roomId, tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
      });
      if (!room) return fail(404, 'Không tìm thấy phòng đang hoạt động.');

      if (input.purpose === 'period_close' && input.billingPeriodId) {
        const bp = await tx.billingPeriod.findFirst({
          where: { id: input.billingPeriodId, tenantId: ctx.tenantId },
        });
        if (!bp) return fail(404, 'Không tìm thấy kỳ hóa đơn.');

        const existingForPeriod = await tx.meterReading.findFirst({
          where: {
            tenantId: ctx.tenantId,
            roomId: input.roomId,
            billingPeriodId: input.billingPeriodId,
            utility: input.utility,
            purpose: 'period_close',
          },
        });
        if (existingForPeriod) {
          return fail(
            409,
            existingForPeriod.lockedForBilling
              ? 'Chỉ số kỳ này đã khóa để phát hành hóa đơn, không thể ghi đè.'
              : 'Phòng này đã có chỉ số cho kỳ tính phí này. Hãy dùng chức năng điều chỉnh chỉ số.',
          );
        }
      }

      if (input.purpose === 'move_out' && input.contractId) {
        const contract = await tx.contract.findFirst({
          where: {
            id: input.contractId,
            tenantId: ctx.tenantId,
            roomId: input.roomId,
          },
        });
        if (!contract) {
          return fail(404, 'Không tìm thấy hợp đồng khớp với phòng đã chọn.');
        }
        if (contract.status === 'terminated') {
          return fail(409, 'Hợp đồng đã thanh lý, không thể nhập thêm chỉ số trả phòng.');
        }
      }

      let previousReading = null;
      if (input.previousReadingId) {
        previousReading = await tx.meterReading.findFirst({
          where: { id: input.previousReadingId, tenantId: ctx.tenantId },
        });
        if (!previousReading) {
          return fail(404, 'Không tìm thấy bản ghi chỉ số liền trước được liên kết.');
        }
      } else {
        previousReading = await tx.meterReading.findFirst({
          where: { tenantId: ctx.tenantId, roomId: input.roomId, utility: input.utility },
          orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
        });
      }

      if (previousReading) {
        const linkError = validatePreviousReadingLink({
          roomId: input.roomId,
          utility: input.utility,
          previousValue: input.previousValue,
          readAt,
          previousReading: {
            id: previousReading.id,
            roomId: previousReading.roomId,
            utility: previousReading.utility,
            currentValue: Number(previousReading.currentValue),
            readAt: previousReading.readAt,
          },
        });
        if (linkError) return fail(422, linkError);
      }

      const previousValue = previousReading
        ? Number(previousReading.currentValue)
        : roundMeterValue(input.previousValue ?? 0);
      const currentValue = roundMeterValue(input.currentValue);

      const calc = computeConsumption(previousValue, currentValue);
      if (!calc.ok) return fail(422, calc.message);

      const created = await tx.meterReading.create({
        data: {
          tenantId: ctx.tenantId,
          roomId: input.roomId,
          billingPeriodId: input.billingPeriodId ?? null,
          contractId: input.contractId ?? null,
          utility: input.utility,
          purpose: input.purpose,
          previousReadingId: previousReading?.id ?? null,
          previousValue: new Prisma.Decimal(previousValue),
          currentValue: new Prisma.Decimal(currentValue),
          consumption: new Prisma.Decimal(calc.consumption),
          unit: UTILITY_UNITS[input.utility],
          readAt,
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl,
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          auditNote: input.auditNote ?? null,
        },
        include: meterReadingInclude,
      });

      await audit(tx, ctx, 'utilities.reading.recorded', created.id);
      return created;
    });

    res.setHeader('ETag', buildReadingEtag(data));
    res.status(201).json({ data: serializeMeterReading(data) });
  });

  router.patch('/me/meter-readings/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateMeterReadingSchema.parse(req.body);
    const ifMatch = req.get('If-Match')?.trim();

    const data = await mutate(req, 'utilities.write', async (tx, ctx) => {
      const existing = await tx.meterReading.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy bản ghi chỉ số.');

      if (ifMatch && ifMatch !== '*' && ifMatch !== buildReadingEtag(existing)) {
        return fail(412, 'Bản ghi chỉ số đã được cập nhật bởi thao tác khác. Vui lòng tải lại.');
      }

      if (existing.lockedForBilling) {
        return fail(409, 'Chỉ số đã được khóa cho hóa đơn phát hành, không thể chỉnh sửa.');
      }

      const invoiceLineCount = await tx.invoiceLine.count({
        where: {
          meterReadingId: id,
          invoice: { status: { not: 'void' } },
        },
      });
      if (invoiceLineCount > 0) {
        return fail(409, 'Chỉ số đã được gắn vào hóa đơn hợp lệ, không thể chỉnh sửa.');
      }

      const nextCurrentValue = roundMeterValue(input.currentValue);
      const currentChanged =
        Math.abs(nextCurrentValue - Number(existing.currentValue)) > 0.0005;

      if (currentChanged) {
        const dependentReading = await tx.meterReading.findFirst({
          where: { tenantId: ctx.tenantId, previousReadingId: id },
        });
        if (dependentReading) {
          return fail(
            409,
            'Đã có bản ghi chỉ số kỳ sau liên kết tới bản ghi này, không thể sửa chỉ số mới làm lệch chuỗi.',
          );
        }
      }

      let nextPreviousValue = Number(existing.previousValue);
      if (input.previousValue !== undefined) {
        if (
          existing.previousReadingId &&
          Math.abs(roundMeterValue(input.previousValue) - nextPreviousValue) > 0.0005
        ) {
          return fail(
            422,
            'Không thể tự sửa chỉ số cũ khi bản ghi đang liên kết với chỉ số kỳ liền trước.',
          );
        }
        nextPreviousValue = roundMeterValue(input.previousValue);
      }

      const nextReadAt = input.readAt ? new Date(input.readAt) : existing.readAt;
      if (existing.previousReadingId) {
        const prevRef = await tx.meterReading.findFirst({
          where: { id: existing.previousReadingId, tenantId: ctx.tenantId },
        });
        if (prevRef && nextReadAt.getTime() < prevRef.readAt.getTime()) {
          return fail(
            422,
            'Thời điểm ghi chỉ số không được sớm hơn thời điểm của chỉ số liền trước.',
          );
        }
      }

      const calc = computeConsumption(nextPreviousValue, nextCurrentValue);
      if (!calc.ok) return fail(422, calc.message);

      const updated = await tx.meterReading.update({
        where: { id },
        data: {
          previousValue: new Prisma.Decimal(nextPreviousValue),
          currentValue: new Prisma.Decimal(nextCurrentValue),
          consumption: new Prisma.Decimal(calc.consumption),
          readAt: nextReadAt,
          ...(input.evidenceCode ? { evidenceCode: input.evidenceCode } : {}),
          ...(input.evidenceFileName !== undefined
            ? { evidenceFileName: input.evidenceFileName }
            : {}),
          ...(input.evidenceDataUrl !== undefined
            ? { evidenceDataUrl: input.evidenceDataUrl }
            : {}),
          auditNote: input.auditNote,
        },
        include: meterReadingInclude,
      });

      await audit(tx, ctx, 'utilities.reading.updated', id);
      return updated;
    });

    res.setHeader('ETag', buildReadingEtag(data));
    res.json({ data: serializeMeterReading(data) });
  });

  return router;
}
