export interface PricingTierInput {
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

export interface TierBreakdownItem {
  position: number;
  quantity: number;
  unitPriceVnd: number;
  amountVnd: number;
}

export interface UtilityChargeResult {
  totalVnd: number;
  effectiveUnitPriceVnd: number;
  breakdown: TierBreakdownItem[];
}

export function roundVnd(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount);
}

export interface EffectiveDateRange {
  validFrom: string;
  validTo: string | null;
}

export function subtractOneDayIso(isoDateStr: string): string {
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! - 1));
  return dt.toISOString().slice(0, 10);
}

export function hasEffectiveDateOverlap(
  a: EffectiveDateRange,
  b: EffectiveDateRange,
): boolean {
  const aEnd = a.validTo ?? '9999-12-31';
  const bEnd = b.validTo ?? '9999-12-31';
  return a.validFrom <= bEnd && b.validFrom <= aEnd;
}

export function validateMethodTiers(
  pricingMethod: 'fixed' | 'tiered',
  tiers: PricingTierInput[],
): string | null {
  if (pricingMethod === 'fixed') {
    if (tiers.length !== 1) {
      return 'Biểu giá cố định chỉ được có đúng 1 bậc [0, ∞).';
    }
    const only = tiers[0]!;
    if (only.fromQuantity !== 0 || only.toQuantity !== null) {
      return 'Biểu giá cố định phải áp dụng từ 0 đến không giới hạn.';
    }
    if (only.unitPriceVnd < 0) {
      return 'Đơn giá không được âm.';
    }
    return null;
  }
  return validateTierContinuity(tiers);
}

export function validateTierContinuity(tiers: PricingTierInput[]): string | null {
  if (tiers.length === 0) return 'Biểu giá phải có ít nhất một bậc.';
  const sorted = [...tiers].sort((a, b) => a.position - b.position);
  if (sorted[0]!.fromQuantity !== 0) {
    return 'Bậc đầu tiên phải bắt đầu từ 0.';
  }
  for (let i = 0; i < sorted.length; i++) {
    const tier = sorted[i]!;
    if (tier.unitPriceVnd < 0) return 'Đơn giá không được âm.';
    const isLast = i === sorted.length - 1;
    if (!isLast) {
      if (tier.toQuantity === null || tier.toQuantity <= tier.fromQuantity) {
        return `Bậc ${tier.position} phải có ngưỡng trên lớn hơn ngưỡng dưới.`;
      }
      const next = sorted[i + 1]!;
      if (Math.abs(next.fromQuantity - tier.toQuantity) > 1e-6) {
        return `Ngưỡng bắt đầu của bậc ${next.position} phải nối tiếp bậc ${tier.position}.`;
      }
    } else if (tier.toQuantity !== null && tier.toQuantity <= tier.fromQuantity) {
      return `Bậc cuối ${tier.position} có ngưỡng trên không hợp lệ.`;
    }
  }
  return null;
}

export function calculateUtilityCharge(
  consumption: number,
  pricingMethod: 'fixed' | 'tiered',
  tiers: PricingTierInput[],
): UtilityChargeResult {
  if (consumption <= 0 || tiers.length === 0) {
    return { totalVnd: 0, effectiveUnitPriceVnd: 0, breakdown: [] };
  }
  const sorted = [...tiers].sort((a, b) => a.position - b.position);

  if (pricingMethod === 'fixed') {
    const unitPriceVnd = sorted[0]!.unitPriceVnd;
    const totalVnd = roundVnd(consumption * unitPriceVnd);
    return {
      totalVnd,
      effectiveUnitPriceVnd: unitPriceVnd,
      breakdown: [
        {
          position: 1,
          quantity: consumption,
          unitPriceVnd,
          amountVnd: totalVnd,
        },
      ],
    };
  }

  let remaining = consumption;
  let totalRaw = 0;
  const breakdown: TierBreakdownItem[] = [];

  for (const tier of sorted) {
    if (remaining <= 0) break;
    const span = tier.toQuantity === null ? remaining : Math.max(0, tier.toQuantity - tier.fromQuantity);
    const used = Math.min(remaining, span);
    if (used > 0) {
      const amountVnd = roundVnd(used * tier.unitPriceVnd);
      totalRaw += amountVnd;
      breakdown.push({
        position: tier.position,
        quantity: used,
        unitPriceVnd: tier.unitPriceVnd,
        amountVnd,
      });
      remaining -= used;
    }
  }

  const totalVnd = roundVnd(totalRaw);
  return {
    totalVnd,
    effectiveUnitPriceVnd: consumption > 0 ? roundVnd(totalVnd / consumption) : 0,
    breakdown,
  };
}

export function calculateProratedAmount(
  monthlyAmountVnd: number,
  activeDays: number,
  totalPeriodDays: number,
): number {
  if (monthlyAmountVnd <= 0 || activeDays <= 0 || totalPeriodDays <= 0) return 0;
  if (activeDays >= totalPeriodDays) return roundVnd(monthlyAmountVnd);
  return roundVnd((monthlyAmountVnd * activeDays) / totalPeriodDays);
}
