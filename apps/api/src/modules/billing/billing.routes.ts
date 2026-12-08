import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  day,
  toVietnamMonthKey,
  type PortalActorContext,
  fail,
  isAdminRole,
  iso,
  type PortalContextHelpers,
  type Tx,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { signFileUrlMap } from '../files/index.js';
import {
  calculateProratedAmount,
  calculateUtilityCharge,
  computePeriodProration,
  roundVnd,
} from '../pricing/index.js';
import {
  buildActiveInvoiceSlotKey,
  buildInvoiceEtag,
  buildInvoiceNumber,
  buildReconciliationSeries,
  canVoidInvoice,
  computeOverdueDays,
  deriveInvoiceStatus,
  splitSharedRoomAmountVnd,
} from './billing.domain.js';
import { buildInvoicePdfBuffer } from './billing.pdf.js';
import {
  batchInvoiceSchema,
  listInvoicesQuerySchema,
  voidInvoiceSchema,
} from './billing.schemas.js';

const invoiceInclude = {
  room: true,
  billingPeriod: true,
  contract: true,
  lines: { include: { meterReading: { include: { evidenceFile: true } } } },
  payments: { orderBy: { receivedAt: 'desc' as const }, include: { evidenceFile: true } },
} as const;

const invoiceListInclude = {
  room: true,
  billingPeriod: true,
  contract: true,
  lines: {
    include: {
      meterReading: {
        select: {
          id: true,
          utility: true,
          previousValue: true,
          currentValue: true,
          consumption: true,
          unit: true,
          readAt: true,
          evidenceCode: true,
          evidenceFileId: true,
        },
      },
    },
  },
  payments: {
    orderBy: { receivedAt: 'desc' as const },
    select: {
      id: true,
      channel: true,
      amountVnd: true,
      allocatedVnd: true,
      excessVnd: true,
      receivedAt: true,
      reason: true,
      externalReference: true,
      evidenceCode: true,
      evidenceFileId: true,
      evidenceFileName: true,
      actorName: true,
      excessResolved: true,
      excessResolutionNote: true,
    },
  },
} as const;

type FullInvoice = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;
type ListInvoice = Prisma.InvoiceGetPayload<{ include: typeof invoiceListInclude }>;

async function collectInvoiceEvidenceUrls(invoices: ReadonlyArray<FullInvoice>) {
  const files = invoices.flatMap((inv) => [
    ...inv.lines.map((l) => l.meterReading?.evidenceFile),
    ...inv.payments.map((p) => p.evidenceFile),
  ]);
  return signFileUrlMap(files);
}

export function serializeInvoice(
  inv: FullInvoice | ListInvoice,
  options?: { includeEvidenceData?: boolean; fileUrlMap?: ReadonlyMap<string, string> },
) {
  const includeEvidence = options?.includeEvidenceData !== false;
  const urlMap = options?.fileUrlMap;
  const paidVnd = Number(inv.paidVnd);
  const outstandingVnd = inv.status === 'void' ? 0 : Number(inv.outstandingVnd);
  const today = day();
  const overdueDays =
    inv.status === 'void' ? 0 : computeOverdueDays(inv.dueOn, outstandingVnd, today);
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    roomId: inv.roomId,
    roomCode: inv.room.code,
    contractId: inv.contractId,
    contractCode: 'HD-' + inv.contractId.slice(0, 8).toUpperCase(),
    residentId: inv.residentId,
    primaryPayer: inv.primaryPayerName,
    billingPeriodId: inv.billingPeriodId,
    periodLabel: inv.billingPeriod.code,
    issuedAt: inv.issuedAt.toISOString(),
    currentTotalVnd: Number(inv.currentTotalVnd),
    priorDebtDisplayVnd: Number(inv.priorDebtDisplayVnd),
    paidVnd,
    outstandingVnd,
    dueOn: iso(inv.dueOn),
    overdueDays,
    version: inv.version,
    status: deriveInvoiceStatus(inv.status, paidVnd, outstandingVnd, inv.dueOn, today),
    lines: inv.lines.map((l) => ({
      id: l.id,
      kind: l.kind,
      description: l.description,
      quantity: Number(l.quantity),
      unitLabel: l.unitLabel,
      unitPriceVnd: Number(l.unitPriceVnd),
      amountVnd: Number(l.amountVnd),
      meterEvidence: l.meterReading
        ? {
            readingId: l.meterReading.id,
            utility: l.meterReading.utility,
            previousValue: Number(l.meterReading.previousValue),
            currentValue: Number(l.meterReading.currentValue),
            consumption: Number(l.meterReading.consumption),
            unit: l.meterReading.unit,
            readAt: l.meterReading.readAt.toISOString(),
            evidenceCode: l.meterReading.evidenceCode,
            evidenceFileId: l.meterReading.evidenceFileId ?? null,
            evidencePreviewUrl:
              includeEvidence && l.meterReading.evidenceFileId
                ? (urlMap?.get(l.meterReading.evidenceFileId) ?? null)
                : null,
          }
        : null,
    })),
    payments: inv.payments.map((p) => ({
      id: p.id,
      channel: p.channel,
      amountVnd: Number(p.amountVnd),
      allocatedVnd: Number(p.allocatedVnd),
      excessVnd: Number(p.excessVnd),
      receivedAt: p.receivedAt.toISOString(),
      reason: p.reason,
      externalReference: p.externalReference,
      evidenceCode: p.evidenceCode,
      evidenceFileId: p.evidenceFileId ?? null,
      evidenceFileName: p.evidenceFileName,
      evidencePreviewUrl:
        includeEvidence && p.evidenceFileId
          ? (urlMap?.get(p.evidenceFileId) ?? null)
          : null,
      actorName: p.actorName,
      excessResolved: p.excessResolved,
      excessResolutionNote: p.excessResolutionNote,
    })),
  };
}

async function findActiveTariff(
  tx: Tx,
  tenantId: string,
  utility: 'electricity' | 'water',
  atDate: Date,
) {
  return tx.tariffPlan.findFirst({
    where: {
      tenantId,
      utility,
      validFrom: { lte: atDate },
      OR: [{ validTo: null }, { validTo: { gte: atDate } }],
    },
    include: { tiers: { orderBy: { position: 'asc' } } },
    orderBy: [{ validFrom: 'desc' }, { createdAt: 'desc' }],
  });
}

function formatBasisUnitLabel(billingBasis: string): string {
  if (billingBasis === 'per_room') return 'phòng';
  if (billingBasis === 'per_resident') return 'người';
  if (billingBasis === 'per_vehicle') return 'xe';
  return 'đơn vị';
}

export function createBillingRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.get('/me/invoices/preflight', async (req, res) => {
    const ctx = await context(req, 'billing.read');
    const isAdmin = isAdminRole(ctx.member.role);
    const billingPeriodId = uuid.parse(req.query.billingPeriodId);
    const period = await db.billingPeriod.findFirst({
      where: { id: billingPeriodId, tenantId: ctx.tenantId },
    });
    if (!period) return fail(404, 'Không tìm thấy kỳ hóa đơn.');

    const [
      contracts,
      existingInvoices,
      readings,
      elecTariff,
      waterTariff,
      activeServices,
      contractSubscriptions,
      unbilledTickets,
    ] = await Promise.all([
      db.contract.findMany({
        where: {
          tenantId: ctx.tenantId,
          status: 'active',
          startsOn: { lte: period.endsOn },
          endsOn: { gt: period.startsOn },
        },
        include: { room: true, resident: { include: { user: true } } },
        orderBy: [
          { room: { floor: 'asc' } },
          { room: { code: 'asc' } },
          { startsOn: 'asc' },
          { id: 'asc' },
        ],
      }),
      db.invoice.findMany({
        where: { tenantId: ctx.tenantId, billingPeriodId, status: { not: 'void' } },
        select: { contractId: true, invoiceNumber: true, status: true },
      }),
      db.meterReading.findMany({
        where: { tenantId: ctx.tenantId, billingPeriodId },
      }),
      findActiveTariff(db, ctx.tenantId, 'electricity', period.endsOn),
      findActiveTariff(db, ctx.tenantId, 'water', period.endsOn),
      db.serviceItem.findMany({
        where: { tenantId: ctx.tenantId, active: true },
        include: {
          rates: {
            where: {
              validFrom: { lte: period.endsOn },
              OR: [{ validTo: null }, { validTo: { gte: period.endsOn } }],
            },
            orderBy: { validFrom: 'desc' },
            take: 1,
          },
        },
      }),
      db.contractService
        ? db.contractService.findMany({
            where: { tenantId: ctx.tenantId },
            select: { contractId: true, serviceId: true, quantity: true },
          })
        : Promise.resolve([]),
      db.ticket.findMany({
        where: {
          tenantId: ctx.tenantId,
          costAllocation: 'surcharge',
          surchargeStatus: 'unbilled',
          status: { not: 'cancelled' },
          costVnd: { gt: 0 },
        },
        select: { id: true, contractId: true, costVnd: true },
      }),
    ]);

    const serviceById = new Map(activeServices.map((s) => [s.id, s]));
    const subsByContract = new Map<string, Array<{ serviceId: string; quantity: number }>>();
    for (const sub of contractSubscriptions) {
      const list = subsByContract.get(sub.contractId) ?? [];
      list.push({ serviceId: sub.serviceId, quantity: sub.quantity });
      subsByContract.set(sub.contractId, list);
    }

    const missingTariffs: string[] = [];
    if (!elecTariff) missingTariffs.push('electricity');
    if (!waterTariff) missingTariffs.push('water');

    const roomContractsMap = new Map<string, string[]>();
    for (const c of contracts) {
      const list = roomContractsMap.get(c.roomId) ?? [];
      list.push(c.id);
      roomContractsMap.set(c.roomId, list);
    }

    const issuedMap = new Map(existingInvoices.map((i) => [i.contractId, i]));
    const ready: Array<Record<string, unknown>> = [];
    const pendingMeter: Array<Record<string, unknown>> = [];
    const alreadyIssued: Array<Record<string, unknown>> = [];

    for (const c of contracts) {
      const existing = issuedMap.get(c.id);
      if (existing) {
        alreadyIssued.push({
          contractId: c.id,
          roomCode: c.room.code,
          primaryPayer: c.resident.user.displayName,
          invoiceNumber: existing.invoiceNumber,
          status: existing.status,
        });
        continue;
      }
      const elec = readings.find((r) => r.roomId === c.roomId && r.utility === 'electricity');
      const water = readings.find((r) => r.roomId === c.roomId && r.utility === 'water');
      const missing: string[] = [];
      if (!elec) missing.push('electricity');
      if (!water) missing.push('water');

      if (missing.length > 0) {
        pendingMeter.push({
          contractId: c.id,
          roomId: c.roomId,
          roomCode: c.room.code,
          contractCode: 'HD-' + c.id.slice(0, 8).toUpperCase(),
          primaryPayer: c.resident.user.displayName,
          missingUtilities: missing,
        });
      } else {
        const siblings = roomContractsMap.get(c.roomId) ?? [c.id];
        const slotIndex = Math.max(0, siblings.indexOf(c.id));
        const slotCount = siblings.length;
        const proration = computePeriodProration(
          c.startsOn,
          c.endsOn,
          period.startsOn,
          period.endsOn,
        );

        const baseRentVnd = roundVnd(Number(c.rentAmountVnd));
        const rentVnd = proration.isProrated
          ? calculateProratedAmount(baseRentVnd, proration.activeDays, proration.totalPeriodDays)
          : baseRentVnd;

        const elecCharge = elecTariff
          ? calculateUtilityCharge(
              Number(elec!.consumption),
              elecTariff.pricingMethod as 'fixed' | 'tiered',
              elecTariff.tiers.map((t) => ({
                position: t.position,
                fromQuantity: Number(t.fromQuantity),
                toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
                unitPriceVnd: Number(t.unitPriceVnd),
              })),
              proration,
            )
          : { totalVnd: 0, breakdown: [] };
        const waterCharge = waterTariff
          ? calculateUtilityCharge(
              Number(water!.consumption),
              waterTariff.pricingMethod as 'fixed' | 'tiered',
              waterTariff.tiers.map((t) => ({
                position: t.position,
                fromQuantity: Number(t.fromQuantity),
                toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
                unitPriceVnd: Number(t.unitPriceVnd),
              })),
              proration,
            )
          : { totalVnd: 0, breakdown: [] };

        const elecCost = elecCharge.breakdown.reduce(
          (sum, b) => sum + splitSharedRoomAmountVnd(b.amountVnd, slotIndex, slotCount),
          0,
        );
        const waterCost = waterCharge.breakdown.reduce(
          (sum, b) => sum + splitSharedRoomAmountVnd(b.amountVnd, slotIndex, slotCount),
          0,
        );

        let serviceTotalVnd = 0;
        const contractSubs = subsByContract.get(c.id) ?? [];
        for (const sub of contractSubs) {
          const svc = serviceById.get(sub.serviceId);
          const rate = svc?.rates[0];
          if (!svc || !rate) continue;
          const baseUnitPrice = roundVnd(Number(rate.amountVnd));
          const proratedUnitPrice = proration.isProrated
            ? calculateProratedAmount(
                baseUnitPrice,
                proration.activeDays,
                proration.totalPeriodDays,
              )
            : baseUnitPrice;
          const rawAmount = roundVnd(proratedUnitPrice * sub.quantity);
          const roomSubscribers =
            svc.billingBasis === 'per_room'
              ? siblings.filter((sibId) =>
                  (subsByContract.get(sibId) ?? []).some((s) => s.serviceId === svc.id),
                )
              : [c.id];
          const svcSlotIndex = Math.max(0, roomSubscribers.indexOf(c.id));
          const svcSlotCount = Math.max(1, roomSubscribers.length);
          serviceTotalVnd += splitSharedRoomAmountVnd(rawAmount, svcSlotIndex, svcSlotCount);
        }

        const contractSurcharges = unbilledTickets.filter((t) => t.contractId === c.id);
        const unbilledSurchargeVnd = contractSurcharges.reduce(
          (sum, t) => sum + roundVnd(Number(t.costVnd)),
          0,
        );

        ready.push({
          contractId: c.id,
          contractCode: 'HD-' + c.id.slice(0, 8).toUpperCase(),
          roomId: c.roomId,
          roomCode: c.room.code,
          primaryPayer: c.resident.user.displayName,
          electricityConsumption: Number(elec!.consumption),
          waterConsumption: Number(water!.consumption),
          unbilledSurchargeCount: contractSurcharges.length,
          coTenantSlot: slotIndex + 1,
          coTenantCount: slotCount,
          activeDays: proration.activeDays,
          totalPeriodDays: proration.totalPeriodDays,
          isProrated: proration.isProrated,
          // H2 & docs/ROLES.md: Only Admin receives projected revenue amounts per room/building in preflight
          ...(isAdmin
            ? {
                rentAmountVnd: rentVnd,
                unbilledSurchargeVnd,
                estimatedTotalVnd:
                  rentVnd + elecCost + waterCost + serviceTotalVnd + unbilledSurchargeVnd,
              }
            : {}),
        });
      }
    }

    res.json({
      data: {
        billingPeriod: {
          id: period.id,
          code: period.code,
          label: period.label,
          dueOn: iso(period.dueOn),
        },
        tariffsReady: missingTariffs.length === 0,
        missingTariffs,
        ready,
        pendingMeter,
        alreadyIssued,
      },
    });
  });

  // Summary endpoint with strict RBAC separation (docs/ROLES.md section 4):
  // Manager receives operational status counts ONLY; Admin (landlord) also receives financial reconciliation series & totals.
  router.get('/me/invoices/summary', async (req, res) => {
    const ctx = await context(req, 'billing.read');
    const invoices = await db.invoice.findMany({
      where: { tenantId: ctx.tenantId },
      include: { billingPeriod: true },
      orderBy: [{ issuedAt: 'desc' }],
    });

    const today = day();
    const counts = {
      total: invoices.length,
      paid: 0,
      partially_paid: 0,
      issued: 0,
      overdue: 0,
      void: 0,
    };

    for (const inv of invoices) {
      const paidVnd = Number(inv.paidVnd);
      const outstandingVnd = inv.status === 'void' ? 0 : Number(inv.outstandingVnd);
      const st = deriveInvoiceStatus(inv.status, paidVnd, outstandingVnd, inv.dueOn, today);
      counts[st] += 1;
    }

    if (!isAdminRole(ctx.member.role)) {
      res.json({ data: { counts } });
      return;
    }

    const reconciliationSeries = buildReconciliationSeries(
      invoices.map((inv) => ({
        status: inv.status,
        periodCode: inv.billingPeriod.code,
        periodStartsOn: inv.billingPeriod.startsOn,
        currentTotalVnd: Number(inv.currentTotalVnd),
        paidVnd: Number(inv.paidVnd),
      })),
    );
    const activeInvoices = invoices.filter((i) => i.status !== 'void' && i.status !== 'draft');
    const totalIssuedVnd = activeInvoices.reduce((s, i) => s + Number(i.currentTotalVnd), 0);
    const totalCollectedVnd = activeInvoices.reduce((s, i) => s + Number(i.paidVnd), 0);
    const totalOutstandingVnd = activeInvoices.reduce((s, i) => s + Number(i.outstandingVnd), 0);

    res.json({
      data: {
        counts,
        reconciliationSeries,
        totalIssuedVnd,
        totalCollectedVnd,
        totalOutstandingVnd,
      },
    });
  });

  // Shared issuance logic. Resident callers may only select their own current contracts.
  async function issueBatch(tx: Tx, ctx: PortalActorContext, input: { billingPeriodId: string; contractIds?: string[] | undefined }, residentId?: string) {
      const period = await tx.billingPeriod.findFirst({
        where: { id: input.billingPeriodId, tenantId: ctx.tenantId },
      });
      if (!period) return fail(404, 'Không tìm thấy kỳ hóa đơn.');
      if (period.status !== 'open') {
        return fail(409, 'Kỳ hóa đơn đã đóng, không thể phát hành thêm hóa đơn.');
      }

      const [elecTariff, waterTariff, activeServices, contractSubscriptions] = await Promise.all([
        findActiveTariff(tx, ctx.tenantId, 'electricity', period.endsOn),
        findActiveTariff(tx, ctx.tenantId, 'water', period.endsOn),
        tx.serviceItem.findMany({
          where: { tenantId: ctx.tenantId, active: true },
          include: {
            rates: {
              where: {
                validFrom: { lte: period.endsOn },
                OR: [{ validTo: null }, { validTo: { gte: period.endsOn } }],
              },
              orderBy: { validFrom: 'desc' },
              take: 1,
            },
          },
        }),
        tx.contractService
          ? tx.contractService.findMany({
              where: { tenantId: ctx.tenantId },
              select: { contractId: true, serviceId: true, quantity: true },
            })
          : Promise.resolve([]),
      ]);

      const serviceById = new Map(activeServices.map((s) => [s.id, s]));
      const subsByContract = new Map<string, Array<{ serviceId: string; quantity: number }>>();
      for (const sub of contractSubscriptions) {
        const list = subsByContract.get(sub.contractId) ?? [];
        list.push({ serviceId: sub.serviceId, quantity: sub.quantity });
        subsByContract.set(sub.contractId, list);
      }

      if (!elecTariff || !waterTariff) {
        return fail(422, 'Chưa cấu hình đầy đủ biểu giá điện và nước có hiệu lực cho kỳ này.');
      }

      const allPeriodContracts = await tx.contract.findMany({
        where: {
          tenantId: ctx.tenantId,
          status: 'active',
          startsOn: { lte: period.endsOn },
          endsOn: { gt: period.startsOn },
        },
        include: { room: true, resident: { include: { user: true } } },
        orderBy: [
          { room: { floor: 'asc' } },
          { room: { code: 'asc' } },
          { startsOn: 'asc' },
          { id: 'asc' },
        ],
      });

      const roomContractsMap = new Map<string, string[]>();
      for (const item of allPeriodContracts) {
        const list = roomContractsMap.get(item.roomId) ?? [];
        list.push(item.id);
        roomContractsMap.set(item.roomId, list);
      }

      const selectedSet = input.contractIds ? new Set(input.contractIds) : null;
      const contracts = allPeriodContracts.filter((item) =>
        (!selectedSet || selectedSet.has(item.id)) &&
        (!residentId || (item.residentId === residentId && item.startsOn <= day() && item.endsOn > day())),
      );

      const createdInvoices: FullInvoice[] = [];
      const skippedPendingMeter: Array<{ contractId: string; roomCode: string; reason: string }> =
        [];
      const skippedAlreadyIssued: Array<{
        contractId: string;
        roomCode: string;
        invoiceNumber: string;
      }> = [];

      for (const c of contracts) {
        const exists = await tx.invoice.findFirst({
          where: {
            tenantId: ctx.tenantId,
            billingPeriodId: period.id,
            contractId: c.id,
            status: { not: 'void' },
          },
        });
        if (exists) {
          skippedAlreadyIssued.push({
            contractId: c.id,
            roomCode: c.room.code,
            invoiceNumber: exists.invoiceNumber,
          });
          continue;
        }

        const [elecReading, waterReading, unbilledSurchargeTickets] = await Promise.all([
          tx.meterReading.findFirst({
            where: {
              tenantId: ctx.tenantId,
              billingPeriodId: period.id,
              roomId: c.roomId,
              utility: 'electricity',
              purpose: 'period_close',
              ...(residentId ? { readAt: { lte: new Date() } } : {}),
            },
            orderBy: { readAt: 'desc' },
          }),
          tx.meterReading.findFirst({
            where: {
              tenantId: ctx.tenantId,
              billingPeriodId: period.id,
              roomId: c.roomId,
              utility: 'water',
              purpose: 'period_close',
              ...(residentId ? { readAt: { lte: new Date() } } : {}),
            },
            orderBy: { readAt: 'desc' },
          }),
          tx.ticket.findMany({
            where: {
              tenantId: ctx.tenantId,
              contractId: c.id,
              costAllocation: 'surcharge',
              surchargeStatus: 'unbilled',
              status: { not: 'cancelled' },
              costVnd: { gt: 0 },
            },
            orderBy: { createdAt: 'asc' },
          }),
        ]);

        if (!elecReading || !waterReading) {
          skippedPendingMeter.push({
            contractId: c.id,
            roomCode: c.room.code,
            reason: 'Thiếu chỉ số điện hoặc nước cho kỳ hóa đơn.',
          });
          continue;
        }

        const siblings = roomContractsMap.get(c.roomId) ?? [c.id];
        const slotIndex = Math.max(0, siblings.indexOf(c.id));
        const slotCount = siblings.length;
        const shareSuffix =
          slotCount > 1 ? ` [chia ${slotIndex + 1}/${slotCount} HĐ phòng]` : '';
        const proration = computePeriodProration(
          c.startsOn,
          c.endsOn,
          period.startsOn,
          period.endsOn,
        );
        const prorationSuffix = proration.isProrated
          ? ` [${proration.activeDays}/${proration.totalPeriodDays} ngày]`
          : '';

        const elecCharge = calculateUtilityCharge(
          Number(elecReading.consumption),
          elecTariff.pricingMethod as 'fixed' | 'tiered',
          elecTariff.tiers.map((t) => ({
            position: t.position,
            fromQuantity: Number(t.fromQuantity),
            toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
            unitPriceVnd: Number(t.unitPriceVnd),
          })),
          proration,
        );

        const waterCharge = calculateUtilityCharge(
          Number(waterReading.consumption),
          waterTariff.pricingMethod as 'fixed' | 'tiered',
          waterTariff.tiers.map((t) => ({
            position: t.position,
            fromQuantity: Number(t.fromQuantity),
            toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
            unitPriceVnd: Number(t.unitPriceVnd),
          })),
          proration,
        );

        const baseRentVnd = roundVnd(Number(c.rentAmountVnd));
        const rentVnd = proration.isProrated
          ? calculateProratedAmount(baseRentVnd, proration.activeDays, proration.totalPeriodDays)
          : baseRentVnd;

        const linesData: Array<{
          kind: string;
          description: string;
          quantity: Prisma.Decimal;
          unitLabel: string;
          unitPriceVnd: Prisma.Decimal;
          amountVnd: Prisma.Decimal;
          meterReadingId?: string;
          sourceTicketId?: string;
        }> = [
          {
            kind: 'rent',
            description: `Tiền thuê phòng ${c.room.code} (${period.code})${prorationSuffix}`,
            quantity: new Prisma.Decimal(1),
            unitLabel: proration.isProrated
              ? `${proration.activeDays}/${proration.totalPeriodDays} ngày`
              : 'tháng',
            unitPriceVnd: new Prisma.Decimal(rentVnd),
            amountVnd: new Prisma.Decimal(rentVnd),
          },
        ];

        // H7: Emit per-tier InvoiceLine breakdown so quantity * unitPriceVnd matches amountVnd & preserves tier audit trail
        const buildUtilityLines = (
          kind: 'electricity' | 'water',
          label: string,
          unitLabel: string,
          reading: { id: string; previousValue: Prisma.Decimal; currentValue: Prisma.Decimal; consumption: Prisma.Decimal },
          pricingMethod: string,
          charge: ReturnType<typeof calculateUtilityCharge>,
        ) => {
          if (charge.breakdown.length === 0) {
            linesData.push({
              kind,
              description: `${label} ${period.code} (${Number(reading.previousValue)} → ${Number(reading.currentValue)})${shareSuffix}`,
              quantity: new Prisma.Decimal(0),
              unitLabel,
              unitPriceVnd: new Prisma.Decimal(0),
              amountVnd: new Prisma.Decimal(0),
              meterReadingId: reading.id,
            });
            return;
          }

          const isMultiTier = pricingMethod === 'tiered' && charge.breakdown.length > 1;
          charge.breakdown.forEach((tierItem, idx) => {
            const sharedAmountVnd = splitSharedRoomAmountVnd(
              tierItem.amountVnd,
              slotIndex,
              slotCount,
            );
            const sharedQuantity =
              slotCount > 1
                ? Number((tierItem.quantity / slotCount).toFixed(3))
                : tierItem.quantity;
            const rangeText =
              tierItem.toQuantity === null
                ? `>${tierItem.fromQuantity} ${unitLabel}`
                : `${tierItem.fromQuantity}–${tierItem.toQuantity} ${unitLabel}`;
            const desc = isMultiTier
              ? `${label} ${period.code} — Bậc ${tierItem.position} (${rangeText}, số ${Number(reading.previousValue)} → ${Number(reading.currentValue)})${prorationSuffix}${shareSuffix}`
              : `${label} ${period.code} (${Number(reading.previousValue)} → ${Number(reading.currentValue)})${prorationSuffix}${shareSuffix}`;

            linesData.push({
              kind,
              description: desc.slice(0, 255),
              quantity: new Prisma.Decimal(sharedQuantity),
              unitLabel,
              unitPriceVnd: new Prisma.Decimal(tierItem.unitPriceVnd),
              amountVnd: new Prisma.Decimal(sharedAmountVnd),
              ...(idx === 0 ? { meterReadingId: reading.id } : {}),
            });
          });
        };

        buildUtilityLines(
          'electricity',
          'Tiền điện',
          'kWh',
          elecReading,
          elecTariff.pricingMethod,
          elecCharge,
        );
        buildUtilityLines(
          'water',
          'Tiền nước',
          'm³',
          waterReading,
          waterTariff.pricingMethod,
          waterCharge,
        );

        // H6 & FR.09.3.1: Only bill services explicitly registered on the contract (with registered quantity)
        const usedServiceRateIds: string[] = [];
        const contractSubs = subsByContract.get(c.id) ?? [];
        for (const sub of contractSubs) {
          const svc = serviceById.get(sub.serviceId);
          const rate = svc?.rates[0];
          if (!svc || !rate) continue;
          const baseUnitPrice = roundVnd(Number(rate.amountVnd));
          const effectiveUnitPrice = proration.isProrated
            ? calculateProratedAmount(
                baseUnitPrice,
                proration.activeDays,
                proration.totalPeriodDays,
              )
            : baseUnitPrice;
          const rawSvcAmount = roundVnd(effectiveUnitPrice * sub.quantity);
          const roomSubscribers =
            svc.billingBasis === 'per_room'
              ? siblings.filter((sibId) =>
                  (subsByContract.get(sibId) ?? []).some((s) => s.serviceId === svc.id),
                )
              : [c.id];
          const svcSlotIndex = Math.max(0, roomSubscribers.indexOf(c.id));
          const svcSlotCount = Math.max(1, roomSubscribers.length);
          const svcAmount = splitSharedRoomAmountVnd(rawSvcAmount, svcSlotIndex, svcSlotCount);
          const svcShareSuffix =
            svcSlotCount > 1 ? ` [chia ${svcSlotIndex + 1}/${svcSlotCount} HĐ phòng]` : '';
          linesData.push({
            kind: 'service',
            description: `${svc.name} (${period.code})${prorationSuffix}${svcShareSuffix}`.slice(
              0,
              255,
            ),
            quantity: new Prisma.Decimal(svcSlotCount > 1 ? 1 : sub.quantity),
            unitLabel:
              svcSlotCount > 1
                ? `${sub.quantity} ${formatBasisUnitLabel(svc.billingBasis)} (chia ${svcSlotCount})`
                : formatBasisUnitLabel(svc.billingBasis),
            unitPriceVnd: new Prisma.Decimal(svcSlotCount > 1 ? svcAmount : effectiveUnitPrice),
            amountVnd: new Prisma.Decimal(svcAmount),
          });
          usedServiceRateIds.push(rate.id);
        }

        const billedTicketIds: string[] = [];
        for (const ticket of unbilledSurchargeTickets) {
          const surchargeVnd = roundVnd(Number(ticket.costVnd));
          if (surchargeVnd <= 0) continue;
          linesData.push({
            kind: 'surcharge',
            description: `Phụ thu sửa chữa (${ticket.ticketNumber}): ${ticket.title}`,
            quantity: new Prisma.Decimal(1),
            unitLabel: 'sự cố',
            unitPriceVnd: new Prisma.Decimal(surchargeVnd),
            amountVnd: new Prisma.Decimal(surchargeVnd),
            sourceTicketId: ticket.id,
          });
          billedTicketIds.push(ticket.id);
        }

        const currentTotalVnd = linesData.reduce((sum, l) => sum + Number(l.amountVnd), 0);

        // Prior debt is DISPLAY-ONLY from earlier unpaid non-void invoices; never added to currentTotalVnd!
        const priorUnpaid = await tx.invoice.aggregate({
          where: {
            tenantId: ctx.tenantId,
            contractId: c.id,
            status: { notIn: ['void', 'draft'] },
            outstandingVnd: { gt: 0 },
          },
          _sum: { outstandingVnd: true },
        });
        const priorDebtDisplayVnd = Number(priorUnpaid._sum.outstandingVnd ?? 0);

        let reissueSeq = 1;
        let invoiceNumber = buildInvoiceNumber(period.code, c.room.code, {
          coTenantSlot: slotIndex,
          coTenantCount: slotCount,
          reissueSeq,
        });
        while (
          await tx.invoice.findFirst({
            where: { tenantId: ctx.tenantId, invoiceNumber },
            select: { id: true },
          })
        ) {
          reissueSeq += 1;
          invoiceNumber = buildInvoiceNumber(period.code, c.room.code, {
            coTenantSlot: slotIndex,
            coTenantCount: slotCount,
            reissueSeq,
          });
        }

        const created = await tx.invoice.create({
          data: {
            tenantId: ctx.tenantId,
            invoiceNumber,
            billingPeriodId: period.id,
            roomId: c.roomId,
            contractId: c.id,
            residentId: c.residentId,
            primaryPayerName: c.resident.user.displayName,
            dueOn: period.dueOn,
            currentTotalVnd: new Prisma.Decimal(currentTotalVnd),
            priorDebtDisplayVnd: new Prisma.Decimal(priorDebtDisplayVnd),
            paidVnd: new Prisma.Decimal(0),
            outstandingVnd: new Prisma.Decimal(currentTotalVnd),
            status: 'issued',
            activeSlotKey: buildActiveInvoiceSlotKey(period.id, c.id),
            lines: { create: linesData },
          },
          include: invoiceInclude,
        });

        // Freeze meter readings and mark tariff/service rates & ticket surcharges as used/billed
        await tx.meterReading.updateMany({
          where: { id: { in: [elecReading.id, waterReading.id] } },
          data: { lockedForBilling: true },
        });
        await tx.tariffPlan.updateMany({
          where: { id: { in: [elecTariff.id, waterTariff.id] } },
          data: { usedOnIssuedInvoice: true },
        });
        if (usedServiceRateIds.length > 0) {
          await tx.serviceRate.updateMany({
            where: { id: { in: usedServiceRateIds } },
            data: { usedOnIssuedInvoice: true },
          });
        }
        if (billedTicketIds.length > 0) {
          await tx.ticket.updateMany({
            where: { id: { in: billedTicketIds }, tenantId: ctx.tenantId },
            data: {
              surchargeStatus: 'billed',
              surchargeInvoiceId: created.id,
            },
          });
        }

        await tx.outboxJob.upsert({
          where: {
            tenantId_idempotencyKey: {
              tenantId: ctx.tenantId,
              idempotencyKey: `invoice_pdf:${created.id}`,
            },
          },
          create: {
            tenantId: ctx.tenantId,
            jobType: 'invoice_pdf',
            idempotencyKey: `invoice_pdf:${created.id}`,
            payloadJson: JSON.stringify({
              invoiceId: created.id,
              invoiceNumber: created.invoiceNumber,
            }),
            createdById: ctx.user.id,
          },
          update: {},
        });

        // Private in-app notification, one per issued invoice (same UUID).
        const amountFor = (kind: string) => linesData.filter(line => line.kind === kind)
          .reduce((sum, line) => sum + Number(line.amountVnd), 0);
        const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' đ';
        const body = [
          'Phòng ' + c.room.code + ' · Kỳ ' + period.code,
          'Tiền phòng: ' + vnd(amountFor('rent')),
          'Tiền điện: ' + vnd(amountFor('electricity')),
          'Tiền nước: ' + vnd(amountFor('water')),
          'Dịch vụ và phụ phí: ' + vnd(amountFor('service') + amountFor('surcharge')),
          'Tổng hóa đơn: ' + vnd(currentTotalVnd),
          'Hạn thanh toán: ' + period.dueOn.toISOString().slice(0,10),
          'Mở phần hóa đơn trên trang chủ để xem chi tiết và thanh toán.',
        ].join('\n');
        await tx.notice.create({data:{
          id:created.id, tenantId:ctx.tenantId, title:'Hóa đơn ' + period.code + ' · Phòng ' + c.room.code,
          body, importance:'normal', targetScope:'selected_residents', recipientSnapshotted:true,
          status:'published', publishedAt:created.issuedAt, visibleFrom:created.issuedAt,
          publishedById:ctx.user.id, publishedByName:'Hệ thống HKDN',
          recipients:{create:{residentId:c.residentId,userId:c.resident.userId,residentName:c.resident.user.displayName,roomCode:c.room.code,floor:c.room.floor}},
        }});
        await audit(tx, ctx, 'billing.invoice.issued', created.id);
        createdInvoices.push(created);
      }

      return {
        issued: createdInvoices.map((inv) => serializeInvoice(inv)),
        skippedPendingMeter,
        skippedAlreadyIssued,
      };
  }

  router.post('/me/invoices/batch', async (req, res) => {
    const input = batchInvoiceSchema.parse(req.body);
    const result = await mutate(req, 'billing.manage', (tx, ctx) => issueBatch(tx, ctx, input));
    res.status(201).json({ data: result });
  });

  router.post('/me/billing-periods/:id/close', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const data = await mutate(req, 'billing.manage', async (tx, ctx) => {
      const period = await tx.billingPeriod.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!period) return fail(404, 'Không tìm thấy kỳ hóa đơn.');
      if (period.status === 'closed') {
        return fail(409, 'Kỳ hóa đơn đã được đóng trước đó.');
      }
      const closed = await tx.billingPeriod.update({
        where: { id: period.id },
        data: { status: 'closed' },
      });
      await audit(tx, ctx, 'billing.period.closed', closed.id);
      return {
        id: closed.id,
        code: closed.code,
        label: closed.label,
        status: closed.status,
      };
    });
    res.json({ data });
  });

  // Residents may only query already-issued invoices for the current month; never trigger batch issuance.
  router.post('/me/resident/invoices/current', async (req, res) => {
    const ctx = await context(req, 'resident.invoices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');
    const period = await db.billingPeriod.findFirst({
      where: { tenantId: ctx.tenantId, code: toVietnamMonthKey(), startsOn: { lte: day() } },
    });
    if (!period) return fail(409, 'Chủ trọ chưa mở kỳ tính phí tháng này.');

    const existingInvoices = await db.invoice.findMany({
      where: {
        tenantId: ctx.tenantId,
        billingPeriodId: period.id,
        contract: { residentId: resident.id },
        status: { notIn: ['draft', 'void'] },
      },
      include: invoiceInclude,
      orderBy: { issuedAt: 'desc' },
    });
    if (!existingInvoices.length) {
      return fail(409, 'Ban quản lý chưa phát hành hóa đơn kỳ này. Vui lòng chờ thông báo từ chủ trọ.');
    }
    const fileUrlMap = await collectInvoiceEvidenceUrls(existingInvoices);
    res.status(200).json({
      data: {
        issued: existingInvoices.map((inv) => serializeInvoice(inv, { fileUrlMap })),
        skippedPendingMeter: [],
        skippedAlreadyIssued: existingInvoices.map((inv) => ({
          contractId: inv.contractId,
          roomCode: inv.room.code,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
        })),
      },
    });
  });

  router.get('/me/invoices', async (req, res) => {
    const ctx = await context(req, 'billing.read');
    const query = listInvoicesQuerySchema.parse(req.query);
    const invoices = await db.invoice.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(query.billingPeriodId ? { billingPeriodId: query.billingPeriodId } : {}),
        ...(query.roomId ? { roomId: query.roomId } : {}),
        ...(query.contractId ? { contractId: query.contractId } : {}),
      },
      include: invoiceListInclude,
      orderBy: [{ issuedAt: 'desc' }],
    });

    let serialized = invoices.map((inv) =>
      serializeInvoice(inv, { includeEvidenceData: false }),
    );
    if (query.status) {
      serialized = serialized.filter((item) => item.status === query.status);
    }
    if (query.search) {
      const q = query.search.toLowerCase();
      serialized = serialized.filter(
        (item) =>
          item.invoiceNumber.toLowerCase().includes(q) ||
          item.roomCode.toLowerCase().includes(q) ||
          item.primaryPayer.toLowerCase().includes(q) ||
          item.periodLabel.toLowerCase().includes(q),
      );
    }

    const total = serialized.length;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const safePage = Math.min(query.page, totalPages);
    const offset = (safePage - 1) * query.pageSize;
    const paged = serialized.slice(offset, offset + query.pageSize);

    res.json({
      data: paged,
      pagination: {
        page: safePage,
        pageSize: query.pageSize,
        total,
        totalPages,
        hasMore: safePage < totalPages,
      },
    });
  });

  router.get('/me/invoices/:id', async (req, res) => {
    const ctx = await context(req, 'billing.read');
    const id = uuid.parse(req.params.id);
    const inv = await db.invoice.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: invoiceInclude,
    });
    if (!inv) return fail(404, 'Không tìm thấy hóa đơn.');
    const fileUrlMap = await collectInvoiceEvidenceUrls([inv]);
    res.setHeader('ETag', buildInvoiceEtag(inv));
    res.json({ data: serializeInvoice(inv, { fileUrlMap }) });
  });

  // Void an unpaid issued invoice (H1: Admin-only 'billing.void'; FR.02.1.1: terminal state)
  router.post('/me/invoices/:id/void', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = voidInvoiceSchema.parse(req.body);
    const ifMatch = req.get('if-match')?.trim();

    const updated = await mutate(req, 'billing.void', async (tx, ctx) => {
      const inv = await tx.invoice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: invoiceInclude,
      });
      if (!inv) return fail(404, 'Không tìm thấy hóa đơn.');

      const currentEtag = buildInvoiceEtag(inv);
      if (!ifMatch || ifMatch === '*' || ifMatch !== currentEtag) {
        return fail(412, 'Hóa đơn yêu cầu If-Match phiên bản hợp lệ. Vui lòng tải lại trước khi hủy.');
      }

      const check = canVoidInvoice({
        status: inv.status,
        paidVnd: Number(inv.paidVnd),
        paymentCount: inv.payments.length,
      });
      if (!check.ok) {
        return fail(409, check.reason);
      }

      const voided = await tx.invoice.update({
        where: { id: inv.id },
        data: {
          status: 'void',
          activeSlotKey: null,
          outstandingVnd: new Prisma.Decimal(0),
          version: { increment: 1 },
        },
        include: invoiceInclude,
      });

      // Return any ticket surcharges billed on this voided invoice back to 'unbilled'
      await tx.ticket.updateMany({
        where: { tenantId: ctx.tenantId, surchargeInvoiceId: inv.id },
        data: {
          surchargeStatus: 'unbilled',
          surchargeInvoiceId: null,
        },
      });

      // Unlock meter readings linked to this invoice if no other non-void invoice references them
      const readingIds = inv.lines
        .map((l) => l.meterReadingId)
        .filter((rid): rid is string => Boolean(rid));
      for (const readingId of readingIds) {
        const otherRefs = await tx.invoiceLine.count({
          where: {
            meterReadingId: readingId,
            invoiceId: { not: inv.id },
            invoice: { status: { not: 'void' } },
          },
        });
        if (otherRefs === 0) {
          await tx.meterReading.updateMany({
            where: { id: readingId, tenantId: ctx.tenantId },
            data: { lockedForBilling: false },
          });
        }
      }

      await tx.paymentRequest?.updateMany?.({
        where: {
          tenantId: ctx.tenantId,
          invoiceId: inv.id,
          status: { in: ['pending', 'awaiting_bank'] },
        },
        data: {
          status: 'rejected',
          decisionNote: 'Hóa đơn đã bị hủy.',
          decidedAt: new Date(),
          decidedById: ctx.user.id,
        },
      });

      await tx.notice.updateMany({
        where:{id:inv.id,tenantId:ctx.tenantId,publishedByName:'Hệ thống HKDN',status:'published'},
        data:{status:'withdrawn',withdrawnAt:new Date(),withdrawnById:ctx.user.id,withdrawnByName:ctx.user.displayName,withdrawalReason:'Hóa đơn đã hủy'},
      });
      await audit(tx, ctx, 'billing.invoice.voided', `${inv.id}:${input.reason.slice(0, 120)}`);
      return voided;
    });

    const fileUrlMap = await collectInvoiceEvidenceUrls([updated]);
    res.setHeader('ETag', buildInvoiceEtag(updated));
    res.json({ data: serializeInvoice(updated, { fileUrlMap }) });
  });

  // Resident view: only own non-draft invoices + meter evidence
  router.get('/me/resident/invoices', async (req, res) => {
    const ctx = await context(req, 'resident.invoices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');
    const invoices = await db.invoice.findMany({
      where: {
        tenantId: ctx.tenantId,
        residentId: resident.id,
        status: { not: 'draft' },
      },
      include: invoiceInclude,
      orderBy: [{ issuedAt: 'desc' }],
    });
    const fileUrlMap = await collectInvoiceEvidenceUrls(invoices);
    res.json({ data: invoices.map((inv) => serializeInvoice(inv, { fileUrlMap })) });
  });

  // Printable document / PDF payload for both Admin/Manager and owning Resident
  router.get('/me/invoices/:id/pdf', async (req, res) => {
    const ctx = await context(req, 'organization.read');
    const id = uuid.parse(req.params.id);
    const inv = await db.invoice.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: invoiceInclude,
    });
    if (!inv) return fail(404, 'Không tìm thấy hóa đơn.');
    if (ctx.member.role === 'resident') {
      if (inv.status === 'draft') {
        return fail(403, 'Cư dân không được xem hóa đơn nháp.');
      }
      const resident = await db.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id },
      });
      if (!resident || inv.residentId !== resident.id) {
        return fail(403, 'Bạn chỉ có quyền xem hóa đơn của chính mình.');
      }
    }
    const fileUrlMap = await collectInvoiceEvidenceUrls([inv]);
    const serialized = serializeInvoice(inv, { fileUrlMap });
    const wantsBinaryPdf =
      req.query.format === 'pdf' ||
      (req.get('accept') ?? '').toLowerCase().includes('application/pdf');

    if (wantsBinaryPdf) {
      const pdfBuffer = buildInvoicePdfBuffer({
        organizationName: ctx.member.tenant.name,
        organizationAddress: ctx.member.tenant.address,
        invoice: serialized,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${inv.invoiceNumber}.pdf"`,
      );
      res.status(200).send(pdfBuffer);
      return;
    }

    res.json({
      data: {
        documentType: 'invoice_printable',
        generatedAt: new Date().toISOString(),
        organizationName: ctx.member.tenant.name,
        organizationAddress: ctx.member.tenant.address,
        invoice: serialized,
      },
    });
  });

  return router;
}
