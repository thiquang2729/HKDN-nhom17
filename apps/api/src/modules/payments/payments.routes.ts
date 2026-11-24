import { Router } from 'express';
import { Prisma, type PrismaClient } from '@prisma/client';
import { currentLease, day, fail, iso, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { buildInvoiceEtag } from '../billing/billing.domain.js';
import { allocatePayment } from './payments.domain.js';
import {
  createCashEntrySchema,
  createDebtReminderSchema,
  recordPaymentSchema,
  resolveExcessSchema,
} from './payments.schemas.js';

// Public interface for Person A Settlement (A6)
export async function getContractOutstandingDebt(
  db: PrismaClient,
  tenantId: string,
  contractId: string,
) {
  const unpaidInvoices = await db.invoice.findMany({
    where: {
      tenantId,
      contractId,
      status: { notIn: ['void', 'draft'] },
      outstandingVnd: { gt: 0 },
    },
    select: { id: true, invoiceNumber: true, outstandingVnd: true, dueOn: true },
    orderBy: { dueOn: 'asc' },
  });
  const totalOutstandingVnd = unpaidInvoices.reduce((sum, i) => sum + Number(i.outstandingVnd), 0);
  return {
    totalOutstandingVnd,
    invoices: unpaidInvoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      outstandingVnd: Number(i.outstandingVnd),
      dueOn: iso(i.dueOn),
    })),
  };
}

export function createPaymentsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.post('/me/invoices/:id/payments', async (req, res) => {
    const invoiceId = uuid.parse(req.params.id);
    const input = recordPaymentSchema.parse(req.body);
    const ifMatch = req.get('if-match')?.trim();

    const data = await mutate(req, 'payments.manage', async (tx, ctx) => {
      // Idempotency check (FR.02.4.1: same key + same payload replays; different payload -> 409)
      const existingPayment = await tx.payment.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId: ctx.tenantId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (existingPayment) {
        const samePayload =
          existingPayment.invoiceId === invoiceId &&
          Number(existingPayment.amountVnd) === input.amountVnd &&
          existingPayment.channel === input.channel;
        if (!samePayload) {
          return fail(
            409,
            'Khóa idempotency đã được sử dụng cho một giao dịch khác. Vui lòng tạo yêu cầu mới.',
          );
        }
        return {
          idempotentReplay: true,
          payment: {
            id: existingPayment.id,
            invoiceId: existingPayment.invoiceId,
            channel: existingPayment.channel,
            amountVnd: Number(existingPayment.amountVnd),
            allocatedVnd: Number(existingPayment.allocatedVnd),
            excessVnd: Number(existingPayment.excessVnd),
            receivedAt: existingPayment.receivedAt.toISOString(),
            evidenceCode: existingPayment.evidenceCode,
          },
        };
      }

      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, tenantId: ctx.tenantId },
        include: { room: true },
      });
      if (!invoice) return fail(404, 'Không tìm thấy hóa đơn.');
      if (invoice.status === 'void') {
        return fail(409, 'Hóa đơn đã bị hủy, không thể ghi nhận thanh toán.');
      }

      const currentEtag = buildInvoiceEtag(invoice);
      if (ifMatch && ifMatch !== '*' && ifMatch !== currentEtag) {
        return fail(
          412,
          'Hóa đơn đã được cập nhật bởi thao tác khác. Vui lòng tải lại trước khi thu tiền.',
        );
      }
      if (invoice.version !== input.expectedVersion) {
        return fail(
          409,
          'Hóa đơn đã được cập nhật bởi thao tác khác. Vui lòng tải lại trước khi thu tiền.',
        );
      }

      const currentOutstanding = Number(invoice.outstandingVnd);
      if (currentOutstanding <= 0) {
        return fail(409, 'Hóa đơn này đã thanh toán đủ.');
      }

      const allocation = allocatePayment(currentOutstanding, input.amountVnd);
      const receivedAt = input.receivedAt ? new Date(input.receivedAt) : new Date();

      const payment = await tx.payment.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: invoice.id,
          idempotencyKey: input.idempotencyKey,
          channel: input.channel,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          allocatedVnd: new Prisma.Decimal(allocation.allocatedVnd),
          excessVnd: new Prisma.Decimal(allocation.excessVnd),
          receivedAt,
          reason: input.reason,
          externalReference: input.externalReference ?? null,
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
        },
      });

      const newPaidVnd = Number(invoice.paidVnd) + allocation.allocatedVnd;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidVnd: new Prisma.Decimal(newPaidVnd),
          outstandingVnd: new Prisma.Decimal(allocation.newOutstandingVnd),
          status: allocation.nextStatus,
          version: { increment: 1 },
        },
      });

      // Automatically record cash inflow in CashLedgerEntry
      await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: receivedAt,
          direction: 'in',
          category: 'Thu tiền hóa đơn',
          description: `Thu ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
          detail: input.reason,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: input.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản thủ công',
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
          sourceInvoiceId: invoice.id,
          sourcePaymentId: payment.id,
        },
      });

      await audit(tx, ctx, 'payments.recorded', payment.id);
      return {
        idempotentReplay: false,
        payment: {
          id: payment.id,
          invoiceId: payment.invoiceId,
          channel: payment.channel,
          amountVnd: Number(payment.amountVnd),
          allocatedVnd: Number(payment.allocatedVnd),
          excessVnd: Number(payment.excessVnd),
          receivedAt: payment.receivedAt.toISOString(),
          evidenceCode: payment.evidenceCode,
        },
        invoice: {
          id: invoice.id,
          paidVnd: newPaidVnd,
          outstandingVnd: allocation.newOutstandingVnd,
          status: allocation.nextStatus,
          version: invoice.version + 1,
        },
      };
    });

    if ('invoice' in data && data.invoice) {
      res.setHeader('ETag', buildInvoiceEtag(data.invoice));
    }
    res.status(data.idempotentReplay ? 200 : 201).json({ data });
  });

  router.patch('/me/payments/:id/resolve-excess', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = resolveExcessSchema.parse(req.body);
    const data = await mutate(req, 'payments.excess.resolve', async (tx, ctx) => {
      const payment = await tx.payment.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!payment) return fail(404, 'Không tìm thấy khoản thanh toán.');
      if (Number(payment.excessVnd) <= 0) {
        return fail(409, 'Khoản thanh toán này không có tiền nộp dư.');
      }
      const updated = await tx.payment.update({
        where: { id },
        data: { excessResolved: true, excessResolutionNote: input.note },
      });
      await audit(tx, ctx, 'payments.excess.resolved', id);
      return {
        id: updated.id,
        excessVnd: Number(updated.excessVnd),
        excessResolved: updated.excessResolved,
        excessResolutionNote: updated.excessResolutionNote,
      };
    });
    res.json({ data });
  });

  // Debts & Reminders
  router.get('/me/debts', async (req, res) => {
    const ctx = await context(req, 'debts.read');
    const unpaid = await db.invoice.findMany({
      where: { tenantId: ctx.tenantId, outstandingVnd: { gt: 0 } },
      include: {
        room: true,
        billingPeriod: true,
        reminders: { orderBy: { sentAt: 'desc' }, take: 5 },
      },
      orderBy: [{ dueOn: 'asc' }],
    });

    const today = day();
    const items = unpaid.map((inv) => {
      const outstandingVnd = Number(inv.outstandingVnd);
      const diffMs = today.getTime() - inv.dueOn.getTime();
      const overdueDays = diffMs > 0 ? Math.floor(diffMs / 86_400_000) : 0;
      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        roomId: inv.roomId,
        roomCode: inv.room.code,
        residentId: inv.residentId,
        primaryPayer: inv.primaryPayerName,
        periodLabel: inv.billingPeriod.code,
        dueOn: iso(inv.dueOn),
        currentTotalVnd: Number(inv.currentTotalVnd),
        paidVnd: Number(inv.paidVnd),
        outstandingVnd,
        overdueDays,
        version: inv.version,
        reminders: inv.reminders.map((r) => ({
          id: r.id,
          channel: r.channel,
          reason: r.reason,
          sentByName: r.sentByName,
          sentAt: r.sentAt.toISOString(),
        })),
      };
    });

    const totalOutstandingVnd = items.reduce((sum, i) => sum + i.outstandingVnd, 0);
    const totalOverdueVnd = items
      .filter((i) => i.overdueDays > 0)
      .reduce((sum, i) => sum + i.outstandingVnd, 0);

    res.json({
      data: {
        summary: {
          unpaidCount: items.length,
          overdueCount: items.filter((i) => i.overdueDays > 0).length,
          totalOutstandingVnd,
          totalOverdueVnd,
        },
        items,
      },
    });
  });

  router.post('/me/debts/reminders', async (req, res) => {
    const input = createDebtReminderSchema.parse(req.body);
    const data = await mutate(req, 'debts.remind', async (tx, ctx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id: input.invoiceId, tenantId: ctx.tenantId },
      });
      if (!invoice) return fail(404, 'Không tìm thấy hóa đơn.');
      if (Number(invoice.outstandingVnd) <= 0) {
        return fail(409, 'Hóa đơn đã thanh toán đủ, không cần nhắc nợ.');
      }
      const reminder = await tx.debtReminder.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: invoice.id,
          residentId: invoice.residentId,
          channel: input.channel,
          reason: input.reason,
          sentById: ctx.user.id,
          sentByName: ctx.user.displayName,
        },
      });
      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'debt_reminder',
          idempotencyKey: `debt_reminder:${reminder.id}`,
          payloadJson: JSON.stringify({
            reminderId: reminder.id,
            invoiceId: invoice.id,
            residentId: invoice.residentId,
            channel: input.channel,
          }),
          createdById: ctx.user.id,
        },
      });
      await audit(tx, ctx, 'debts.reminder.sent', reminder.id);
      return reminder;
    });
    res.status(201).json({
      data: {
        id: data.id,
        invoiceId: data.invoiceId,
        channel: data.channel,
        reason: data.reason,
        sentByName: data.sentByName,
        sentAt: data.sentAt.toISOString(),
      },
    });
  });

  // Cash Ledger (Admin-only)
  router.get('/me/cash-ledger', async (req, res) => {
    const ctx = await context(req, 'ledger.manage');
    const entries = await db.cashLedgerEntry.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });
    const totalInVnd = entries
      .filter((e) => e.direction === 'in')
      .reduce((sum, e) => sum + Number(e.amountVnd), 0);
    const totalOutVnd = entries
      .filter((e) => e.direction === 'out')
      .reduce((sum, e) => sum + Number(e.amountVnd), 0);

    res.json({
      data: {
        summary: {
          totalInVnd,
          totalOutVnd,
          netCashVnd: totalInVnd - totalOutVnd,
        },
        entries: entries.map((e) => ({
          id: e.id,
          occurredAt: e.occurredAt.toISOString(),
          direction: e.direction,
          category: e.category,
          description: e.description,
          detail: e.detail,
          amountVnd: Number(e.amountVnd),
          actorName: e.actorName,
          channelLabel: e.channelLabel,
          evidenceCode: e.evidenceCode,
          evidenceFileName: e.evidenceFileName,
          evidencePreviewUrl: e.evidenceDataUrl,
          sourceInvoiceId: e.sourceInvoiceId,
          sourcePaymentId: e.sourcePaymentId,
          sourceTicketId: e.sourceTicketId,
        })),
      },
    });
  });

  router.post('/me/cash-ledger', async (req, res) => {
    const input = createCashEntrySchema.parse(req.body);
    const data = await mutate(req, 'ledger.manage', async (tx, ctx) => {
      const entry = await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
          direction: input.direction,
          category: input.category,
          description: input.description,
          detail: input.detail ?? null,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: input.channelLabel,
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
        },
      });
      await audit(tx, ctx, 'ledger.entry.created', entry.id);
      return entry;
    });
    res.status(201).json({
      data: {
        id: data.id,
        occurredAt: data.occurredAt.toISOString(),
        direction: data.direction,
        category: data.category,
        description: data.description,
        amountVnd: Number(data.amountVnd),
        evidenceCode: data.evidenceCode,
      },
    });
  });

  // Monthly Reports (Admin-only, FR.07.1.1 — owned by Person B per updated TWO_DEVELOPER_PLAN)
  router.get('/me/reports/monthly', async (req, res) => {
    const ctx = await context(req, 'reports.read');

    const [rooms, invoices, ledgerEntries] = await Promise.all([
      db.room.findMany({
        where: { tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
        include: { contracts: { where: currentLease(), select: { id: true } } },
      }),
      db.invoice.findMany({
        where: { tenantId: ctx.tenantId },
        include: { billingPeriod: true, lines: true },
        orderBy: { issuedAt: 'asc' },
      }),
      db.cashLedgerEntry.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { occurredAt: 'asc' },
      }),
    ]);

    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.contracts.length > 0).length;
    const maintenanceRooms = rooms.filter((r) => r.operationalStatus !== 'available').length;
    const occupancyRatePct = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    // Revenue breakdown by invoice line kind
    const breakdownMap: Record<string, number> = { rent: 0, electricity: 0, water: 0, service: 0, surcharge: 0 };
    const reconciliationByPeriod = new Map<string, { issuedVnd: number; collectedVnd: number }>();

    for (const inv of invoices) {
      for (const line of inv.lines) {
        breakdownMap[line.kind] = (breakdownMap[line.kind] ?? 0) + Number(line.amountVnd);
      }
      const key = inv.billingPeriod.code;
      const cur = reconciliationByPeriod.get(key) ?? { issuedVnd: 0, collectedVnd: 0 };
      cur.issuedVnd += Number(inv.currentTotalVnd);
      cur.collectedVnd += Number(inv.paidVnd);
      reconciliationByPeriod.set(key, cur);
    }

    const cashFlowByMonth = new Map<string, { inflowVnd: number; outflowVnd: number }>();
    for (const entry of ledgerEntries) {
      const monthKey = entry.occurredAt.toISOString().slice(0, 7);
      const cur = cashFlowByMonth.get(monthKey) ?? { inflowVnd: 0, outflowVnd: 0 };
      if (entry.direction === 'in') cur.inflowVnd += Number(entry.amountVnd);
      else cur.outflowVnd += Number(entry.amountVnd);
      cashFlowByMonth.set(monthKey, cur);
    }

    const totalIssuedVnd = invoices.reduce((s, i) => s + Number(i.currentTotalVnd), 0);
    const totalCollectedVnd = invoices.reduce((s, i) => s + Number(i.paidVnd), 0);
    const totalOutstandingVnd = invoices.reduce((s, i) => s + Number(i.outstandingVnd), 0);
    const totalInflowVnd = ledgerEntries
      .filter((e) => e.direction === 'in')
      .reduce((s, e) => s + Number(e.amountVnd), 0);
    const totalOutflowVnd = ledgerEntries
      .filter((e) => e.direction === 'out')
      .reduce((s, e) => s + Number(e.amountVnd), 0);

    res.json({
      data: {
        occupancy: {
          totalRooms,
          occupiedRooms,
          availableRooms: Math.max(0, totalRooms - occupiedRooms - maintenanceRooms),
          maintenanceRooms,
          occupancyRatePct,
        },
        financials: {
          totalIssuedVnd,
          totalCollectedVnd,
          totalOutstandingVnd,
          collectionRatePct: totalIssuedVnd > 0 ? Math.round((totalCollectedVnd / totalIssuedVnd) * 100) : 0,
          totalInflowVnd,
          totalOutflowVnd,
          netCashVnd: totalInflowVnd - totalOutflowVnd,
        },
        revenueBreakdown: [
          { key: 'rent', label: 'Tiền phòng', amountVnd: breakdownMap.rent ?? 0 },
          { key: 'electricity', label: 'Tiền điện', amountVnd: breakdownMap.electricity ?? 0 },
          { key: 'water', label: 'Tiền nước', amountVnd: breakdownMap.water ?? 0 },
          {
            key: 'services',
            label: 'Dịch vụ & phụ thu',
            amountVnd: (breakdownMap.service ?? 0) + (breakdownMap.surcharge ?? 0),
          },
        ],
        billingReconciliation: Array.from(reconciliationByPeriod.entries()).map(([month, v]) => ({
          month,
          issuedVnd: v.issuedVnd,
          collectedVnd: v.collectedVnd,
        })),
        cashFlow: Array.from(cashFlowByMonth.entries()).map(([month, v]) => ({
          month,
          inflowVnd: v.inflowVnd,
          outflowVnd: v.outflowVnd,
        })),
      },
    });
  });

  return router;
}
