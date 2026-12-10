import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  fail,
  isAdminRole,
  iso,
  permissions,
  type PortalContextHelpers,
  type Tx,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { z } from 'zod';
import { calculateUtilityCharge } from '../pricing/index.js';
import { assertAvailableFile, signFileUrl } from '../files/index.js';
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
  listMeterReadingsQuerySchema,
  updateMeterReadingSchema,
} from './utilities.schemas.js';

const meterReadingInclude = {
  room: true,
  billingPeriod: true,
  contract: { include: { resident: { include: { user: true } } } },
  evidenceFile: true,
} as const;

const meterReadingListSelect = {
  id: true,
  tenantId: true,
  roomId: true,
  billingPeriodId: true,
  contractId: true,
  utility: true,
  purpose: true,
  previousReadingId: true,
  previousValue: true,
  currentValue: true,
  consumption: true,
  unit: true,
  readAt: true,
  evidenceCode: true,
  evidenceFileName: true,
  evidenceFileId: true,
  lockedForBilling: true,
  actorId: true,
  actorName: true,
  updatedById: true,
  updatedByName: true,
  auditNote: true,
  createdAt: true,
  updatedAt: true,
  room: true,
  billingPeriod: true,
  contract: { include: { resident: { include: { user: true } } } },
} as const;

type FullMeterReading = Prisma.MeterReadingGetPayload<{ include: typeof meterReadingInclude }>;
type ListMeterReading = Prisma.MeterReadingGetPayload<{ select: typeof meterReadingListSelect }>;

async function serializeMeterReading(
  r: FullMeterReading | ListMeterReading,
  options?: { includeEvidenceData?: boolean },
) {
  const contractCode = r.contractId ? 'HD-' + r.contractId.slice(0, 8).toUpperCase() : null;
  const periodLabel =
    r.billingPeriod?.label ??
    r.billingPeriod?.code ??
    (r.purpose === 'move_out'
      ? `Trả phòng${contractCode ? ` · ${contractCode}` : ''}`
      : 'Chốt kỳ');
  const evidencePreviewUrl =
    options?.includeEvidenceData === false
      ? null
      : 'evidenceFile' in r
        ? await signFileUrl(r.evidenceFile)
        : null;

  return {
    id: r.id,
    etag: buildReadingEtag(r),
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
    evidenceFileId: r.evidenceFileId ?? null,
    evidenceFileName: r.evidenceFileName,
    evidencePreviewUrl,
    lockedForBilling: r.lockedForBilling,
    actorId: r.actorId,
    actorName: r.actorName,
    updatedById: r.updatedById ?? null,
    updatedByName: r.updatedByName ?? null,
    auditNote: r.auditNote,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt ? r.updatedAt.toISOString() : r.createdAt.toISOString(),
  };
}

export interface RoomReadingsActor {
  role: string;
  status?: string;
}

export interface GetLatestRoomReadingsOptions {
  purpose?: 'period_close' | 'move_out';
  contractId?: string;
}

export async function getLatestRoomReadings(
  db: Pick<Tx, 'meterReading'>,
  actor: RoomReadingsActor,
  tenantId: string,
  roomId: string,
  options?: GetLatestRoomReadingsOptions,
) {
  if (
    (actor.status && actor.status !== 'active') ||
    !permissions(actor.role).includes('utilities.read')
  ) {
    return fail(403, 'Bạn không có quyền truy vấn chỉ số điện nước của phòng.');
  }

  const baseFilter = {
    tenantId,
    roomId,
    ...(options?.purpose ? { purpose: options.purpose } : {}),
    ...(options?.contractId ? { contractId: options.contractId } : {}),
  };

  const [electricity, water] = await Promise.all([
    db.meterReading.findFirst({
      where: { ...baseFilter, utility: 'electricity' },
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    }),
    db.meterReading.findFirst({
      where: { ...baseFilter, utility: 'water' },
      orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);
  return {
    electricity: electricity
      ? {
          id: electricity.id,
          purpose: electricity.purpose,
          contractId: electricity.contractId,
          currentValue: Number(electricity.currentValue),
          consumption: Number(electricity.consumption),
          readAt: electricity.readAt.toISOString(),
          lockedForBilling: electricity.lockedForBilling,
        }
      : null,
    water: water
      ? {
          id: water.id,
          purpose: water.purpose,
          contractId: water.contractId,
          currentValue: Number(water.currentValue),
          consumption: Number(water.consumption),
          readAt: water.readAt.toISOString(),
          lockedForBilling: water.lockedForBilling,
        }
      : null,
  };
}

function vietnamReadingDate(timestamp: Date) {
  const local = new Date(timestamp.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

async function findAutomaticReadingPeriod(tx: Tx, tenantId: string, timestamp: Date) {
  const date = vietnamReadingDate(timestamp);
  const matching = await tx.billingPeriod.findFirst({
    where: { tenantId, startsOn: { lte: date }, endsOn: { gte: date } },
    orderBy: [{ startsOn: 'desc' }, { id: 'desc' }],
  });
  if (matching) return matching;

  const schedule = await tx.organization.findUniqueOrThrow({
    where: { id: tenantId },
    select: { billingCloseDay: true, dueDays: true },
  });
  const year = date.getUTCFullYear();
  const closeDay = Math.min(28, Math.max(1, schedule.billingCloseDay));
  const month = date.getUTCMonth() + (date.getUTCDate() > closeDay ? 1 : 0);
  const endsOn = new Date(Date.UTC(year, month, closeDay));
  const code = endsOn.toISOString().slice(0, 7);
  const existing = await tx.billingPeriod.findFirst({ where: { tenantId, code } });
  if (existing) return existing;
  return tx.billingPeriod.create({
    data: {
      tenantId,
      code,
      label: 'Tháng ' + code.slice(5) + '/' + code.slice(0, 4),
      startsOn: new Date(Date.UTC(year, month - 1, closeDay + 1)),
      endsOn,
      dueOn: new Date(Date.UTC(year, month, closeDay + schedule.dueDays)),
    },
  });
}

async function estimateUtilityCost(db:Pick<Tx,'tariffPlan'>,tenantId:string,utility:UtilityType,consumption:number,atDate:Date){
  const tariff=await db.tariffPlan.findFirst({where:{tenantId,utility,validFrom:{lte:atDate},OR:[{validTo:null},{validTo:{gte:atDate}}]},include:{tiers:{orderBy:{position:'asc'}}},orderBy:[{validFrom:'desc'},{createdAt:'desc'}]});
  if(!tariff||!tariff.tiers.length)return null;
  const result=calculateUtilityCharge(consumption,tariff.pricingMethod as 'fixed'|'tiered',tariff.tiers.map(t=>({position:t.position,fromQuantity:Number(t.fromQuantity),toQuantity:t.toQuantity===null?null:Number(t.toQuantity),unitPriceVnd:Number(t.unitPriceVnd)})));
  return {amountVnd:result.totalVnd,pricingMethod:tariff.pricingMethod,unitPriceVnd:tariff.pricingMethod==='fixed'?Number(tariff.tiers[0]!.unitPriceVnd):null};
}
export function createUtilitiesRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Preview room-level utility cost using the same tariffs and rounding as billing.
  router.get('/me/meter-readings/estimate',async(req,res)=>{
    const ctx=await context(req,'utilities.read');
    const input=z.object({utility:z.enum(['electricity','water']),consumption:z.coerce.number().finite().min(0).max(999999999),billingPeriodId:uuid.optional(),readAt:z.string().datetime().optional()}).parse(req.query);
    const period=input.billingPeriodId?await db.billingPeriod.findFirst({where:{id:input.billingPeriodId,tenantId:ctx.tenantId}}):null;
    if(input.billingPeriodId&&!period)return fail(404,'Không tìm thấy kỳ tính phí.');
    const data=await estimateUtilityCost(db,ctx.tenantId,input.utility,input.consumption,period?.endsOn??vietnamReadingDate(input.readAt?new Date(input.readAt):new Date()));
    res.json({data});
  });

  // Resident access is restricted to the room and lease of the signed-in resident.
  router.get('/me/resident/meter-readings',async(req,res)=>{
    const ctx=await context(req,'resident.invoices.read');
    const resident=await db.resident.findFirst({where:{tenantId:ctx.tenantId,userId:ctx.user.id,status:'active'},select:{id:true}});
    if(!resident)return res.json({data:[]});
    const now=new Date();
    const today=new Date(now.toISOString().slice(0,10)+'T00:00:00Z');
    const contract=await db.contract.findFirst({where:{tenantId:ctx.tenantId,residentId:resident.id,status:'active',startsOn:{lte:today}},orderBy:{startsOn:'desc'}});
    if(!contract)return res.json({data:[]});
    const readings=await db.meterReading.findMany({
      where:{tenantId:ctx.tenantId,roomId:contract.roomId,purpose:'period_close',lockedForBilling:true,readAt:{gte:contract.startsOn,lte:now},billingPeriod:{endsOn:{gte:contract.startsOn}}},
      include:{billingPeriod:true,room:{select:{code:true}},invoiceLines:{where:{invoice:{tenantId:ctx.tenantId,residentId:resident.id,contractId:contract.id,status:{notIn:['draft','void']}}},select:{invoice:{select:{id:true,lines:{select:{kind:true,amountVnd:true}}}}}}},
      orderBy:[{readAt:'desc'},{createdAt:'desc'}],take:24,
    });
    const data=await Promise.all(readings.map(async r=>{
      // Only the first tier references the meter. Sum ALL lines of the same utility
      // on the resident's linked, non-void invoice; deduplicate invoice IDs.
      const linkedInvoices = new Map(r.invoiceLines.map(line => [line.invoice.id, line.invoice]));
      const actual = linkedInvoices.size > 0;
      const billedAmount = [...linkedInvoices.values()].flatMap(invoice => invoice.lines)
        .filter(line => line.kind === r.utility).reduce((sum, line) => sum + Number(line.amountVnd), 0);
      const estimate=actual?null:await estimateUtilityCost(db,ctx.tenantId,r.utility as UtilityType,Number(r.consumption),r.billingPeriod?.endsOn??r.readAt);
      return {id:r.id,roomCode:r.room.code,utility:r.utility,periodCode:r.billingPeriod?.code??r.readAt.toISOString().slice(0,7),periodLabel:r.billingPeriod?.label??r.readAt.toISOString().slice(0,7),previousValue:Number(r.previousValue),currentValue:Number(r.currentValue),consumption:Number(r.consumption),unit:r.unit,readAt:r.readAt.toISOString(),amountVnd:actual?billedAmount:estimate?.amountVnd??null,billed:actual};
    }));
    res.json({data});
  });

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
    const period = await mutate(req, 'billing.periods.manage', async (tx, ctx) => {
      const input = createBillingPeriodSchema.parse(req.body);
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
    const [org, rooms, billingPeriods, contracts] = await Promise.all([
      db.organization.findUnique({
        where: { id: ctx.tenantId },
        select: { billingCloseDay: true, dueDays: true },
      }),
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
        schedule: {
          billingCloseDay: org?.billingCloseDay ?? 25,
          dueDays: org?.dueDays ?? 5,
        },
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

    const locked = readings.filter((r) => r.lockedForBilling).length;
    const counts = {
      total: readings.length,
      locked,
      unlocked: readings.length - locked,
    };

    // H2 & docs/ROLES.md section 4: Manager only receives operational counts, not whole-building consumption aggregates.
    if (!isAdminRole(ctx.member.role)) {
      res.json({
        data: {
          counts,
        },
      });
      return;
    }

    const series = buildUtilityMonthlySeries(
      readings.map((r) => ({
        utility: r.utility,
        consumption: Number(r.consumption),
        readAt: r.readAt,
        billingPeriodStartsOn: r.billingPeriod?.startsOn ?? null,
      })),
    );
    const latestMonth = series[series.length - 1] ?? null;

    res.json({
      data: {
        series,
        latestMonth,
        counts,
      },
    });
  });

  router.get('/me/meter-readings', async (req, res) => {
    const ctx = await context(req, 'utilities.read');
    const query = listMeterReadingsQuerySchema.parse(req.query);
    const locked =
      query.locked === 'true' ? true : query.locked === 'false' ? false : undefined;
    const search = query.search ? query.search.toLowerCase() : '';

    const readings = await db.meterReading.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(query.roomId ? { roomId: query.roomId } : {}),
        ...(query.billingPeriodId ? { billingPeriodId: query.billingPeriodId } : {}),
        ...(query.contractId ? { contractId: query.contractId } : {}),
        ...(query.utility ? { utility: query.utility } : {}),
        ...(query.purpose ? { purpose: query.purpose } : {}),
        ...(locked !== undefined ? { lockedForBilling: locked } : {}),
      },
      select: meterReadingListSelect,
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

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const safePage = Math.min(query.page, totalPages);
    const offset = (safePage - 1) * query.pageSize;
    const paged = filtered.slice(offset, offset + query.pageSize);

    res.json({
      data: await Promise.all(
        paged.map((r) => serializeMeterReading(r, { includeEvidenceData: false })),
      ),
      pagination: {
        page: safePage,
        pageSize: query.pageSize,
        total,
        totalPages,
        hasMore: safePage < totalPages,
      },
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
    res.json({ data: await serializeMeterReading(reading) });
  });

  router.post('/me/meter-readings', async (req, res) => {
    const input = createMeterReadingSchema.parse(req.body);
    const readAt = input.readAt ? new Date(input.readAt) : new Date();

    const data = await mutate(req, 'utilities.write', async (tx, ctx) => {
      const room = await tx.room.findFirst({
        where: { id: input.roomId, tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
      });
      if (!room) return fail(404, 'Không tìm thấy phòng đang hoạt động.');

      let billingPeriodId = input.billingPeriodId ?? null;
      if (input.purpose === 'period_close') {
        const bp = input.autoBillingPeriod && !billingPeriodId
          ? await findAutomaticReadingPeriod(tx, ctx.tenantId, readAt)
          : await tx.billingPeriod.findFirst({ where: { id: billingPeriodId ?? '', tenantId: ctx.tenantId } });
        if (bp) billingPeriodId = bp.id;
        if (!bp) return fail(404, 'Không tìm thấy kỳ hóa đơn.');
        if (bp.status !== 'open') {
          return fail(409, 'Kỳ hóa đơn đã đóng, không thể ghi thêm chỉ số.');
        }

        const existingForPeriod = await tx.meterReading.findFirst({
          where: {
            tenantId: ctx.tenantId,
            roomId: input.roomId,
            billingPeriodId: bp.id,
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

        const existingMoveOut = await tx.meterReading.findFirst({
          where: {
            tenantId: ctx.tenantId,
            roomId: input.roomId,
            contractId: input.contractId,
            utility: input.utility,
            purpose: 'move_out',
          },
        });
        if (existingMoveOut) {
          return fail(
            409,
            existingMoveOut.lockedForBilling
              ? 'Chỉ số chốt trả phòng cho hợp đồng này đã khóa, không thể ghi đè.'
              : 'Hợp đồng này đã có chỉ số chốt trả phòng cho loại điện/nước này. Hãy dùng chức năng điều chỉnh chỉ số.',
          );
        }
      }

      // H9: Enforce strict linear reading chain — never allow linking to an older reading to bypass non-negative consumption
      const latestReading = await tx.meterReading.findFirst({
        where: { tenantId: ctx.tenantId, roomId: input.roomId, utility: input.utility },
        orderBy: [{ readAt: 'desc' }, { createdAt: 'desc' }],
      });

      if (input.previousReadingId) {
        if (!latestReading) {
          const linked = await tx.meterReading.findFirst({
            where: { id: input.previousReadingId, tenantId: ctx.tenantId },
          });
          if (!linked) {
            return fail(404, 'Không tìm thấy bản ghi chỉ số liền trước được liên kết.');
          }
          return fail(422, 'Chỉ số trước được liên kết không thuộc cùng phòng hoặc cùng loại điện/nước.');
        }
        if (input.previousReadingId !== latestReading.id) {
          const existsInTenant = await tx.meterReading.findFirst({
            where: { id: input.previousReadingId, tenantId: ctx.tenantId },
          });
          if (!existsInTenant) {
            return fail(404, 'Không tìm thấy bản ghi chỉ số liền trước được liên kết.');
          }
          if (existsInTenant.roomId !== input.roomId || existsInTenant.utility !== input.utility) {
            return fail(422, 'Chỉ số trước được liên kết không thuộc cùng phòng hoặc cùng loại công tơ.');
          }
          return fail(
            409,
            'Chỉ số liền trước phải là bản ghi mới nhất của phòng này, không được bỏ qua kỳ giữa.',
          );
        }
      }

      const previousReading = latestReading;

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

      if(!previousReading && input.previousValue===undefined)return fail(422,"Vui lòng nhập chỉ số cũ thực tế cho lần ghi đầu tiên.");
      const previousValue = previousReading
        ? Number(previousReading.currentValue)
        : roundMeterValue(input.previousValue ?? 0);
      const currentValue = roundMeterValue(input.currentValue);

      const calc = computeConsumption(previousValue, currentValue);
      if (!calc.ok) return fail(422, calc.message);

      const evidenceFile = await assertAvailableFile(tx, {
        fileId: input.evidenceFileId,
        tenantId: ctx.tenantId,
        allowedPurposes: ['meter_evidence'],
      });

      const created = await tx.meterReading.create({
        data: {
          tenantId: ctx.tenantId,
          roomId: input.roomId,
          billingPeriodId,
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
          evidenceFileName: input.evidenceFileName ?? evidenceFile.fileName,
          evidenceFileId: evidenceFile.id,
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
    res.status(201).json({ data: await serializeMeterReading(data) });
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

      if (ifMatch && (ifMatch === '*' || ifMatch !== buildReadingEtag(existing))) {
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

      const verifiedEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['meter_evidence'],
          })
        : null;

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
            : verifiedEvidence
              ? { evidenceFileName: verifiedEvidence.fileName }
              : {}),
          ...(verifiedEvidence ? { evidenceFileId: verifiedEvidence.id } : {}),
          updatedById: ctx.user.id,
          updatedByName: ctx.user.displayName,
          updatedAt: new Date(),
          auditNote: input.auditNote,
        },
        include: meterReadingInclude,
      });

      await audit(tx, ctx, 'utilities.reading.updated', id);
      return updated;
    });

    res.setHeader('ETag', buildReadingEtag(data));
    res.json({ data: await serializeMeterReading(data) });
  });

  return router;
}
