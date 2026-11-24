import { describe, expect, it } from 'vitest';
import { allocatePayment } from './payments.domain.js';

describe('payments.domain', () => {
  it('allocates partial payment correctly', () => {
    const res = allocatePayment(5_000_000, 2_000_000);
    expect(res).toEqual({
      allocatedVnd: 2_000_000,
      excessVnd: 0,
      newOutstandingVnd: 3_000_000,
      nextStatus: 'partially_paid',
    });
  });

  it('allocates exact full payment correctly', () => {
    const res = allocatePayment(5_000_000, 5_000_000);
    expect(res).toEqual({
      allocatedVnd: 5_000_000,
      excessVnd: 0,
      newOutstandingVnd: 0,
      nextStatus: 'paid',
    });
  });

  it('records excess amount without auto-applying elsewhere', () => {
    const res = allocatePayment(3_000_000, 3_500_000);
    expect(res).toEqual({
      allocatedVnd: 3_000_000,
      excessVnd: 500_000,
      newOutstandingVnd: 0,
      nextStatus: 'paid',
    });
  });
});
