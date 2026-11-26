import { describe, expect, it } from 'vitest';
import {
  calculateProratedAmount,
  calculateUtilityCharge,
  validateMethodTiers,
  validateTierContinuity,
} from './pricing.domain.js';

describe('pricing.domain', () => {
  it('calculates fixed tariff accurately with VND rounding', () => {
    const result = calculateUtilityCharge(123.5, 'fixed', [
      { position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 3500 },
    ]);
    expect(result.totalVnd).toBe(432250);
    expect(result.effectiveUnitPriceVnd).toBe(3500);
    expect(result.breakdown).toHaveLength(1);
  });

  it('calculates progressive tiered tariff across exact tier boundaries', () => {
    const tiers = [
      { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 2000 },
      { position: 2, fromQuantity: 50, toQuantity: 100, unitPriceVnd: 2500 },
      { position: 3, fromQuantity: 100, toQuantity: null, unitPriceVnd: 3500 },
    ];
    expect(validateTierContinuity(tiers)).toBeNull();

    // Exact boundary 50
    expect(calculateUtilityCharge(50, 'tiered', tiers).totalVnd).toBe(100000);
    // Boundary + 1 = 51
    expect(calculateUtilityCharge(51, 'tiered', tiers).totalVnd).toBe(102500);
    // Across all 3 tiers: 50*2000 + 50*2500 + 20*3500 = 100000 + 125000 + 70000 = 295000
    const res = calculateUtilityCharge(120, 'tiered', tiers);
    expect(res.totalVnd).toBe(295000);
    expect(res.breakdown).toHaveLength(3);
  });

  it('rejects discontinuous or bounded-last-tier configurations, and never gives excess consumption for free (H7)', () => {
    expect(
      validateTierContinuity([
        { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 2000 },
        { position: 2, fromQuantity: 60, toQuantity: null, unitPriceVnd: 3000 },
      ]),
    ).not.toBeNull();

    // Last tier must have toQuantity = null
    expect(
      validateTierContinuity([
        { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 2000 },
        { position: 2, fromQuantity: 50, toQuantity: 100, unitPriceVnd: 3000 },
      ]),
    ).not.toBeNull();

    // Defensive calculation: even if legacy DB row had bounded last tier, excess above 100 is billed at top tier
    const defensive = calculateUtilityCharge(150, 'tiered', [
      { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 2000 },
      { position: 2, fromQuantity: 50, toQuantity: 100, unitPriceVnd: 3000 },
    ]);
    // 50*2000 + 100*3000 = 400,000 (not 250,000)
    expect(defensive.totalVnd).toBe(400_000);
  });

  it('calculates prorated monthly amount for partial period', () => {
    expect(calculateProratedAmount(6_000_000, 15, 30)).toBe(3_000_000);
    expect(calculateProratedAmount(5_000_000, 10, 30)).toBe(1_666_667);
    expect(calculateProratedAmount(5_000_000, 31, 30)).toBe(5_000_000);
  });

  it('rejects single-tier tiered plans and reports duplicate tier positions explicitly (M4)', () => {
    expect(
      validateMethodTiers('tiered', [
        { position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 3500 },
      ]),
    ).toContain('tối thiểu 2 bậc');

    const dupMsg = validateTierContinuity([
      { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 2000 },
      { position: 1, fromQuantity: 50, toQuantity: null, unitPriceVnd: 3000 },
    ]);
    expect(dupMsg).toContain('position = 1');
  });
});
