export type InvoiceDisplayStatus =
  | 'paid'
  | 'partially_paid'
  | 'issued'
  | 'overdue'
  | 'void';

export interface ReconciliationPoint {
  monthKey: string;
  monthLabel: string;
  issuedVnd: number;
  collectedVnd: number;
}

export function computeOverdueDays(
  dueOn: Date,
  outstandingVnd: number,
  today: Date = new Date(),
): number {
  if (outstandingVnd <= 0) return 0;
  const diffMs = today.getTime() - dueOn.getTime();
  return diffMs > 0 ? Math.floor(diffMs / 86_400_000) : 0;
}

export function deriveInvoiceStatus(
  storedStatus: string,
  paidVnd: number,
  outstandingVnd: number,
  dueOn: Date,
  today: Date = new Date(),
): InvoiceDisplayStatus {
  if (storedStatus === 'void') return 'void';
  if (outstandingVnd <= 0) return 'paid';
  if (computeOverdueDays(dueOn, outstandingVnd, today) > 0) return 'overdue';
  if (paidVnd > 0) return 'partially_paid';
  return 'issued';
}

export function buildInvoiceEtag(invoice: { id: string; version: number }): string {
  return `W/"inv-${invoice.id}-v${invoice.version}"`;
}

export function buildActiveInvoiceSlotKey(
  billingPeriodId: string,
  contractId: string,
): string {
  return `${billingPeriodId}:${contractId}`;
}

export function splitSharedRoomAmountVnd(
  totalVnd: number,
  slotIndex: number,
  slotCount: number,
): number {
  const roundedTotal = Math.max(0, Math.round(totalVnd));
  if (slotCount <= 1) return roundedTotal;
  const base = Math.floor(roundedTotal / slotCount);
  const remainder = roundedTotal - base * slotCount;
  return slotIndex === 0 ? base + remainder : base;
}

export function buildInvoiceNumber(
  periodCode: string,
  roomCode: string,
  options?: {
    coTenantSlot?: number;
    coTenantCount?: number;
    reissueSeq?: number;
  },
): string {
  const cleanPeriod = periodCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 12);
  const cleanRoom = roomCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 12);
  const slotPart =
    options?.coTenantCount && options.coTenantCount > 1
      ? `-S${(options.coTenantSlot ?? 0) + 1}`
      : '';
  const reissuePart =
    options?.reissueSeq && options.reissueSeq > 1 ? `-R${options.reissueSeq}` : '';
  return `INV-${cleanPeriod}-${cleanRoom}${slotPart}${reissuePart}`;
}

export function canVoidInvoice(invoice: {
  status: string;
  paidVnd: number;
  paymentCount: number;
}): { ok: true } | { ok: false; reason: string } {
  if (invoice.status === 'void') {
    return { ok: false, reason: 'Hóa đơn này đã bị hủy trước đó.' };
  }
  if (invoice.paidVnd > 0 || invoice.paymentCount > 0) {
    return {
      ok: false,
      reason: 'Không thể hủy hóa đơn đã có khoản thanh toán được phân bổ.',
    };
  }
  return { ok: true };
}

export function buildReconciliationSeries(
  invoices: Array<{
    status: string;
    periodCode: string;
    periodStartsOn: Date;
    currentTotalVnd: number;
    paidVnd: number;
  }>,
): ReconciliationPoint[] {
  const buckets = new Map<
    string,
    { monthKey: string; monthLabel: string; issuedVnd: number; collectedVnd: number }
  >();

  for (const inv of invoices) {
    if (inv.status === 'void' || inv.status === 'draft') continue;
    const vnDate = new Date(inv.periodStartsOn.getTime() + 7 * 3600 * 1000);
    const year = vnDate.getUTCFullYear();
    const month = vnDate.getUTCMonth() + 1;
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const shortYear = String(year).slice(-2);
    const monthLabel = `T${month}/${shortYear}`;
    const existing = buckets.get(monthKey) ?? {
      monthKey,
      monthLabel,
      issuedVnd: 0,
      collectedVnd: 0,
    };
    existing.issuedVnd += Math.round(inv.currentTotalVnd);
    existing.collectedVnd += Math.round(inv.paidVnd);
    buckets.set(monthKey, existing);
  }

  return Array.from(buckets.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}
