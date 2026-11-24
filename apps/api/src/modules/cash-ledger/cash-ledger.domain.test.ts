import { describe, expect, it } from 'vitest';
import {
  buildCashLedgerSummary,
  buildMonthlyCashFlowSeries,
  buildOffsettingEntrySpec,
  deriveSourceKind,
  normalizeDirection,
} from './cash-ledger.domain.js';
import { adjustCashEntrySchema, createCashEntrySchema } from './cash-ledger.schemas.js';

describe('cash-ledger.domain', () => {
  it('normalizes in/out and income/expense directions', () => {
    expect(normalizeDirection('in')).toBe('in');
    expect(normalizeDirection('income')).toBe('in');
    expect(normalizeDirection('out')).toBe('out');
    expect(normalizeDirection('expense')).toBe('out');
  });

  it('derives source kind accurately for payment, ticket, adjustment, and manual entries', () => {
    expect(
      deriveSourceKind({
        sourcePaymentId: 'pay-1',
        sourceInvoiceId: 'inv-1',
        sourceTicketId: null,
        category: 'Thu tiền hóa đơn',
      }),
    ).toBe('payment');

    expect(
      deriveSourceKind({
        sourcePaymentId: null,
        sourceInvoiceId: null,
        sourceTicketId: 'tkt-1',
        category: 'Chi phí sửa chữa',
      }),
    ).toBe('ticket');

    expect(
      deriveSourceKind({
        sourcePaymentId: null,
        sourceInvoiceId: null,
        sourceTicketId: null,
        category: 'Điều chỉnh bù trừ',
      }),
    ).toBe('adjustment');

    expect(
      deriveSourceKind({
        sourcePaymentId: null,
        sourceInvoiceId: null,
        sourceTicketId: null,
        category: 'Chi vận hành & vệ sinh',
      }),
    ).toBe('manual');
  });

  it('computes cash ledger summary totals and counts', () => {
    const summary = buildCashLedgerSummary([
      { direction: 'in', amountVnd: 5_000_000 },
      { direction: 'in', amountVnd: 2_500_000 },
      { direction: 'out', amountVnd: 1_200_000 },
    ]);
    expect(summary).toEqual({
      totalInVnd: 7_500_000,
      totalOutVnd: 1_200_000,
      netCashVnd: 6_300_000,
      inCount: 2,
      outCount: 1,
      totalCount: 3,
    });
  });

  it('builds a continuous chronological monthly cash flow series', () => {
    const series = buildMonthlyCashFlowSeries(
      [
        { occurredAt: new Date('2026-09-10T08:00:00Z'), direction: 'in', amountVnd: 10_000_000 },
        { occurredAt: new Date('2026-09-20T08:00:00Z'), direction: 'out', amountVnd: 3_000_000 },
        { occurredAt: new Date('2026-11-05T08:00:00Z'), direction: 'in', amountVnd: 12_000_000 },
      ],
      6,
      new Date('2026-11-24T00:00:00Z'),
    );

    expect(series.length).toBe(6);
    expect(series[0]?.monthKey).toBe('2026-06');
    expect(series[series.length - 1]?.monthKey).toBe('2026-11');
    const sep = series.find((p) => p.monthKey === '2026-09');
    expect(sep).toEqual({
      monthKey: '2026-09',
      monthLabel: 'T09/2026',
      inflowVnd: 10_000_000,
      outflowVnd: 3_000_000,
      netVnd: 7_000_000,
    });
  });

  it('builds offsetting entry spec with opposite direction and validates amount cap', () => {
    const original = {
      id: '11111111-1111-4111-8111-111111111111',
      direction: 'out',
      amountVnd: 1_500_000,
      description: 'Chi sửa ống nước tầng 2',
      evidenceCode: 'PC_QUY_001',
      channelLabel: 'Tiền mặt',
    };

    const full = buildOffsettingEntrySpec(original, { reason: 'Nhập nhầm số tiền chi' });
    expect(full.ok).toBe(true);
    if (full.ok) {
      expect(full.spec.direction).toBe('in');
      expect(full.spec.amountVnd).toBe(1_500_000);
      expect(full.spec.category).toBe('Điều chỉnh bù trừ');
      expect(full.spec.evidenceCode).toBe('BT_PC_QUY_001');
    }

    const partial = buildOffsettingEntrySpec(original, {
      amountVnd: 500_000,
      reason: 'Thợ hoàn lại 500k vật tư dư',
      evidenceCode: 'BT_CUSTOM_01',
    });
    expect(partial.ok).toBe(true);
    if (partial.ok) {
      expect(partial.spec.amountVnd).toBe(500_000);
      expect(partial.spec.evidenceCode).toBe('BT_CUSTOM_01');
    }

    const tooLarge = buildOffsettingEntrySpec(original, {
      amountVnd: 2_000_000,
      reason: 'Vượt quá bút toán gốc',
    });
    expect(tooLarge.ok).toBe(false);
  });

  it('validates create and adjust schemas', () => {
    expect(
      createCashEntrySchema.safeParse({
        direction: 'expense',
        category: 'Chi vận hành & vệ sinh',
        description: 'Thanh toán tiền rác tháng 11',
        amountVnd: 450_000,
        evidenceCode: 'PC_QUY_1101',
      }).success,
    ).toBe(true);

    expect(
      createCashEntrySchema.safeParse({
        direction: 'out',
        category: 'Chi',
        description: 'Số tiền âm',
        amountVnd: -100,
        evidenceCode: 'PC_01',
      }).success,
    ).toBe(false);

    expect(
      adjustCashEntrySchema.safeParse({
        reason: 'Bù trừ do nhập trùng phiếu chi',
      }).success,
    ).toBe(true);
  });
});
