import { computeOverdueDays } from '../billing/billing.domain.js';

export type DebtStatus = 'overdue' | 'partially_paid' | 'issued';

export const DEBT_STATUS_PRIORITY: Record<DebtStatus, number> = {
  overdue: 0,
  partially_paid: 1,
  issued: 2,
};

export function deriveDebtStatus(
  paidVnd: number,
  outstandingVnd: number,
  dueOn: Date,
  today: Date,
): DebtStatus {
  const overdueDays = computeOverdueDays(dueOn, outstandingVnd, today);
  if (overdueDays > 0) return 'overdue';
  if (paidVnd > 0) return 'partially_paid';
  return 'issued';
}

export function sortDebtItems<
  T extends { status: DebtStatus; overdueDays: number; outstandingVnd: number },
>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const priorityDiff = DEBT_STATUS_PRIORITY[a.status] - DEBT_STATUS_PRIORITY[b.status];
    if (priorityDiff !== 0) return priorityDiff;
    if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
    return b.outstandingVnd - a.outstandingVnd;
  });
}

export interface DebtSummaryItemInput {
  status: DebtStatus;
  outstandingVnd: number;
}

export interface DebtSummaryResult {
  unpaidCount: number;
  overdueCount: number;
  partialCount: number;
  issuedCount: number;
  // Admin-only building-wide financial totals (docs/ROLES.md section 4)
  totalOutstandingVnd?: number;
  totalOverdueVnd?: number;
  partialRemainingVnd?: number;
  pendingExcessCount?: number;
}

export function buildDebtSummary(
  items: readonly DebtSummaryItemInput[],
  pendingExcessCount: number,
  isAdmin: boolean,
): DebtSummaryResult {
  const overdueItems = items.filter((item) => item.status === 'overdue');
  const partialItems = items.filter((item) => item.status === 'partially_paid');
  const issuedItems = items.filter((item) => item.status === 'issued');

  const base: DebtSummaryResult = {
    unpaidCount: items.length,
    overdueCount: overdueItems.length,
    partialCount: partialItems.length,
    issuedCount: issuedItems.length,
  };

  if (!isAdmin) {
    return base;
  }

  return {
    ...base,
    totalOutstandingVnd: items.reduce((sum, item) => sum + item.outstandingVnd, 0),
    totalOverdueVnd: overdueItems.reduce((sum, item) => sum + item.outstandingVnd, 0),
    partialRemainingVnd: partialItems.reduce((sum, item) => sum + item.outstandingVnd, 0),
    pendingExcessCount,
  };
}

export function canRemindInvoice(input: {
  status: string;
  outstandingVnd: number;
}): { ok: true } | { ok: false; reason: string } {
  if (input.status === 'void') {
    return { ok: false, reason: 'Hóa đơn đã bị hủy, không thể gửi nhắc nợ.' };
  }
  if (input.status === 'draft') {
    return { ok: false, reason: 'Hóa đơn chưa phát hành, không thể gửi nhắc nợ.' };
  }
  if (input.outstandingVnd <= 0) {
    return { ok: false, reason: 'Hóa đơn đã thanh toán đủ, không cần nhắc nợ.' };
  }
  return { ok: true };
}
