import { Router } from 'express';
import {
  currentLease,
  fail,
  toVietnamDateIso,
  type PortalContextHelpers,
} from '../../portal/context.js';
import {
  buildBillingReconciliationSeries,
  buildCashFlowSeries,
  buildFinancialSummary,
  buildOccupancyReport,
  buildReportCsv,
  buildRevenueBreakdown,
  buildRoomPerformanceBreakdown,
  buildUtilityConsumptionSeries,
  type MonthlyManagementReport,
  type ReportCashLedgerInput,
  type ReportInvoiceInput,
  type ReportMeterReadingInput,
  type ReportPaymentInput,
  type ReportRoomInput,
} from './reports.domain.js';
import {
  exportReportQuerySchema,
  reportFilterQuerySchema,
  type ReportFilterQuery,
} from './reports.schemas.js';

function isWithinDateRange(date: Date, from?: string, to?: string): boolean {
  const isoDay = toVietnamDateIso(date);
  if (from && isoDay < from) return false;
  if (to && isoDay > to) return false;
  return true;
}

export function createReportsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context } = portal;

  async function assembleMonthlyReport(
    tenantId: string,
    filters: ReportFilterQuery,
  ): Promise<MonthlyManagementReport> {
    // H14: Tính lấp đầy theo khoảng ngày [from, to] khi có bộ lọc thời gian thay vì luôn lấy hôm nay
    const hasDateWindow = Boolean(filters.from || filters.to);
    const windowStartIso = filters.from ?? filters.to!;
    const windowEndIso = filters.to ?? filters.from!;
    const roomContractFilter = hasDateWindow
      ? {
          status: { in: ['active', 'expiring', 'expired', 'settling', 'terminated'] },
          startsOn: { lte: new Date(`${windowEndIso}T00:00:00Z`) },
          endsOn: { gt: new Date(`${windowStartIso}T00:00:00Z`) },
        }
      : currentLease();

    const [
      organization,
      rawRooms,
      rawInvoices,
      rawPayments,
      rawLedgerEntries,
      rawMeterReadings,
      rawTickets,
    ] = await Promise.all([
      db.organization.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, address: true },
      }),
      db.room.findMany({
        where: { tenantId, operationalStatus: { not: 'inactive' } },
        include: {
          contracts: {
            where: roomContractFilter,
            select: { id: true },
          },
        },
        orderBy: [{ floor: 'asc' }, { code: 'asc' }],
      }),
      db.invoice.findMany({
        where: { tenantId },
        include: {
          billingPeriod: { select: { code: true } },
          room: { select: { id: true, code: true, floor: true } },
          lines: { select: { kind: true, description: true, amountVnd: true } },
        },
        orderBy: { issuedAt: 'asc' },
      }),
      db.payment.findMany({
        where: { tenantId },
        include: {
          invoice: { select: { id: true, roomId: true, status: true } },
        },
        orderBy: { receivedAt: 'asc' },
      }),
      db.cashLedgerEntry.findMany({
        where: { tenantId },
        orderBy: { occurredAt: 'asc' },
      }),
      db.meterReading.findMany({
        where: { tenantId },
        include: {
          billingPeriod: { select: { code: true } },
        },
        orderBy: { readAt: 'asc' },
      }),
      db.ticket
        ? db.ticket.findMany({
            where: { tenantId },
            select: { id: true, roomId: true },
          })
        : Promise.resolve([]),
    ]);

    const allRoomInputs: ReportRoomInput[] = rawRooms.map((r) => ({
      id: r.id,
      code: r.code,
      floor: r.floor,
      capacity: r.capacity,
      operationalStatus: r.operationalStatus,
      activeContractCount: r.contracts.length,
    }));

    const floors = Array.from(new Set(allRoomInputs.map((r) => r.floor))).sort((a, b) => a - b);
    const roomOptions = allRoomInputs.map((r) => ({
      id: r.id,
      code: r.code,
      floor: r.floor,
    }));

    if (filters.roomId && !allRoomInputs.some((r) => r.id === filters.roomId)) {
      return fail(404, 'Không tìm thấy phòng trong cơ sở.');
    }

    // Lọc danh sách phòng theo tầng / phòng được chọn
    const scopedRooms = allRoomInputs.filter((r) => {
      if (filters.floor !== undefined && r.floor !== filters.floor) return false;
      if (filters.roomId && r.id !== filters.roomId) return false;
      return true;
    });
    const scopedRoomIds = new Set(scopedRooms.map((r) => r.id));
    const hasRoomScope = filters.floor !== undefined || filters.roomId !== undefined;

    // Compute historical paid/outstanding snapshot as of `filters.to` (if specified) so
    // payments made AFTER `filters.to` never distort past-period reports (C7).
    const paidAsOfCutoffByInvoice = new Map<string, number>();
    if (filters.to) {
      for (const p of rawPayments) {
        const receivedIso = toVietnamDateIso(p.receivedAt);
        if (receivedIso <= filters.to) {
          paidAsOfCutoffByInvoice.set(
            p.invoiceId,
            (paidAsOfCutoffByInvoice.get(p.invoiceId) ?? 0) + Number(p.allocatedVnd),
          );
        }
      }
    }

    const allInvoices: ReportInvoiceInput[] = rawInvoices.map((inv) => {
      const totalVnd = Number(inv.currentTotalVnd);
      const isVoidOrDraft = inv.status === 'void' || inv.status === 'draft';
      const paidVnd = isVoidOrDraft
        ? 0
        : filters.to
          ? Math.min(totalVnd, paidAsOfCutoffByInvoice.get(inv.id) ?? 0)
          : Number(inv.paidVnd);
      const outstandingVnd = isVoidOrDraft
        ? 0
        : filters.to
          ? Math.max(0, totalVnd - paidVnd)
          : Number(inv.outstandingVnd);

      return {
        id: inv.id,
        roomId: inv.roomId,
        roomCode: inv.room.code,
        billingPeriodCode: inv.billingPeriod.code,
        issuedAt: inv.issuedAt,
        dueOn: inv.dueOn,
        status: inv.status,
        currentTotalVnd: totalVnd,
        paidVnd,
        outstandingVnd,
        lines: inv.lines.map((l) => ({ kind: l.kind, description: l.description, amountVnd: Number(l.amountVnd) })),
      };
    });

    const roomScopedInvoices = hasRoomScope
      ? allInvoices.filter((inv) => scopedRoomIds.has(inv.roomId))
      : allInvoices;

    const filteredInvoices = roomScopedInvoices.filter((inv) =>
      isWithinDateRange(inv.issuedAt, filters.from, filters.to),
    );

    const allPayments: ReportPaymentInput[] = rawPayments.map((p) => ({
      id: p.id,
      invoiceId: p.invoiceId,
      roomId: p.invoice.roomId,
      amountVnd: Number(p.amountVnd),
      allocatedVnd: Number(p.allocatedVnd),
      excessVnd: Number(p.excessVnd),
      excessResolved: p.excessResolved,
      receivedAt: p.receivedAt,
    }));

    const filteredPayments = allPayments.filter((p) => {
      if (hasRoomScope && !scopedRoomIds.has(p.roomId)) return false;
      return isWithinDateRange(p.receivedAt, filters.from, filters.to);
    });

    const invoiceRoomById = new Map<string, string>(allInvoices.map((inv) => [inv.id, inv.roomId]));
    const ticketRoomById = new Map<string, string>(rawTickets.map((t) => [t.id, t.roomId]));
    const rawLedgerById = new Map(rawLedgerEntries.map((entry) => [entry.id, entry]));

    const allLedger: ReportCashLedgerInput[] = rawLedgerEntries.map((entry) => {
      const original = entry.adjustedFromId ? rawLedgerById.get(entry.adjustedFromId) : undefined;
      return {
        id: entry.id,
        occurredAt: entry.occurredAt,
        direction: entry.direction,
        category: entry.category,
        description: entry.description,
        amountVnd: Number(entry.amountVnd),
        sourceInvoiceId: entry.sourceInvoiceId,
        sourcePaymentId: entry.sourcePaymentId,
        sourceTicketId: entry.sourceTicketId,
        adjustedFromId: entry.adjustedFromId ?? null,
        originalCategory: original?.category ?? null,
        originalDescription: original?.description ?? null,
        originalSourceInvoiceId: original?.sourceInvoiceId ?? null,
        originalSourceTicketId: original?.sourceTicketId ?? null,
      };
    });

    // H14: Khi lọc theo Tầng / Phòng, giữ cả bút toán chi phí sửa chữa (sourceTicketId) và dòng bù trừ tương ứng
    const roomScopedLedger = hasRoomScope
      ? allLedger.filter((entry) => {
          const invId = entry.sourceInvoiceId ?? entry.originalSourceInvoiceId;
          if (invId) {
            const roomId = invoiceRoomById.get(invId);
            return roomId ? scopedRoomIds.has(roomId) : false;
          }
          const tktId = entry.sourceTicketId ?? entry.originalSourceTicketId;
          if (tktId) {
            const roomId = ticketRoomById.get(tktId);
            return roomId ? scopedRoomIds.has(roomId) : false;
          }
          return false;
        })
      : allLedger;

    const filteredLedger = roomScopedLedger.filter((entry) =>
      isWithinDateRange(entry.occurredAt, filters.from, filters.to),
    );

    const allReadings: ReportMeterReadingInput[] = rawMeterReadings.map((r) => ({
      id: r.id,
      roomId: r.roomId,
      utility: r.utility,
      consumption: Number(r.consumption),
      readAt: r.readAt,
      billingPeriodCode: r.billingPeriod?.code ?? null,
    }));

    const roomScopedReadings = hasRoomScope
      ? allReadings.filter((r) => scopedRoomIds.has(r.roomId))
      : allReadings;

    const filteredReadings = roomScopedReadings.filter((r) =>
      isWithinDateRange(r.readAt, filters.from, filters.to),
    );

    const occupancy = buildOccupancyReport(scopedRooms);
    const financials = buildFinancialSummary(filteredInvoices, filteredPayments, filteredLedger, {
      from: filters.from ?? null,
      to: filters.to ?? null,
    });
    const revenueBreakdown = buildRevenueBreakdown(filteredInvoices);

    // Biểu đồ chuỗi thời gian giữ đầy đủ các tháng trong phạm vi phòng/tầng (hoặc khoảng ngày nếu có lọc)
    const seriesInvoices = filters.from || filters.to ? filteredInvoices : roomScopedInvoices;
    const seriesLedger = filters.from || filters.to ? filteredLedger : roomScopedLedger;
    const seriesReadings = filters.from || filters.to ? filteredReadings : roomScopedReadings;

    const billingReconciliation = buildBillingReconciliationSeries(seriesInvoices);
    const cashFlow = buildCashFlowSeries(seriesLedger);
    const utilityConsumption = buildUtilityConsumptionSeries(
      seriesReadings.map((reading) => ({ ...reading, billingPeriodCode: null })),
    );
    const roomBreakdown = buildRoomPerformanceBreakdown(
      scopedRooms,
      filteredInvoices,
      filteredReadings,
    );

    return {
      facility: {
        id: organization?.id ?? tenantId,
        name: organization?.name ?? 'Cơ sở HKDN',
        address: organization?.address ?? '',
      },
      filters: {
        from: filters.from ?? null,
        to: filters.to ?? null,
        floor: filters.floor ?? null,
        roomId: filters.roomId ?? null,
      },
      filterOptions: {
        floors,
        rooms: roomOptions,
        monthKeys: [...new Set([
          ...rawInvoices.map((row) => toVietnamDateIso(row.issuedAt).slice(0, 7)),
          ...rawPayments.map((row) => toVietnamDateIso(row.receivedAt).slice(0, 7)),
          ...rawLedgerEntries.map((row) => toVietnamDateIso(row.occurredAt).slice(0, 7)),
          ...rawMeterReadings.map((row) => toVietnamDateIso(row.readAt).slice(0, 7)),
        ])],
      },
      occupancy,
      financials,
      revenueBreakdown,
      billingReconciliation,
      cashFlow,
      utilityConsumption,
      roomBreakdown,
      generatedAt: new Date().toISOString(),
    };
  }

  // GET /me/reports/monthly — Admin-only (FR.07.1.1 & docs/ROLES.md)
  router.get('/me/reports/monthly', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const filters = reportFilterQuerySchema.parse(req.query);
    const report = await assembleMonthlyReport(ctx.tenantId, filters);
    res.json({ data: report });
  });

  // GET /me/reports/occupancy — Admin-only (OpenAPI /reports/occupancy)
  router.get('/me/reports/occupancy', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const filters = reportFilterQuerySchema.parse(req.query);
    const report = await assembleMonthlyReport(ctx.tenantId, filters);
    res.json({ data: report.occupancy });
  });

  // GET /me/reports/export — Admin-only CSV / PDF printable payload + Audit
  router.get('/me/reports/export', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const query = exportReportQuerySchema.parse(req.query);
    const report = await assembleMonthlyReport(ctx.tenantId, query);

    await db.auditEvent.create({
      data: {
        tenantId: ctx.tenantId,
        actorId: ctx.user.id,
        action: `reports.exported.${query.format}`,
        targetId: ctx.tenantId,
      },
    });

    if (query.format === 'csv') {
      const csv = buildReportCsv(report);
      const dateStamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="bao-cao-quan-tri-${dateStamp}.csv"`,
      );
      res.status(200).send(csv);
      return;
    }

    res.json({
      data: {
        format: 'pdf',
        exportedBy: ctx.user.displayName,
        exportedAt: new Date().toISOString(),
        report,
      },
    });
  });

  return router;
}
