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
  adjustedFromId?: string | null;
  sourcePaymentId?: string | null;
  sourceInvoiceId?: string | null;
  sourceTicketId?: string | null;
  category: string;
}): CashLedgerSourceKind {
  if (entry.adjustedFromId) return 'adjustment';
  if (entry.sourcePaymentId || entry.sourceInvoiceId) return 'payment';
  if (entry.sourceTicketId) return 'ticket';
  if (entry.category.toLowerCase().includes('bù trừ')) return 'adjustment';
  return 'manual';
}

export function canAdjustLedgerEntry(
  entry: {
    amountVnd: number;
    adjustedFromId?: string | null;
    sourcePaymentId?: string | null;
    sourceInvoiceId?: string | null;
    sourceTicketId?: string | null;
    category: string;
  },
  alreadyAdjustedVnd = 0,
):
  | { ok: true; remainingAdjustableVnd: number }
  | { ok: false; reason: string; remainingAdjustableVnd: number } {
  const kind = deriveSourceKind(entry);
  if (kind === 'adjustment') {
    return {
      ok: false,
      reason: 'Không thể lập bút toán bù trừ chồng lên một bút toán bù trừ khác.',
      remainingAdjustableVnd: 0,
    };
  }
  if (kind === 'payment' || kind === 'ticket') {
    return {
      ok: false,
      reason:
        'Bút toán phát sinh tự động từ Hóa đơn hoặc Sự cố không được bù trừ rời trên sổ quỹ.',
      remainingAdjustableVnd: 0,
    };
  }
  const remaining = Math.max(0, Number(entry.amountVnd) - Number(alreadyAdjustedVnd));
  if (remaining <= 0) {
    return {
      ok: false,
      reason: 'Bút toán gốc này đã được bù trừ hết giá trị.',
      remainingAdjustableVnd: 0,
    };
  }
  return { ok: true, remainingAdjustableVnd: remaining };
}

export function buildCashLedgerSummary(
  entries: ReadonlyArray<{
    direction: string;
    amountVnd: number;
    adjustedFromId?: string | null;
    category?: string;
  }>,
): CashLedgerSummary {
  let totalInVnd = 0;
  let totalOutVnd = 0;
  let inCount = 0;
  let outCount = 0;

  for (const entry of entries) {
    const amount = Number(entry.amountVnd);
    const isOffset =
      Boolean(entry.adjustedFromId) ||
      Boolean(entry.category && entry.category.toLowerCase().includes('bù trừ'));

    if (entry.direction === 'in') {
      inCount += 1;
      if (isOffset) {
        totalOutVnd -= amount;
      } else {
        totalInVnd += amount;
      }
    } else {
      outCount += 1;
      if (isOffset) {
        totalInVnd -= amount;
      } else {
        totalOutVnd += amount;
      }
    }
  }

  const safeInVnd = Math.max(0, totalInVnd);
  const safeOutVnd = Math.max(0, totalOutVnd);

  return {
    totalInVnd: safeInVnd,
    totalOutVnd: safeOutVnd,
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
  entries: ReadonlyArray<{
    occurredAt: Date;
    direction: string;
    amountVnd: number;
    adjustedFromId?: string | null;
    category?: string;
  }>,
  minMonths = 6,
  referenceDate = new Date(),
): MonthlyCashFlowPoint[] {
  const byMonth = new Map<string, { inflowVnd: number; outflowVnd: number }>();
  let latestDate = referenceDate;

  for (const entry of entries) {
    const dt = entry.occurredAt;
    if (dt > latestDate) latestDate = dt;
    const vnDt = new Date(dt.getTime() + 7 * 3600 * 1000);
    const key = formatMonthKey(vnDt.getUTCFullYear(), vnDt.getUTCMonth());
    const bucket = byMonth.get(key) ?? { inflowVnd: 0, outflowVnd: 0 };
    const amount = Number(entry.amountVnd);
    const isOffset =
      Boolean(entry.adjustedFromId) ||
      Boolean(entry.category && entry.category.toLowerCase().includes('bù trừ'));

    if (entry.direction === 'in') {
      if (isOffset) {
        bucket.outflowVnd -= amount;
      } else {
        bucket.inflowVnd += amount;
      }
    } else {
      if (isOffset) {
        bucket.inflowVnd -= amount;
      } else {
        bucket.outflowVnd += amount;
      }
    }
    byMonth.set(key, bucket);
  }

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
    const inflowVnd = Math.max(0, bucket.inflowVnd);
    const outflowVnd = Math.max(0, bucket.outflowVnd);
    return {
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      inflowVnd,
      outflowVnd,
      netVnd: bucket.inflowVnd - bucket.outflowVnd,
    };
  });
}

export function buildOffsettingEntrySpec(
  original: {
    id: string;
    direction: string;
    amountVnd: number;
    category?: string;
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
  alreadyAdjustedVnd = 0,
): { ok: true; spec: OffsettingEntrySpec } | { ok: false; error: string } {
  const originalAmount = Number(original.amountVnd);
  const remainingAmount = Math.max(0, originalAmount - Number(alreadyAdjustedVnd));
  const adjustAmount = input.amountVnd ?? remainingAmount;

  if (!Number.isInteger(adjustAmount) || adjustAmount <= 0) {
    return { ok: false, error: 'Số tiền bù trừ phải là số nguyên dương.' };
  }
  if (adjustAmount > remainingAmount) {
    return {
      ok: false,
      error: `Số tiền bù trừ (${adjustAmount.toLocaleString('vi-VN')} đ) không được vượt quá phần còn lại của bút toán gốc (${remainingAmount.toLocaleString('vi-VN')} đ).`,
    };
  }

  const oppositeDirection: CashLedgerDirection = original.direction === 'in' ? 'out' : 'in';
  const trimmedCode = input.evidenceCode?.trim();
  const fallbackCode = `BT_${original.evidenceCode}`.slice(0, 64);
  const categoryTag = original.category ? ` [${original.category}]` : '';

  return {
    ok: true,
    spec: {
      direction: oppositeDirection,
      category: 'Điều chỉnh bù trừ',
      description: `Bù trừ ${original.evidenceCode}${categoryTag} — ${original.description}`.slice(
        0,
        255,
      ),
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
