export interface PricingTierInput {
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

export interface TierBreakdownItem {
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  quantity: number;
  unitPriceVnd: number;
  amountVnd: number;
}

export interface UtilityChargeResult {
  totalVnd: number;
  effectiveUnitPriceVnd: number;
  breakdown: TierBreakdownItem[];
}

export interface PeriodProrationResult {
  activeDays: number;
  totalPeriodDays: number;
  isProrated: boolean;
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

export function buildTariffPlanEtag(id: string, version: number): string {
  return `W/"tp-${id}-v${version}"`;
}

export function buildServiceItemEtag(id: string, version: number): string {
  return `W/"svc-${id}-v${version}"`;
}

export function buildServiceRateEtag(id: string, version: number): string {
  return `W/"sr-${id}-v${version}"`;
}

export function matchesIfMatchEtag(
  expectedEtag: string,
  ifMatchHeader?: string | null,
): boolean {
  if (!ifMatchHeader) return true;
  const trimmed = ifMatchHeader.trim();
  if (!trimmed || trimmed === '*') return false;
  return trimmed === expectedEtag;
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
  if (tiers.length < 2) {
    return 'Biểu giá bậc thang lũy tiến cần tối thiểu 2 bậc (nếu chỉ có 1 mức giá, hãy chọn phương thức Giá cố định).';
  }
  return validateTierContinuity(tiers);
}

export function validateTierContinuity(tiers: PricingTierInput[]): string | null {
  if (tiers.length === 0) return 'Biểu giá phải có ít nhất một bậc.';
  const seenPositions = new Set<number>();
  for (const tier of tiers) {
    if (seenPositions.has(tier.position)) {
      return `Thứ tự bậc thang (position = ${tier.position}) bị trùng lặp.`;
    }
    seenPositions.add(tier.position);
  }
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
    } else if (tier.toQuantity !== null) {
      return `Bậc cuối cùng (${tier.position}) phải để trống ngưỡng trên (áp dụng đến ∞) để bao phủ toàn bộ sản lượng.`;
    }
  }
  return null;
}

export function computePeriodProration(
  contractStartsOn: Date,
  contractEndsOn: Date,
  periodStartsOn: Date,
  periodEndsOn: Date,
): PeriodProrationResult {
  const DAY_MS = 86_400_000;
  const pStart = Date.UTC(
    periodStartsOn.getUTCFullYear(),
    periodStartsOn.getUTCMonth(),
    periodStartsOn.getUTCDate(),
  );
  const pEnd = Date.UTC(
    periodEndsOn.getUTCFullYear(),
    periodEndsOn.getUTCMonth(),
    periodEndsOn.getUTCDate(),
  );
  const cStart = Date.UTC(
    contractStartsOn.getUTCFullYear(),
    contractStartsOn.getUTCMonth(),
    contractStartsOn.getUTCDate(),
  );
  // Hợp đồng dùng khoảng nửa mở [startsOn, endsOn): ngày ở cuối cùng là endsOn - 1 ngày
  const cEndInclusive =
    Date.UTC(
      contractEndsOn.getUTCFullYear(),
      contractEndsOn.getUTCMonth(),
      contractEndsOn.getUTCDate(),
    ) - DAY_MS;

  const totalPeriodDays = Math.max(1, Math.round((pEnd - pStart) / DAY_MS) + 1);
  const overlapStart = Math.max(pStart, cStart);
  const overlapEnd = Math.min(pEnd, cEndInclusive);
  if (overlapEnd < overlapStart) {
    return { activeDays: 0, totalPeriodDays, isProrated: true };
  }
  const activeDays = Math.min(
    totalPeriodDays,
    Math.max(0, Math.round((overlapEnd - overlapStart) / DAY_MS) + 1),
  );
  return {
    activeDays,
    totalPeriodDays,
    isProrated: activeDays < totalPeriodDays,
  };
}

export function calculateUtilityCharge(
  consumption: number,
  pricingMethod: 'fixed' | 'tiered',
  tiers: PricingTierInput[],
  proration?: { activeDays: number; totalPeriodDays: number },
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
          fromQuantity: 0,
          toQuantity: null,
          quantity: consumption,
          unitPriceVnd,
          amountVnd: totalVnd,
        },
      ],
    };
  }

  const prorationRatio =
    proration &&
    proration.activeDays > 0 &&
    proration.totalPeriodDays > 0 &&
    proration.activeDays < proration.totalPeriodDays
      ? proration.activeDays / proration.totalPeriodDays
      : 1;

  let remaining = consumption;
  let totalRaw = 0;
  const breakdown: TierBreakdownItem[] = [];

  for (let i = 0; i < sorted.length; i++) {
    if (remaining <= 0) break;
    const tier = sorted[i]!;
    const isLast = i === sorted.length - 1;
    const scaledFrom = Number((tier.fromQuantity * prorationRatio).toFixed(3));
    // H7: Bậc cuối luôn bao phủ toàn bộ phần sản lượng vượt ngưỡng (không bao giờ miễn phí phần dư)
    const scaledTo =
      isLast || tier.toQuantity === null
        ? null
        : Number((tier.toQuantity * prorationRatio).toFixed(3));
    const span = scaledTo === null ? remaining : Math.max(0, scaledTo - scaledFrom);
    const used = Number(Math.min(remaining, span).toFixed(3));
    if (used > 0) {
      const amountVnd = roundVnd(used * tier.unitPriceVnd);
      totalRaw += amountVnd;
      breakdown.push({
        position: tier.position,
        fromQuantity: scaledFrom,
        toQuantity: scaledTo,
        quantity: used,
        unitPriceVnd: tier.unitPriceVnd,
        amountVnd,
      });
      remaining = Number((remaining - used).toFixed(3));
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
