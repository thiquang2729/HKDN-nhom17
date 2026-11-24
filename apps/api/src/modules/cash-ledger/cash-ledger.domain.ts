export type CashLedgerDirection = 'in' | 'out';

export type CashLedgerSourceKind = 'payment' | 'ticket' | 'adjustment' | 'manual';

export interface CashLedgerSummary {
  totalInVnd: number;
  totalOutVnd: number;
  netCashVnd: number;
  inCount: number;
  outCount: number;
  totalCount: number;
}

export interface MonthlyCashFlowPoint {
  monthKey: string;
  monthLabel: string;
  inflowVnd: number;
  outflowVnd: number;
  netVnd: number;
}

export interface OffsettingEntrySpec {
  direction: CashLedgerDirection;
  category: string;
  description: string;
  detail: string;
  amountVnd: number;
  channelLabel: string;
  evidenceCode: string;
}

export function normalizeDirection(
  input: 'in' | 'out' | 'income' | 'expense',
): CashLedgerDirection {
  if (input === 'income' || input === 'in') return 'in';
  return 'out';
}

export function deriveSourceKind(entry: {
  sourcePaymentId?: string | null;
  sourceInvoiceId?: string | null;
  sourceTicketId?: string | null;
  category: string;
}): CashLedgerSourceKind {
  if (entry.sourcePaymentId || entry.sourceInvoiceId) return 'payment';
  if (entry.sourceTicketId) return 'ticket';
  if (entry.category.toLowerCase().includes('bù trừ')) return 'adjustment';
  return 'manual';
}

export function buildCashLedgerSummary(
  entries: ReadonlyArray<{ direction: string; amountVnd: number }>,
): CashLedgerSummary {
  let totalInVnd = 0;
  let totalOutVnd = 0;
  let inCount = 0;
  let outCount = 0;

  for (const entry of entries) {
    const amount = Number(entry.amountVnd);
    if (entry.direction === 'in') {
      totalInVnd += amount;
      inCount += 1;
    } else {
      totalOutVnd += amount;
      outCount += 1;
    }
  }

  return {
    totalInVnd,
    totalOutVnd,
    netCashVnd: totalInVnd - totalOutVnd,
    inCount,
    outCount,
    totalCount: inCount + outCount,
  };
}

function formatMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  return `T${month}/${year}`;
}

export function buildMonthlyCashFlowSeries(
  entries: ReadonlyArray<{ occurredAt: Date; direction: string; amountVnd: number }>,
  minMonths = 6,
  referenceDate = new Date(),
): MonthlyCashFlowPoint[] {
  const byMonth = new Map<string, { inflowVnd: number; outflowVnd: number }>();
  let latestDate = referenceDate;

  for (const entry of entries) {
    const dt = entry.occurredAt;
    if (dt > latestDate) latestDate = dt;
    const key = formatMonthKey(dt.getUTCFullYear(), dt.getUTCMonth());
    const bucket = byMonth.get(key) ?? { inflowVnd: 0, outflowVnd: 0 };
    if (entry.direction === 'in') {
      bucket.inflowVnd += Number(entry.amountVnd);
    } else {
      bucket.outflowVnd += Number(entry.amountVnd);
    }
    byMonth.set(key, bucket);
  }

  // Ensure continuous trailing window of at least `minMonths` ending at `latestDate`
  const keys = new Set<string>(byMonth.keys());
  const endYear = latestDate.getUTCFullYear();
  const endMonth = latestDate.getUTCMonth();
  for (let i = minMonths - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(endYear, endMonth - i, 1));
    keys.add(formatMonthKey(d.getUTCFullYear(), d.getUTCMonth()));
  }

  const sortedKeys = Array.from(keys).sort((a, b) => a.localeCompare(b));
  return sortedKeys.map((monthKey) => {
    const bucket = byMonth.get(monthKey) ?? { inflowVnd: 0, outflowVnd: 0 };
    return {
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      inflowVnd: bucket.inflowVnd,
      outflowVnd: bucket.outflowVnd,
      netVnd: bucket.inflowVnd - bucket.outflowVnd,
    };
  });
}

export function buildOffsettingEntrySpec(
  original: {
    id: string;
    direction: string;
    amountVnd: number;
    description: string;
    evidenceCode: string;
    channelLabel: string;
  },
  input: {
    amountVnd?: number | undefined;
    reason: string;
    channelLabel?: string | undefined;
    evidenceCode?: string | undefined;
  },
): { ok: true; spec: OffsettingEntrySpec } | { ok: false; error: string } {
  const originalAmount = Number(original.amountVnd);
  const adjustAmount = input.amountVnd ?? originalAmount;

  if (!Number.isInteger(adjustAmount) || adjustAmount <= 0) {
    return { ok: false, error: 'Số tiền bù trừ phải là số nguyên dương.' };
  }
  if (adjustAmount > originalAmount) {
    return {
      ok: false,
      error: `Số tiền bù trừ (${adjustAmount.toLocaleString('vi-VN')} đ) không được vượt quá bút toán gốc (${originalAmount.toLocaleString('vi-VN')} đ).`,
    };
  }

  const oppositeDirection: CashLedgerDirection = original.direction === 'in' ? 'out' : 'in';
  const trimmedCode = input.evidenceCode?.trim();
  const fallbackCode = `BT_${original.evidenceCode}`.slice(0, 64);

  return {
    ok: true,
    spec: {
      direction: oppositeDirection,
      category: 'Điều chỉnh bù trừ',
      description: `Bù trừ ${original.evidenceCode} — ${original.description}`.slice(0, 255),
      detail: `Bù trừ cho bút toán #${original.id.slice(0, 8).toUpperCase()}: ${input.reason.trim()}`.slice(
        0,
        500,
      ),
      amountVnd: adjustAmount,
      channelLabel: input.channelLabel?.trim() || original.channelLabel || 'Điều chỉnh sổ quỹ',
      evidenceCode: trimmedCode && trimmedCode.length >= 2 ? trimmedCode : fallbackCode,
    },
  };
}
