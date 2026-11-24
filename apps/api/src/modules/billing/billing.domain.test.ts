import { describe, expect, it } from 'vitest';
import {
  buildInvoiceEtag,
  buildInvoiceNumber,
  buildReconciliationSeries,
  canVoidInvoice,
  computeOverdueDays,
  deriveInvoiceStatus,
} from './billing.domain.js';
import { batchInvoiceSchema, voidInvoiceSchema } from './billing.schemas.js';

describe('billing.domain', () => {
  it('derives invoice status accurately including terminal void and overdue', () => {
    const today = new Date('2026-11-10T00:00:00Z');
    const futureDue = new Date('2026-11-15T00:00:00Z');
    const pastDue = new Date('2026-11-05T00:00:00Z');

    expect(deriveInvoiceStatus('void', 0, 0, pastDue, today)).toBe('void');
    expect(deriveInvoiceStatus('void', 0, 1000, pastDue, today)).toBe('void');
    expect(deriveInvoiceStatus('issued', 5_000_000, 0, pastDue, today)).toBe('paid');
    expect(deriveInvoiceStatus('issued', 0, 5_000_000, futureDue, today)).toBe('issued');
    expect(deriveInvoiceStatus('issued', 1_000_000, 4_000_000, futureDue, today)).toBe(
      'partially_paid',
    );
    expect(deriveInvoiceStatus('issued', 1_000_000, 4_000_000, pastDue, today)).toBe('overdue');
    expect(computeOverdueDays(pastDue, 4_000_000, today)).toBe(5);
    expect(computeOverdueDays(pastDue, 0, today)).toBe(0);
  });

  it('enforces voiding rules (only unpaid non-void invoices)', () => {
    expect(canVoidInvoice({ status: 'issued', paidVnd: 0, paymentCount: 0 })).toEqual({
      ok: true,
    });
    expect(canVoidInvoice({ status: 'void', paidVnd: 0, paymentCount: 0 }).ok).toBe(false);
    expect(canVoidInvoice({ status: 'partially_paid', paidVnd: 500_000, paymentCount: 1 }).ok).toBe(
      false,
    );
    expect(canVoidInvoice({ status: 'issued', paidVnd: 0, paymentCount: 1 }).ok).toBe(false);
  });

  it('builds deterministic invoice number and ETag', () => {
    expect(buildInvoiceNumber('2026-11', 'P.101')).toBe('INV-202611-P101');
    expect(buildInvoiceEtag({ id: 'inv-1', version: 2 })).toBe('W/"inv-inv-1-v2"');
  });

  it('aggregates reconciliation series chronologically and excludes void/draft invoices', () => {
    const series = buildReconciliationSeries([
      {
        status: 'issued',
        periodCode: '2026-10',
        periodStartsOn: new Date('2026-10-01T00:00:00Z'),
        currentTotalVnd: 4_000_000,
        paidVnd: 3_000_000,
      },
      {
        status: 'void',
        periodCode: '2026-10',
        periodStartsOn: new Date('2026-10-01T00:00:00Z'),
        currentTotalVnd: 5_000_000,
        paidVnd: 0,
      },
      {
        status: 'paid',
        periodCode: '2026-09',
        periodStartsOn: new Date('2026-09-01T00:00:00Z'),
        currentTotalVnd: 3_500_000,
        paidVnd: 3_500_000,
      },
    ]);

    expect(series).toEqual([
      { monthKey: '2026-09', monthLabel: 'T9/26', issuedVnd: 3_500_000, collectedVnd: 3_500_000 },
      { monthKey: '2026-10', monthLabel: 'T10/26', issuedVnd: 4_000_000, collectedVnd: 3_000_000 },
    ]);
  });

  it('validates billing schemas', () => {
    expect(
      batchInvoiceSchema.safeParse({
        billingPeriodId: '22222222-2222-4222-8222-222222222222',
      }).success,
    ).toBe(true);
    expect(voidInvoiceSchema.safeParse({ reason: 'Nhập nhầm đơn giá dịch vụ' }).success).toBe(true);
    expect(voidInvoiceSchema.safeParse({ reason: 'ab' }).success).toBe(false);
  });
});
