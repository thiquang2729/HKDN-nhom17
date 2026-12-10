export interface ReportRoomInput {
  id: string;
  code: string;
  floor: number;
  capacity: number;
  operationalStatus: string;
  activeContractCount: number;
}

export interface ReportInvoiceLineInput {
  kind: string;
  description?: string;
  amountVnd: number;
}

export interface ReportInvoiceInput {
  id: string;
  roomId: string;
  roomCode: string;
  billingPeriodCode: string;
  issuedAt: Date;
  dueOn: Date;
  status: string;
  currentTotalVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  lines: readonly ReportInvoiceLineInput[];
}

export interface ReportPaymentInput {
  id: string;
  invoiceId: string;
  roomId: string;
  amountVnd: number;
  allocatedVnd: number;
  excessVnd: number;
  excessResolved: boolean;
  receivedAt: Date;
}

export interface ReportCashLedgerInput {
  id: string;
  occurredAt: Date;
  direction: string;
  category: string;
  description: string;
  amountVnd: number;
  sourceInvoiceId: string | null;
  sourcePaymentId: string | null;
  sourceTicketId: string | null;
  adjustedFromId?: string | null;
  originalCategory?: string | null;
  originalDescription?: string | null;
  originalSourceInvoiceId?: string | null;
  originalSourceTicketId?: string | null;
}

export interface ReportMeterReadingInput {
  id: string;
  roomId: string;
  utility: string;
  consumption: number;
  readAt: Date;
  billingPeriodCode: string | null;
}

export interface OccupancyReportData {
  totalRooms: number;
  occupiedRooms: number;
  availableRooms: number;
  maintenanceRooms: number;
  occupancyRate: number;
  occupancyRatePct: number;
}

export interface FinancialSummaryData {
  from: string | null;
  to: string | null;
  invoicedVnd: number;
  allocatedCollectionsVnd: number;
  receivedVnd: number;
  pendingExcessVnd: number;
  pendingExcessCount: number;
  outstandingVnd: number;
  overdueVnd: number;
  overdueInvoiceCount: number;
  invoiceCount: number;
  collectionRatePct: number;
  cashInflowVnd: number;
  cashOutflowVnd: number;
  expenseVnd: number;
  netCashVnd: number;
  repairExpenseVnd: number;
  depositExcludedVnd: number;
  depositReceivedVnd: number;
  depositRefundedVnd: number;
  expenseBreakdown: { label: string; amountVnd: number }[];
}

export interface RevenueBreakdownItem {
  key: string;
  label: string;
  amountVnd: number;
}

export interface BillingReconciliationPoint {
  monthKey: string;
  month: string;
  issuedVnd: number;
  collectedVnd: number;
  outstandingVnd: number;
}

export interface CashFlowMonthlyPoint {
  monthKey: string;
  month: string;
  inflowVnd: number;
  outflowVnd: number;
  netVnd: number;
}

export interface UtilityConsumptionPoint {
  monthKey: string;
  month: string;
  electricityKwh: number;
  waterCubicMeters: number;
  isPeak: boolean;
}

export interface RoomPerformanceRow {
  roomId: string;
  roomCode: string;
  floor: number;
  occupancyStatus: 'occupied' | 'available' | 'maintenance';
  invoicedVnd: number;
  allocatedVnd: number;
  outstandingVnd: number;
  electricityKwh: number;
  waterCubicMeters: number;
}

export interface MonthlyManagementReport {
  facility: {
    id: string;
    name: string;
    address: string;
  };
  filters: {
    from: string | null;
    to: string | null;
    floor: number | null;
    roomId: string | null;
  };
  filterOptions: {
    floors: number[];
    monthKeys?: string[];
    rooms: Array<{ id: string; code: string; floor: number }>;
  };
  occupancy: OccupancyReportData;
  financials: FinancialSummaryData;
  revenueBreakdown: RevenueBreakdownItem[];
  billingReconciliation: BillingReconciliationPoint[];
  cashFlow: CashFlowMonthlyPoint[];
  utilityConsumption: {
    totalElectricityKwh: number;
    totalWaterCubicMeters: number;
    series: UtilityConsumptionPoint[];
  };
  roomBreakdown: RoomPerformanceRow[];
  generatedAt: string;
}

const NON_ACTIVE_INVOICE_STATUSES = new Set(['draft', 'void']);

export function isReportableInvoiceStatus(status: string): boolean {
  return !NON_ACTIVE_INVOICE_STATUSES.has(status);
}

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toReportVietnamDateIso(date: Date): string {
  return VN_DATE_FORMATTER.format(date);
}

export function toReportVietnamMonthKey(date: Date): string {
  return toReportVietnamDateIso(date).slice(0, 7);
}

function enrichWithLedgerChain(
  ledgerEntries: readonly ReportCashLedgerInput[],
): ReportCashLedgerInput[] {
  const byId = new Map(ledgerEntries.map((e) => [e.id, e]));
  return ledgerEntries.map((entry) => {
    if (!entry.adjustedFromId) return entry;
    if (entry.originalCategory || entry.originalDescription || entry.originalSourceTicketId) {
      return entry;
    }
    let current: ReportCashLedgerInput | undefined = entry;
    const visited = new Set<string>([entry.id]);
    while (current?.adjustedFromId && !visited.has(current.adjustedFromId)) {
      visited.add(current.adjustedFromId);
      const parent = byId.get(current.adjustedFromId);
      if (!parent) break;
      current = parent;
    }
    if (!current || current.id === entry.id) return entry;
    return {
      ...entry,
      originalCategory: current.category,
      originalDescription: current.description,
      originalSourceInvoiceId: current.sourceInvoiceId,
      originalSourceTicketId: current.sourceTicketId,
    };
  });
}

function containsDepositKeyword(category?: string | null, description?: string | null): boolean {
  const hay = `${category ?? ''} ${description ?? ''}`.toLowerCase();
  return (
    hay.includes('tiền cọc') ||
    hay.includes('đặt cọc') ||
    hay.includes('cọc giữ phòng') ||
    hay.includes('nhận cọc') ||
    hay.includes('thu cọc') ||
    hay.includes('giữ chỗ') ||
    hay.includes('hoàn cọc') ||
    hay.includes('deposit')
  );
}

/**
 * FR.07.1.1 & H13: Cọc giữ chỗ / tiền cọc hợp đồng không phải doanh thu thuê thông thường.
 * Nhận diện cả bút toán bù trừ của phiếu cọc thông qua liên kết gốc (adjustedFromId) để không bị rơi vào chi vận hành.
 */
export function isDepositLedgerEntry(
  entry: Pick<
    ReportCashLedgerInput,
    | 'category'
    | 'description'
    | 'sourceInvoiceId'
    | 'adjustedFromId'
    | 'originalCategory'
    | 'originalDescription'
    | 'originalSourceInvoiceId'
  >,
): boolean {
  if (entry.sourceInvoiceId || entry.originalSourceInvoiceId) return false;
  if (entry.adjustedFromId && (entry.originalCategory || entry.originalDescription)) {
    return containsDepositKeyword(entry.originalCategory, entry.originalDescription);
  }
  return containsDepositKeyword(entry.category, entry.description);
}

export function formatShortMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  if (!year || !month) return monthKey;
  return `T${Number(month)}/${year.slice(-2)}`;
}

export function extractMonthKeyFromPeriodOrDate(
  periodCode: string | null | undefined,
  fallbackDate: Date,
): string {
  if (periodCode && /^\d{4}-\d{2}$/.test(periodCode)) {
    return periodCode;
  }
  return toReportVietnamMonthKey(fallbackDate);
}

export function buildContinuousMonthKeys(
  observedKeys: readonly string[],
  referenceDate: Date = new Date(),
  minMonths = 6,
  maxMonths = 24,
): string[] {
  const validKeys = observedKeys
    .filter((k) => /^\d{4}-\d{2}$/.test(k))
    .sort((a, b) => a.localeCompare(b));

  const endKey =
    validKeys.length > 0
      ? validKeys[validKeys.length - 1]!
      : toReportVietnamMonthKey(referenceDate);

  const [endYearStr, endMonthStr] = endKey.split('-');
  const endYear = Number(endYearStr);
  const endMonth = Number(endMonthStr);

  const startKeyFromMin = (() => {
    const d = new Date(Date.UTC(endYear, endMonth - 1 - (minMonths - 1), 1));
    return d.toISOString().slice(0, 7);
  })();

  const earliestAllowedKey = (() => {
    const d = new Date(Date.UTC(endYear, endMonth - 1 - (maxMonths - 1), 1));
    return d.toISOString().slice(0, 7);
  })();

  let startKey =
    validKeys.length > 0 && validKeys[0]! < startKeyFromMin ? validKeys[0]! : startKeyFromMin;
  // H14: Khi dữ liệu vượt 24 tháng, giữ 24 tháng MỚI NHẤT thay vì cắt mất các tháng cuối!
  if (startKey < earliestAllowedKey) {
    startKey = earliestAllowedKey;
  }

  const [startYearStr, startMonthStr] = startKey.split('-');
  let cursorYear = Number(startYearStr);
  let cursorMonth = Number(startMonthStr);

  const keys: string[] = [];
  while (cursorYear < endYear || (cursorYear === endYear && cursorMonth <= endMonth)) {
    keys.push(`${cursorYear}-${String(cursorMonth).padStart(2, '0')}`);
    cursorMonth += 1;
    if (cursorMonth > 12) {
      cursorMonth = 1;
      cursorYear += 1;
    }
  }
  return keys.slice(-maxMonths);
}

export function buildOccupancyReport(rooms: readonly ReportRoomInput[]): OccupancyReportData {
  const activeRooms = rooms.filter((r) => r.operationalStatus !== 'inactive');
  const totalRooms = activeRooms.length;
  let occupiedRooms = 0;
  let maintenanceRooms = 0;

  for (const room of activeRooms) {
    if (room.activeContractCount > 0) {
      occupiedRooms += 1;
    } else if (room.operationalStatus === 'maintenance') {
      maintenanceRooms += 1;
    }
  }

  const availableRooms = Math.max(0, totalRooms - occupiedRooms - maintenanceRooms);
  const occupancyRate = totalRooms > 0 ? Number((occupiedRooms / totalRooms).toFixed(4)) : 0;
  const occupancyRatePct = totalRooms > 0 ? Number(((occupiedRooms / totalRooms) * 100).toFixed(1)) : 0;

  return {
    totalRooms,
    occupiedRooms,
    availableRooms,
    maintenanceRooms,
    occupancyRate,
    occupancyRatePct,
  };
}

export function buildFinancialSummary(
  invoices: readonly ReportInvoiceInput[],
  payments: readonly ReportPaymentInput[],
  ledgerEntries: readonly ReportCashLedgerInput[],
  options: {
    from?: string | null;
    to?: string | null;
    today?: Date;
  } = {},
): FinancialSummaryData {
  const today = options.today ?? new Date();
  const cutoffIso = options.to ?? toReportVietnamDateIso(today);
  const hasDateFilter = Boolean(options.from || options.to);

  const reportableInvoices = invoices.filter((inv) => isReportableInvoiceStatus(inv.status));

  let invoicedVnd = 0;
  let allocatedFromInvoicesVnd = 0;
  let outstandingVnd = 0;
  let overdueVnd = 0;
  let overdueInvoiceCount = 0;

  for (const inv of reportableInvoices) {
    invoicedVnd += inv.currentTotalVnd;
    allocatedFromInvoicesVnd += inv.paidVnd;
    outstandingVnd += inv.outstandingVnd;
    const dueIso = inv.dueOn.toISOString().slice(0, 10);
    if (inv.outstandingVnd > 0 && (inv.status === 'overdue' || dueIso < cutoffIso)) {
      overdueVnd += inv.outstandingVnd;
      overdueInvoiceCount += 1;
    }
  }

  let receivedVnd = 0;
  let allocatedFromPaymentsVnd = 0;
  let pendingExcessVnd = 0;
  let pendingExcessCount = 0;

  for (const pay of payments) {
    receivedVnd += pay.amountVnd;
    allocatedFromPaymentsVnd += pay.allocatedVnd;
    if (pay.excessVnd > 0 && !pay.excessResolved) {
      pendingExcessVnd += pay.excessVnd;
      pendingExcessCount += 1;
    }
  }

  const allocatedCollectionsVnd = hasDateFilter
    ? allocatedFromPaymentsVnd
    : payments.length > 0
      ? allocatedFromPaymentsVnd
      : allocatedFromInvoicesVnd;

  let cashInflowVnd = 0;
  let cashOutflowVnd = 0;
  let repairExpenseVnd = 0;
  let depositInflowNetVnd = 0;
  let depositRefundedVnd = 0;
  const expenses = new Map<string, number>();
  const addExpense = (label: string, amount: number) =>
    expenses.set(label, (expenses.get(label) ?? 0) + amount);
  let refundedExcessVnd = 0;

  for (const entry of enrichWithLedgerChain(ledgerEntries)) {
    const isOffset =
      Boolean(entry.adjustedFromId) || entry.category.toLowerCase().includes('bù trừ');

    if (isDepositLedgerEntry(entry)) {
      // H13: Chỉ tính phần thu cọc ròng đã loại khỏi doanh thu thuê (không cộng gộp hoàn cọc / bù trừ cọc)
      if (entry.direction === 'in' && !isOffset) {
        depositInflowNetVnd += entry.amountVnd;
      } else if (entry.direction === 'out' && isOffset) {
        depositInflowNetVnd -= entry.amountVnd;
      } else if (entry.direction === 'out') {
        depositRefundedVnd += entry.amountVnd;
      } else if (isOffset) {
        depositRefundedVnd -= entry.amountVnd;
      }
      continue;
    }

    // Excess refund entry created by PATCH /me/payments/:id/resolve-excess
    if (entry.direction === 'out' && entry.sourcePaymentId) {
      refundedExcessVnd += entry.amountVnd;
      cashInflowVnd -= entry.amountVnd;
      continue;
    }

    if (entry.direction === 'in') {
      if (isOffset) {
        cashOutflowVnd -= entry.amountVnd;
        addExpense(entry.originalCategory ?? entry.category, -entry.amountVnd);
        if (entry.sourceTicketId || entry.originalSourceTicketId) {
          repairExpenseVnd -= entry.amountVnd;
        }
      } else {
        cashInflowVnd += entry.amountVnd;
      }
    } else {
      if (isOffset) {
        cashInflowVnd -= entry.amountVnd;
      } else {
        cashOutflowVnd += entry.amountVnd;
        addExpense(entry.category, entry.amountVnd);
        if (entry.sourceTicketId) {
          repairExpenseVnd += entry.amountVnd;
        }
      }
    }
  }

  const netReceivedVnd = Math.max(0, receivedVnd - refundedExcessVnd);
  const safeCashInflowVnd = Math.max(0, cashInflowVnd);
  const safeCashOutflowVnd = Math.max(0, cashOutflowVnd);
  const safeRepairExpenseVnd = Math.max(0, repairExpenseVnd);
  const depositExcludedVnd = Math.max(0, depositInflowNetVnd);

  const collectionRatePct =
    invoicedVnd > 0
      ? Number(((Math.min(allocatedCollectionsVnd, invoicedVnd) / invoicedVnd) * 100).toFixed(1))
      : 0;

  return {
    from: options.from ?? null,
    to: options.to ?? null,
    invoicedVnd,
    allocatedCollectionsVnd,
    receivedVnd: netReceivedVnd,
    pendingExcessVnd,
    pendingExcessCount,
    outstandingVnd,
    overdueVnd,
    overdueInvoiceCount,
    invoiceCount: reportableInvoices.length,
    collectionRatePct,
    cashInflowVnd: safeCashInflowVnd,
    cashOutflowVnd: safeCashOutflowVnd,
    expenseVnd: safeCashOutflowVnd,
    netCashVnd: cashInflowVnd - cashOutflowVnd,
    repairExpenseVnd: safeRepairExpenseVnd,
    depositExcludedVnd,
    depositReceivedVnd: depositInflowNetVnd,
    depositRefundedVnd,
    expenseBreakdown: [...expenses]
      .filter(([, amount]) => amount !== 0)
      .map(([label, amountVnd]) => ({ label, amountVnd }))
      .sort((a, b) => b.amountVnd - a.amountVnd || a.label.localeCompare(b.label, 'vi')),
  };
}

export function buildRevenueBreakdown(
  invoices: readonly ReportInvoiceInput[],
): RevenueBreakdownItem[] {
  const totals = {
    rent: 0,
    electricity: 0,
    water: 0,
    services: 0,
  };

  const serviceFees = new Map<string, number>();
  for (const inv of invoices) {
    if (!isReportableInvoiceStatus(inv.status)) continue;
    for (const line of inv.lines) {
      if (line.kind === 'rent') totals.rent += line.amountVnd;
      else if (line.kind === 'electricity') totals.electricity += line.amountVnd;
      else if (line.kind === 'water') totals.water += line.amountVnd;
      else if (line.kind === 'service' && line.description) {
        const name = line.description.replace(/\s*\(\d{4}-\d{2}\).*$/, '').trim();
        serviceFees.set(name || 'Dịch vụ', (serviceFees.get(name || 'Dịch vụ') ?? 0) + line.amountVnd);
      } else totals.services += line.amountVnd;
    }
  }

  return [
    { key: 'rent', label: 'Tiền thuê phòng', amountVnd: totals.rent },
    { key: 'electricity', label: 'Tiền điện', amountVnd: totals.electricity },
    { key: 'water', label: 'Tiền nước', amountVnd: totals.water },
    { key: 'services', label: serviceFees.size ? 'Dịch vụ khác & phụ thu' : 'Dịch vụ & phụ thu', amountVnd: totals.services },
    ...[...serviceFees].map(([label, amountVnd], index) => ({ key: 'service-' + index, label, amountVnd })),
  ];
}

export function buildBillingReconciliationSeries(
  invoices: readonly ReportInvoiceInput[],
  referenceDate: Date = new Date(),
  minMonths = 6,
): BillingReconciliationPoint[] {
  const reportable = invoices.filter((inv) => isReportableInvoiceStatus(inv.status));
  const byMonth = new Map<
    string,
    { issuedVnd: number; collectedVnd: number; outstandingVnd: number }
  >();

  for (const inv of reportable) {
    // H14: Gom nhóm biểu đồ đối soát theo đúng tháng phát hành giờ Việt Nam đồng nhất với bộ lọc KPI
    const key = toReportVietnamMonthKey(inv.issuedAt);
    const cur = byMonth.get(key) ?? { issuedVnd: 0, collectedVnd: 0, outstandingVnd: 0 };
    cur.issuedVnd += inv.currentTotalVnd;
    cur.collectedVnd += inv.paidVnd;
    cur.outstandingVnd += inv.outstandingVnd;
    byMonth.set(key, cur);
  }

  const keys = buildContinuousMonthKeys(Array.from(byMonth.keys()), referenceDate, minMonths);
  return keys.map((monthKey) => {
    const bucket = byMonth.get(monthKey) ?? { issuedVnd: 0, collectedVnd: 0, outstandingVnd: 0 };
    return {
      monthKey,
      month: formatShortMonthLabel(monthKey),
      issuedVnd: bucket.issuedVnd,
      collectedVnd: bucket.collectedVnd,
      outstandingVnd: bucket.outstandingVnd,
    };
  });
}

export function buildCashFlowSeries(
  ledgerEntries: readonly ReportCashLedgerInput[],
  referenceDate: Date = new Date(),
  minMonths = 6,
): CashFlowMonthlyPoint[] {
  const byMonth = new Map<string, { inflowVnd: number; outflowVnd: number }>();

  for (const entry of enrichWithLedgerChain(ledgerEntries)) {
    if (isDepositLedgerEntry(entry)) continue;
    const key = toReportVietnamMonthKey(entry.occurredAt);
    const cur = byMonth.get(key) ?? { inflowVnd: 0, outflowVnd: 0 };

    if (entry.direction === 'out' && entry.sourcePaymentId) {
      cur.inflowVnd -= entry.amountVnd;
      byMonth.set(key, cur);
      continue;
    }

    const isOffset =
      Boolean(entry.adjustedFromId) || entry.category.toLowerCase().includes('bù trừ');
    if (entry.direction === 'in') {
      if (isOffset) cur.outflowVnd -= entry.amountVnd;
      else cur.inflowVnd += entry.amountVnd;
    } else {
      if (isOffset) cur.inflowVnd -= entry.amountVnd;
      else cur.outflowVnd += entry.amountVnd;
    }
    byMonth.set(key, cur);
  }

  const keys = buildContinuousMonthKeys(Array.from(byMonth.keys()), referenceDate, minMonths);
  return keys.map((monthKey) => {
    const bucket = byMonth.get(monthKey) ?? { inflowVnd: 0, outflowVnd: 0 };
    const inflowVnd = Math.max(0, bucket.inflowVnd);
    const outflowVnd = Math.max(0, bucket.outflowVnd);
    return {
      monthKey,
      month: formatShortMonthLabel(monthKey),
      inflowVnd,
      outflowVnd,
      netVnd: bucket.inflowVnd - bucket.outflowVnd,
    };
  });
}

export function buildUtilityConsumptionSeries(
  readings: readonly ReportMeterReadingInput[],
  referenceDate: Date = new Date(),
  minMonths = 6,
): {
  totalElectricityKwh: number;
  totalWaterCubicMeters: number;
  series: UtilityConsumptionPoint[];
} {
  const byMonth = new Map<string, { electricityKwh: number; waterCubicMeters: number }>();
  let totalElectricityKwh = 0;
  let totalWaterCubicMeters = 0;

  for (const reading of readings) {
    const key = extractMonthKeyFromPeriodOrDate(reading.billingPeriodCode, reading.readAt);
    const cur = byMonth.get(key) ?? { electricityKwh: 0, waterCubicMeters: 0 };
    if (reading.utility === 'electricity') {
      cur.electricityKwh += reading.consumption;
      totalElectricityKwh += reading.consumption;
    } else if (reading.utility === 'water') {
      cur.waterCubicMeters += reading.consumption;
      totalWaterCubicMeters += reading.consumption;
    }
    byMonth.set(key, cur);
  }

  const keys = buildContinuousMonthKeys(Array.from(byMonth.keys()), referenceDate, minMonths);
  let maxElec = 0;
  let peakKey: string | null = null;
  for (const key of keys) {
    const elec = byMonth.get(key)?.electricityKwh ?? 0;
    if (elec > maxElec) {
      maxElec = elec;
      peakKey = key;
    }
  }

  return {
    totalElectricityKwh: Number(totalElectricityKwh.toFixed(2)),
    totalWaterCubicMeters: Number(totalWaterCubicMeters.toFixed(2)),
    series: keys.map((monthKey) => {
      const bucket = byMonth.get(monthKey) ?? { electricityKwh: 0, waterCubicMeters: 0 };
      return {
        monthKey,
        month: formatShortMonthLabel(monthKey),
        electricityKwh: Number(bucket.electricityKwh.toFixed(2)),
        waterCubicMeters: Number(bucket.waterCubicMeters.toFixed(2)),
        isPeak: peakKey === monthKey && maxElec > 0,
      };
    }),
  };
}

export function buildRoomPerformanceBreakdown(
  rooms: readonly ReportRoomInput[],
  invoices: readonly ReportInvoiceInput[],
  readings: readonly ReportMeterReadingInput[],
): RoomPerformanceRow[] {
  const activeRooms = rooms
    .filter((r) => r.operationalStatus !== 'inactive')
    .sort((a, b) => a.floor - b.floor || a.code.localeCompare(b.code));

  const invoiceMap = new Map<
    string,
    { invoicedVnd: number; allocatedVnd: number; outstandingVnd: number }
  >();
  for (const inv of invoices) {
    if (!isReportableInvoiceStatus(inv.status)) continue;
    const cur = invoiceMap.get(inv.roomId) ?? {
      invoicedVnd: 0,
      allocatedVnd: 0,
      outstandingVnd: 0,
    };
    cur.invoicedVnd += inv.currentTotalVnd;
    cur.allocatedVnd += inv.paidVnd;
    cur.outstandingVnd += inv.outstandingVnd;
    invoiceMap.set(inv.roomId, cur);
  }

  const utilityMap = new Map<string, { electricityKwh: number; waterCubicMeters: number }>();
  for (const r of readings) {
    const cur = utilityMap.get(r.roomId) ?? { electricityKwh: 0, waterCubicMeters: 0 };
    if (r.utility === 'electricity') cur.electricityKwh += r.consumption;
    else if (r.utility === 'water') cur.waterCubicMeters += r.consumption;
    utilityMap.set(r.roomId, cur);
  }

  return activeRooms.map((room) => {
    const inv = invoiceMap.get(room.id) ?? {
      invoicedVnd: 0,
      allocatedVnd: 0,
      outstandingVnd: 0,
    };
    const util = utilityMap.get(room.id) ?? { electricityKwh: 0, waterCubicMeters: 0 };
    const occupancyStatus: RoomPerformanceRow['occupancyStatus'] =
      room.activeContractCount > 0
        ? 'occupied'
        : room.operationalStatus === 'maintenance'
          ? 'maintenance'
          : 'available';

    return {
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      occupancyStatus,
      invoicedVnd: inv.invoicedVnd,
      allocatedVnd: inv.allocatedVnd,
      outstandingVnd: inv.outstandingVnd,
      electricityKwh: Number(util.electricityKwh.toFixed(2)),
      waterCubicMeters: Number(util.waterCubicMeters.toFixed(2)),
    };
  });
}

export function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  let str = String(value);
  if (/^[\t\r]|^\s*[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(csvEscape).join(',');
}

/**
 * Tạo chuỗi CSV chuẩn UTF-8 BOM để mở trực tiếp trên Microsoft Excel không lỗi dấu tiếng Việt.
 */
export function buildReportCsv(report: MonthlyManagementReport): string {
  const lines: string[] = [];

  lines.push(csvRow(['BÁO CÁO QUẢN TRỊ VẬN HÀNH & TÀI CHÍNH', report.facility.name]));
  lines.push(csvRow(['Địa chỉ cơ sở', report.facility.address]));
  lines.push(
    csvRow([
      'Phạm vi lọc',
      `Từ: ${report.filters.from ?? 'Tất cả'} | Đến: ${report.filters.to ?? 'Tất cả'} | Tầng: ${
        report.filters.floor !== null ? `Tầng ${report.filters.floor}` : 'Tất cả'
      }`,
    ]),
  );
  lines.push(csvRow(['Thời điểm xuất', report.generatedAt]));
  lines.push('');

  lines.push(csvRow(['1. TỔNG HỢP CHỈ SỐ CHÍNH', 'Giá trị']));
  lines.push(csvRow(['Tỷ lệ lấp đầy (%)', `${report.occupancy.occupancyRatePct}%`]));
  lines.push(
    csvRow([
      'Số phòng đang thuê / Tổng phòng',
      `${report.occupancy.occupiedRooms}/${report.occupancy.totalRooms}`,
    ]),
  );
  lines.push(csvRow(['Phòng trống', report.occupancy.availableRooms]));
  lines.push(csvRow(['Phòng bảo trì', report.occupancy.maintenanceRooms]));
  lines.push(csvRow(['Tổng tiền lập hóa đơn (VND)', report.financials.invoicedVnd]));
  lines.push(csvRow(['Tiền đã phân bổ hóa đơn (VND)', report.financials.allocatedCollectionsVnd]));
  lines.push(csvRow(['Tiền thực thu từ giao dịch (VND)', report.financials.receivedVnd]));
  lines.push(csvRow(['Tiền thừa chờ xử lý (VND)', report.financials.pendingExcessVnd]));
  lines.push(csvRow(['Công nợ tồn đọng (VND)', report.financials.outstandingVnd]));
  lines.push(csvRow(['Công nợ quá hạn (VND)', report.financials.overdueVnd]));
  lines.push(csvRow(['Tổng thu sổ quỹ (VND)', report.financials.cashInflowVnd]));
  lines.push(csvRow(['Tổng chi sổ quỹ (VND)', report.financials.cashOutflowVnd]));
  lines.push(csvRow(['Trong đó chi sửa chữa (VND)', report.financials.repairExpenseVnd]));
  lines.push(csvRow(['Dòng tiền ròng (VND)', report.financials.netCashVnd]));
  lines.push(csvRow(['Thu cọc (VND)', report.financials.depositReceivedVnd]));
  lines.push(csvRow(['Hoàn cọc (VND)', report.financials.depositRefundedVnd]));
  for (const item of report.financials.expenseBreakdown) {
    lines.push(csvRow(['Chi vận hành – ' + item.label, item.amountVnd]));
  }
  lines.push(csvRow(['Tổng điện tiêu thụ thủ công (kWh)', report.utilityConsumption.totalElectricityKwh]));
  lines.push(csvRow(['Tổng nước tiêu thụ thủ công (m3)', report.utilityConsumption.totalWaterCubicMeters]));
  lines.push('');

  lines.push(csvRow(['2. CƠ CẤU HÓA ĐƠN THEO LOẠI PHÍ', 'Số tiền (VND)']));
  for (const item of report.revenueBreakdown) {
    lines.push(csvRow([item.label, item.amountVnd]));
  }
  lines.push('');

  lines.push(csvRow(['3. ĐỐI SOÁT PHÁT HÀNH & THỰC THU THEO THÁNG', 'Phát hành (VND)', 'Đã phân bổ (VND)', 'Còn nợ (VND)']));
  for (const row of report.billingReconciliation) {
    lines.push(csvRow([row.month, row.issuedVnd, row.collectedVnd, row.outstandingVnd]));
  }
  lines.push('');

  lines.push(
    csvRow([
      '4. CHI TIẾT THEO PHÒNG',
      'Tầng',
      'Trạng thái',
      'Tổng lập hóa đơn (VND)',
      'Đã phân bổ (VND)',
      'Còn nợ (VND)',
      'Điện (kWh)',
      'Nước (m3)',
    ]),
  );
  const statusLabels: Record<RoomPerformanceRow['occupancyStatus'], string> = {
    occupied: 'Đang thuê',
    available: 'Trống',
    maintenance: 'Bảo trì',
  };
  for (const row of report.roomBreakdown) {
    lines.push(
      csvRow([
        row.roomCode,
        `Tầng ${row.floor}`,
        statusLabels[row.occupancyStatus],
        row.invoicedVnd,
        row.allocatedVnd,
        row.outstandingVnd,
        row.electricityKwh,
        row.waterCubicMeters,
      ]),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}
