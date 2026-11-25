import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { day, fail, iso, type PortalContextHelpers, type Tx } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { calculateUtilityCharge, roundVnd } from '../pricing/index.js';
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
import {
  batchInvoiceSchema,
  listInvoicesQuerySchema,
  voidInvoiceSchema,
} from './billing.schemas.js';

const invoiceInclude = {
  room: true,
  billingPeriod: true,
  contract: true,
  lines: { include: { meterReading: true } },
  payments: { orderBy: { receivedAt: 'desc' as const } },
} as const;

type FullInvoice = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;

export function serializeInvoice(inv: FullInvoice) {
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
            evidencePreviewUrl: l.meterReading.evidenceDataUrl,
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
      evidenceFileName: p.evidenceFileName,
      evidencePreviewUrl: p.evidenceDataUrl,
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

export function createBillingRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.get('/me/invoices/preflight', async (req, res) => {
    const ctx = await context(req, 'billing.read');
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

        const rentVnd = roundVnd(Number(c.rentAmountVnd));
        const fullElecCost = elecTariff
          ? calculateUtilityCharge(
              Number(elec!.consumption),
              elecTariff.pricingMethod as 'fixed' | 'tiered',
              elecTariff.tiers.map((t) => ({
                position: t.position,
                fromQuantity: Number(t.fromQuantity),
                toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
                unitPriceVnd: Number(t.unitPriceVnd),
              })),
            ).totalVnd
          : 0;
        const fullWaterCost = waterTariff
          ? calculateUtilityCharge(
              Number(water!.consumption),
              waterTariff.pricingMethod as 'fixed' | 'tiered',
              waterTariff.tiers.map((t) => ({
                position: t.position,
                fromQuantity: Number(t.fromQuantity),
                toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
                unitPriceVnd: Number(t.unitPriceVnd),
              })),
            ).totalVnd
          : 0;

        const elecCost = splitSharedRoomAmountVnd(fullElecCost, slotIndex, slotCount);
        const waterCost = splitSharedRoomAmountVnd(fullWaterCost, slotIndex, slotCount);

        let serviceTotalVnd = 0;
        for (const svc of activeServices) {
          const rate = svc.rates[0];
          if (!rate) continue;
          const unitPrice = roundVnd(Number(rate.amountVnd));
          serviceTotalVnd +=
            svc.billingBasis === 'per_room'
              ? splitSharedRoomAmountVnd(unitPrice, slotIndex, slotCount)
              : unitPrice;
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
          rentAmountVnd: rentVnd,
          electricityConsumption: Number(elec!.consumption),
          waterConsumption: Number(water!.consumption),
          unbilledSurchargeVnd,
          unbilledSurchargeCount: contractSurcharges.length,
          coTenantSlot: slotIndex + 1,
          coTenantCount: slotCount,
          estimatedTotalVnd:
            rentVnd + elecCost + waterCost + serviceTotalVnd + unbilledSurchargeVnd,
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

    if (ctx.member.role !== 'landlord') {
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

  router.post('/me/invoices/batch', async (req, res) => {
    const input = batchInvoiceSchema.parse(req.body);
    const result = await mutate(req, 'billing.manage', async (tx, ctx) => {
      const period = await tx.billingPeriod.findFirst({
        where: { id: input.billingPeriodId, tenantId: ctx.tenantId },
      });
      if (!period) return fail(404, 'Không tìm thấy kỳ hóa đơn.');

      const [elecTariff, waterTariff, activeServices] = await Promise.all([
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
      ]);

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
      const contracts = selectedSet
        ? allPeriodContracts.filter((item) => selectedSet.has(item.id))
        : allPeriodContracts;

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
            },
            orderBy: { readAt: 'desc' },
          }),
          tx.meterReading.findFirst({
            where: {
              tenantId: ctx.tenantId,
              billingPeriodId: period.id,
              roomId: c.roomId,
              utility: 'water',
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

        const elecCharge = calculateUtilityCharge(
          Number(elecReading.consumption),
          elecTariff.pricingMethod as 'fixed' | 'tiered',
          elecTariff.tiers.map((t) => ({
            position: t.position,
            fromQuantity: Number(t.fromQuantity),
            toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
            unitPriceVnd: Number(t.unitPriceVnd),
          })),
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
        );

        const elecAmountVnd = splitSharedRoomAmountVnd(
          elecCharge.totalVnd,
          slotIndex,
          slotCount,
        );
        const waterAmountVnd = splitSharedRoomAmountVnd(
          waterCharge.totalVnd,
          slotIndex,
          slotCount,
        );
        const elecQuantity =
          slotCount > 1
            ? Number((Number(elecReading.consumption) / slotCount).toFixed(3))
            : Number(elecReading.consumption);
        const waterQuantity =
          slotCount > 1
            ? Number((Number(waterReading.consumption) / slotCount).toFixed(3))
            : Number(waterReading.consumption);

        const rentVnd = roundVnd(Number(c.rentAmountVnd));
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
            description: `Tiền thuê phòng ${c.room.code} (${period.code})`,
            quantity: new Prisma.Decimal(1),
            unitLabel: 'tháng',
            unitPriceVnd: new Prisma.Decimal(rentVnd),
            amountVnd: new Prisma.Decimal(rentVnd),
          },
          {
            kind: 'electricity',
            description: `Tiền điện ${period.code} (${Number(elecReading.previousValue)} → ${Number(elecReading.currentValue)})${shareSuffix}`,
            quantity: new Prisma.Decimal(elecQuantity),
            unitLabel: 'kWh',
            unitPriceVnd: new Prisma.Decimal(elecCharge.effectiveUnitPriceVnd),
            amountVnd: new Prisma.Decimal(elecAmountVnd),
            meterReadingId: elecReading.id,
          },
          {
            kind: 'water',
            description: `Tiền nước ${period.code} (${Number(waterReading.previousValue)} → ${Number(waterReading.currentValue)})${shareSuffix}`,
            quantity: new Prisma.Decimal(waterQuantity),
            unitLabel: 'm³',
            unitPriceVnd: new Prisma.Decimal(waterCharge.effectiveUnitPriceVnd),
            amountVnd: new Prisma.Decimal(waterAmountVnd),
            meterReadingId: waterReading.id,
          },
        ];

        const usedServiceRateIds: string[] = [];
        for (const svc of activeServices) {
          const rate = svc.rates[0];
          if (!rate) continue;
          const unitPrice = roundVnd(Number(rate.amountVnd));
          const isPerRoom = svc.billingBasis === 'per_room';
          const svcAmount = isPerRoom
            ? splitSharedRoomAmountVnd(unitPrice, slotIndex, slotCount)
            : unitPrice;
          linesData.push({
            kind: 'service',
            description: `${svc.name} (${period.code})${isPerRoom ? shareSuffix : ''}`,
            quantity: new Prisma.Decimal(1),
            unitLabel: isPerRoom ? 'phòng' : 'đơn vị',
            unitPriceVnd: new Prisma.Decimal(svcAmount),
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

        await audit(tx, ctx, 'billing.invoice.issued', created.id);
        createdInvoices.push(created);
      }

      return {
        issued: createdInvoices.map(serializeInvoice),
        skippedPendingMeter,
        skippedAlreadyIssued,
      };
    });

    res.status(201).json({ data: result });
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
      include: invoiceInclude,
      orderBy: [{ issuedAt: 'desc' }],
    });

    let serialized = invoices.map(serializeInvoice);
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

    res.json({ data: serialized });
  });

  router.get('/me/invoices/:id', async (req, res) => {
    const ctx = await context(req, 'billing.read');
    const id = uuid.parse(req.params.id);
    const inv = await db.invoice.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: invoiceInclude,
    });
    if (!inv) return fail(404, 'Không tìm thấy hóa đơn.');
    res.setHeader('ETag', buildInvoiceEtag(inv));
    res.json({ data: serializeInvoice(inv) });
  });

  // Void an unpaid issued invoice (FR.02.1.1 & 08-cross-layer-contract: terminal state)
  router.post('/me/invoices/:id/void', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = voidInvoiceSchema.parse(req.body);
    const ifMatch = req.get('if-match')?.trim();

    const updated = await mutate(req, 'billing.manage', async (tx, ctx) => {
      const inv = await tx.invoice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: invoiceInclude,
      });
      if (!inv) return fail(404, 'Không tìm thấy hóa đơn.');

      const currentEtag = buildInvoiceEtag(inv);
      if (ifMatch && ifMatch !== '*' && ifMatch !== currentEtag) {
        return fail(412, 'Hóa đơn đã thay đổi phiên bản. Vui lòng tải lại trước khi hủy.');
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

      await audit(tx, ctx, 'billing.invoice.voided', `${inv.id}:${input.reason.slice(0, 120)}`);
      return voided;
    });

    res.setHeader('ETag', buildInvoiceEtag(updated));
    res.json({ data: serializeInvoice(updated) });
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
    res.json({ data: invoices.map(serializeInvoice) });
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
    res.json({
      data: {
        documentType: 'invoice_printable',
        generatedAt: new Date().toISOString(),
        organizationName: ctx.member.tenant.name,
        organizationAddress: ctx.member.tenant.address,
        invoice: serializeInvoice(inv),
      },
    });
  });

  return router;
}
