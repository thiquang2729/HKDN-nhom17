import { createHash } from 'node:crypto';

export type UtilityType = 'electricity' | 'water';
export type ReadingPurpose = 'period_close' | 'move_out';

export const UTILITY_UNITS: Record<UtilityType, string> = {
  electricity: 'kWh',
  water: 'm³',
};

export function roundMeterValue(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function computeConsumption(
  previousValue: number,
  currentValue: number,
): { ok: true; consumption: number } | { ok: false; message: string } {
  if (!Number.isFinite(previousValue) || !Number.isFinite(currentValue)) {
    return { ok: false, message: 'Chỉ số cũ và chỉ số mới phải là số hợp lệ.' };
  }
  if (previousValue < 0 || currentValue < 0) {
    return { ok: false, message: 'Chỉ số công tơ không được âm.' };
  }
  if (currentValue < previousValue) {
    return {
      ok: false,
      message: `Chỉ số mới (${currentValue}) không được nhỏ hơn chỉ số kỳ trước (${previousValue}).`,
    };
  }
  return {
    ok: true,
    consumption: roundMeterValue(currentValue - previousValue),
  };
}

export function validateReadingPurpose(
  purpose: ReadingPurpose,
  billingPeriodId?: string | null,
  contractId?: string | null,
): string | null {
  if (purpose === 'period_close') {
    if (!billingPeriodId) {
      return 'Chốt chỉ số định kỳ (period_close) bắt buộc chọn kỳ tính phí.';
    }
    if (contractId) {
      return 'Chốt chỉ số định kỳ không gắn trực tiếp contractId; hãy chọn mục đích move_out nếu là chốt trả phòng.';
    }
    return null;
  }

  if (!contractId) {
    return 'Chốt chỉ số trả phòng (move_out) bắt buộc gắn hợp đồng.';
  }
  if (billingPeriodId) {
    return 'Chốt chỉ số trả phòng (move_out) không dùng billingPeriodId.';
  }
  return null;
}

export interface PreviousReadingRef {
  id: string;
  roomId: string;
  utility: string;
  currentValue: number;
  readAt: Date;
}

export function validatePreviousReadingLink(params: {
  roomId: string;
  utility: UtilityType;
  previousValue?: number | undefined;
  readAt: Date;
  previousReading: PreviousReadingRef;
}): string | null {
  const { roomId, utility, previousValue, readAt, previousReading } = params;

  if (previousReading.roomId !== roomId) {
    return 'Chỉ số trước được liên kết không thuộc cùng phòng.';
  }
  if (previousReading.utility !== utility) {
    return 'Chỉ số trước được liên kết không cùng loại công tơ (điện/nước).';
  }
  if (
    previousValue !== undefined &&
    Math.abs(roundMeterValue(previousValue) - roundMeterValue(previousReading.currentValue)) > 0.0005
  ) {
    return `Chỉ số trước (${previousValue}) không khớp với chỉ số cuối kỳ liền trước (${previousReading.currentValue}).`;
  }
  if (readAt.getTime() < previousReading.readAt.getTime()) {
    return 'Thời điểm ghi chỉ số mới không được sớm hơn thời điểm của chỉ số liền trước.';
  }
  return null;
}

export function buildReadingEtag(reading: {
  id: string;
  currentValue: number | string | { toString(): string };
  previousValue: number | string | { toString(): string };
  lockedForBilling: boolean;
  readAt: Date;
  auditNote: string | null;
}): string {
  const fingerprint = [
    reading.id,
    String(reading.previousValue),
    String(reading.currentValue),
    reading.lockedForBilling ? '1' : '0',
    reading.readAt.toISOString(),
    reading.auditNote ?? '',
  ].join('|');
  const hash = createHash('sha256').update(fingerprint).digest('hex').slice(0, 16);
  return `W/"mr-${hash}"`;
}

export interface UtilitySeriesPoint {
  monthKey: string;
  monthLabel: string;
  electricityKwh: number;
  waterCubicMeters: number;
}

export function buildUtilityMonthlySeries(
  readings: ReadonlyArray<{
    utility: string;
    consumption: number;
    readAt: Date;
    billingPeriodStartsOn?: Date | null;
  }>,
  maxMonths = 12,
): UtilitySeriesPoint[] {
  const buckets = new Map<string, { electricityKwh: number; waterCubicMeters: number }>();

  for (const item of readings) {
    const refDate = item.billingPeriodStartsOn ?? item.readAt;
    const year = refDate.getUTCFullYear();
    const month = String(refDate.getUTCMonth() + 1).padStart(2, '0');
    const key = `${year}-${month}`;
    const current = buckets.get(key) ?? { electricityKwh: 0, waterCubicMeters: 0 };
    if (item.utility === 'electricity') {
      current.electricityKwh = roundMeterValue(current.electricityKwh + item.consumption);
    } else if (item.utility === 'water') {
      current.waterCubicMeters = roundMeterValue(current.waterCubicMeters + item.consumption);
    }
    buckets.set(key, current);
  }

  const sortedKeys = Array.from(buckets.keys()).sort().slice(-maxMonths);
  return sortedKeys.map((key) => {
    const [year, month] = key.split('-');
    const val = buckets.get(key)!;
    return {
      monthKey: key,
      monthLabel: `T${Number(month)}/${year}`,
      electricityKwh: val.electricityKwh,
      waterCubicMeters: val.waterCubicMeters,
    };
  });
}
