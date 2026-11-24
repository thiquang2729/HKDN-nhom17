import { describe, expect, it } from 'vitest';
import {
  buildDebtSummary,
  canRemindInvoice,
  deriveDebtStatus,
  sortDebtItems,
} from './debts.domain.js';
import { createDebtReminderSchema } from './debts.schemas.js';

describe('debts.domain', () => {
  it('derives debt status accurately based on due date and paid amount', () => {
    const today = new Date('2026-11-24T00:00:00Z');
    const pastDue = new Date('2026-11-10T00:00:00Z');
    const futureDue = new Date('2026-12-05T00:00:00Z');

    expect(deriveDebtStatus(0, 3_000_000, pastDue, today)).toBe('overdue');
    expect(deriveDebtStatus(1_000_000, 2_000_000, pastDue, today)).toBe('overdue');
    expect(deriveDebtStatus(1_000_000, 2_000_000, futureDue, today)).toBe('partially_paid');
    expect(deriveDebtStatus(0, 3_000_000, futureDue, today)).toBe('issued');
  });

  it('sorts debts by priority (overdue -> partially_paid -> issued), then overdueDays desc, then outstandingVnd desc', () => {
    const sorted = sortDebtItems([
      { id: 'issued-high', status: 'issued', overdueDays: 0, outstandingVnd: 5_000_000 },
      { id: 'partial-1', status: 'partially_paid', overdueDays: 0, outstandingVnd: 1_500_000 },
      { id: 'overdue-3d', status: 'overdue', overdueDays: 3, outstandingVnd: 2_000_000 },
      { id: 'overdue-10d', status: 'overdue', overdueDays: 10, outstandingVnd: 1_000_000 },
      { id: 'overdue-3d-big', status: 'overdue', overdueDays: 3, outstandingVnd: 4_000_000 },
    ]);

    expect(sorted.map((item) => item.id)).toEqual([
      'overdue-10d',
      'overdue-3d-big',
      'overdue-3d',
      'partial-1',
      'issued-high',
    ]);
  });

  it('enforces RBAC on buildDebtSummary: omits financial totals for manager and includes them for admin', () => {
    const items = [
      { status: 'overdue' as const, outstandingVnd: 4_000_000 },
      { status: 'partially_paid' as const, outstandingVnd: 1_500_000 },
      { status: 'issued' as const, outstandingVnd: 3_000_000 },
    ];

    const managerSummary = buildDebtSummary(items, 2, false);
    expect(managerSummary).toEqual({
      unpaidCount: 3,
      overdueCount: 1,
      partialCount: 1,
      issuedCount: 1,
    });
    expect(managerSummary.totalOutstandingVnd).toBeUndefined();
    expect(managerSummary.totalOverdueVnd).toBeUndefined();
    expect(managerSummary.pendingExcessCount).toBeUndefined();

    const adminSummary = buildDebtSummary(items, 2, true);
    expect(adminSummary).toEqual({
      unpaidCount: 3,
      overdueCount: 1,
      partialCount: 1,
      issuedCount: 1,
      totalOutstandingVnd: 8_500_000,
      totalOverdueVnd: 4_000_000,
      partialRemainingVnd: 1_500_000,
      pendingExcessCount: 2,
    });
  });

  it('blocks reminding void, draft, or fully paid invoices', () => {
    expect(canRemindInvoice({ status: 'issued', outstandingVnd: 500_000 })).toEqual({ ok: true });
    expect(canRemindInvoice({ status: 'void', outstandingVnd: 500_000 }).ok).toBe(false);
    expect(canRemindInvoice({ status: 'draft', outstandingVnd: 500_000 }).ok).toBe(false);
    expect(canRemindInvoice({ status: 'paid', outstandingVnd: 0 }).ok).toBe(false);
  });

  it('validates createDebtReminderSchema for single, batch, and scoped modes', () => {
    expect(
      createDebtReminderSchema.safeParse({
        invoiceId: '11111111-1111-4111-8111-111111111111',
        reason: 'Nhắc đóng tiền phòng kỳ 11',
      }).success,
    ).toBe(true);
    expect(
      createDebtReminderSchema.safeParse({
        scope: 'overdue',
        channel: 'email',
        reason: 'Nhắc các hóa đơn quá hạn kỳ 11',
      }).success,
    ).toBe(true);
    expect(
      createDebtReminderSchema.safeParse({
        reason: 'Thiếu target hóa đơn hoặc scope',
      }).success,
    ).toBe(false);
  });
});
