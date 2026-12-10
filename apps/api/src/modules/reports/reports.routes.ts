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
import { resolveAuditTargetDetail } from './audit-log-detail.resolver.js';
import {
  AUDIT_MODULE_LABELS,
  buildAuditLogsCsv,
  classifyAuditAction,
  type AuditLogItem,
} from './audit-logs.domain.js';
import {
  AUDIT_MODULES,
  auditLogsQuerySchema,
  exportReportQuerySchema,
  reportFilterQuerySchema,
  type AuditLogsQuery,
  type AuditModuleKey,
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
          lines: { select: { kind: true, amountVnd: true } },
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
        lines: inv.lines.map((l) => ({ kind: l.kind, amountVnd: Number(l.amountVnd) })),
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
    const utilityConsumption = buildUtilityConsumptionSeries(seriesReadings);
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

  async function queryAuditLogs(tenantId: string, query: AuditLogsQuery) {
    const createdAtFilter: { gte?: Date; lte?: Date } = {};
    if (query.from) {
      createdAtFilter.gte = new Date(`${query.from}T00:00:00+07:00`);
    }
    if (query.to) {
      createdAtFilter.lte = new Date(`${query.to}T23:59:59.999+07:00`);
    }

    const [rawEvents, memberships] = await Promise.all([
      db.auditEvent.findMany({
        where: {
          tenantId,
          action: { not: 'files.uploaded' },
          ...(query.actorId ? { actorId: query.actorId } : {}),
          ...(query.from || query.to ? { createdAt: createdAtFilter } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
      db.membership.findMany({
        where: { tenantId },
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const actorMap = new Map<
      string,
      { id: string; name: string; email: string; role: string }
    >();
    for (const m of memberships) {
      actorMap.set(m.userId, {
        id: m.userId,
        name: m.user.displayName,
        email: m.user.email,
        role: m.role === 'landlord' ? 'admin' : m.role,
      });
    }

    // Lấy thêm thông tin user nếu có actorId không còn trong membership
    const missingActorIds = Array.from(
      new Set(
        rawEvents
          .map((e) => e.actorId)
          .filter((id): id is string => Boolean(id) && !actorMap.has(id!)),
      ),
    );
    if (missingActorIds.length > 0) {
      const extraUsers = await db.user.findMany({
        where: { id: { in: missingActorIds } },
        select: { id: true, displayName: true, email: true },
      });
      for (const u of extraUsers) {
        actorMap.set(u.id, {
          id: u.id,
          name: u.displayName,
          email: u.email,
          role: 'system',
        });
      }
    }

    const normalizedQuery = query.q?.toLocaleLowerCase('vi');
    const enriched: AuditLogItem[] = [];

    for (const ev of rawEvents) {
      const meta = classifyAuditAction(ev.action);
      if (query.module && meta.module !== query.module) {
        continue;
      }

      const actor = ev.actorId ? actorMap.get(ev.actorId) : undefined;
      const actorName = actor?.name ?? (ev.actorId ? 'Tài khoản đã gỡ' : 'Hệ thống');
      const actorEmail = actor?.email ?? null;
      const actorRole = actor?.role ?? (ev.actorId ? null : 'system');

      if (normalizedQuery) {
        const haystack = [
          ev.action,
          meta.actionLabel,
          meta.moduleLabel,
          actorName,
          actorEmail ?? '',
          ev.targetId ?? '',
          ev.id,
        ]
          .join(' ')
          .toLocaleLowerCase('vi');
        if (!haystack.includes(normalizedQuery)) {
          continue;
        }
      }

      enriched.push({
        id: ev.id,
        action: ev.action,
        actionLabel: meta.actionLabel,
        module: meta.module,
        moduleLabel: meta.moduleLabel,
        isSensitive: meta.isSensitive,
        actorId: ev.actorId,
        actorName,
        actorEmail,
        actorRole,
        targetId: ev.targetId,
        targetPath: meta.targetPath,
        createdAt: ev.createdAt.toISOString(),
      });
    }

    const uniqueActorIds = new Set<string>();
    let sensitiveEvents = 0;
    const moduleCounts: Record<AuditModuleKey, number> = {
      rooms: 0,
      contracts: 0,
      utilities: 0,
      billing: 0,
      payments: 0,
      tickets: 0,
      notices: 0,
      settings: 0,
      compliance: 0,
      other: 0,
    };

    for (const item of enriched) {
      if (item.actorId) uniqueActorIds.add(item.actorId);
      if (item.isSensitive) sensitiveEvents += 1;
      moduleCounts[item.module] += 1;
    }

    const totalItems = enriched.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
    const currentPage = Math.min(query.page, totalPages);
    const startIndex = (currentPage - 1) * query.pageSize;
    const pageItems = enriched.slice(startIndex, startIndex + query.pageSize);

    const actors = Array.from(actorMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'vi'),
    );

    const modules = AUDIT_MODULES.map((key) => ({
      key,
      label: AUDIT_MODULE_LABELS[key],
      count: moduleCounts[key],
    }));

    return {
      allItems: enriched,
      items: pageItems,
      pagination: {
        page: currentPage,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
      },
      summary: {
        totalEvents: totalItems,
        sensitiveEvents,
        uniqueActors: uniqueActorIds.size,
        latestEventAt: enriched[0]?.createdAt ?? null,
      },
      filterOptions: {
        actors,
        modules,
      },
    };
  }

  // GET /me/reports/audit-logs — Admin-only (NFR.05 & Báo cáo quản trị)
  router.get('/me/reports/audit-logs', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const query = auditLogsQuerySchema.parse(req.query);
    const result = await queryAuditLogs(ctx.tenantId, query);
    res.json({
      data: {
        items: result.items,
        pagination: result.pagination,
        summary: result.summary,
        filterOptions: result.filterOptions,
      },
    });
  });

  // GET /me/reports/audit-logs/export — Admin-only CSV export
  router.get('/me/reports/audit-logs/export', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const query = auditLogsQuerySchema.parse(req.query);
    const result = await queryAuditLogs(ctx.tenantId, query);

    await db.auditEvent.create({
      data: {
        tenantId: ctx.tenantId,
        actorId: ctx.user.id,
        action: 'reports.exported.audit_csv',
        targetId: ctx.tenantId,
      },
    });

    const csv = buildAuditLogsCsv(result.allItems);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nhat-ky-audit-${dateStamp}.csv"`,
    );
    res.status(200).send(csv);
  });

  // GET /me/reports/audit-logs/:id — Admin-only chi tiết đối tượng của 1 sự kiện Audit
  router.get('/me/reports/audit-logs/:id', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const eventId = String(req.params.id ?? '').trim();
    if (!eventId) return fail(400, 'Thiếu mã sự kiện kiểm toán.');

    const event = await db.auditEvent.findFirst({
      where: { id: eventId, tenantId: ctx.tenantId },
    });
    if (!event) return fail(404, 'Không tìm thấy sự kiện kiểm toán.');

    const targetDetail = await resolveAuditTargetDetail(
      db,
      ctx.tenantId,
      event.action,
      event.targetId,
    );

    res.json({
      data: {
        id: event.id,
        targetDetail,
      },
    });
  });

  return router;
}
