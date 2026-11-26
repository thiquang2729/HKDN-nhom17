import { describe, expect, it } from 'vitest';
import {
  buildReadingEtag,
  buildUtilityMonthlySeries,
  computeConsumption,
  validatePreviousReadingLink,
  validateReadingPurpose,
} from './utilities.domain.js';
import {
  createBillingPeriodSchema,
  createMeterReadingSchema,
  updateMeterReadingSchema,
} from './utilities.schemas.js';

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const ROOM_ID = '11111111-1111-4111-8111-111111111111';
const PERIOD_ID = '22222222-2222-4222-8222-222222222222';
const CONTRACT_ID = '33333333-3333-4333-8333-333333333333';

describe('utilities.domain', () => {
  it('computes non-negative consumption with 3-decimal rounding', () => {
    const ok = computeConsumption(100.125, 145.628);
    expect(ok).toEqual({ ok: true, consumption: 45.503 });

    const zero = computeConsumption(250, 250);
    expect(zero).toEqual({ ok: true, consumption: 0 });
  });

  it('rejects negative consumption', () => {
    const res = computeConsumption(500, 499.5);
    expect(res.ok).toBe(false);
  });

  it('enforces purpose/period/contract cross-layer rules', () => {
    expect(validateReadingPurpose('period_close', PERIOD_ID, null)).toBeNull();
    expect(validateReadingPurpose('period_close', null, null)).not.toBeNull();
    expect(validateReadingPurpose('period_close', PERIOD_ID, CONTRACT_ID)).not.toBeNull();

    expect(validateReadingPurpose('move_out', null, CONTRACT_ID)).toBeNull();
    expect(validateReadingPurpose('move_out', null, null)).not.toBeNull();
    expect(validateReadingPurpose('move_out', PERIOD_ID, CONTRACT_ID)).not.toBeNull();
  });

  it('validates previousReading link (room, utility, value, chronological order)', () => {
    const prev = {
      id: 'prev-1',
      roomId: ROOM_ID,
      utility: 'electricity',
      currentValue: 1200,
      readAt: new Date('2026-10-31T10:00:00.000Z'),
    };

    expect(
      validatePreviousReadingLink({
        roomId: ROOM_ID,
        utility: 'electricity',
        previousValue: 1200,
        readAt: new Date('2026-11-30T10:00:00.000Z'),
        previousReading: prev,
      }),
    ).toBeNull();

    // Wrong room
    expect(
      validatePreviousReadingLink({
        roomId: 'other-room',
        utility: 'electricity',
        previousValue: 1200,
        readAt: new Date('2026-11-30T10:00:00.000Z'),
        previousReading: prev,
      }),
    ).not.toBeNull();

    // Wrong utility
    expect(
      validatePreviousReadingLink({
        roomId: ROOM_ID,
        utility: 'water',
        previousValue: 1200,
        readAt: new Date('2026-11-30T10:00:00.000Z'),
        previousReading: prev,
      }),
    ).not.toBeNull();

    // Value mismatch
    expect(
      validatePreviousReadingLink({
        roomId: ROOM_ID,
        utility: 'electricity',
        previousValue: 1190,
        readAt: new Date('2026-11-30T10:00:00.000Z'),
        previousReading: prev,
      }),
    ).not.toBeNull();

    // Earlier timestamp
    expect(
      validatePreviousReadingLink({
        roomId: ROOM_ID,
        utility: 'electricity',
        previousValue: 1200,
        readAt: new Date('2026-10-30T10:00:00.000Z'),
        previousReading: prev,
      }),
    ).not.toBeNull();
  });

  it('aggregates monthly utility consumption series chronologically', () => {
    const series = buildUtilityMonthlySeries([
      {
        utility: 'electricity',
        consumption: 120,
        readAt: new Date('2026-10-31T10:00:00.000Z'),
        billingPeriodStartsOn: new Date('2026-10-01T00:00:00.000Z'),
      },
      {
        utility: 'electricity',
        consumption: 80.5,
        readAt: new Date('2026-10-31T11:00:00.000Z'),
        billingPeriodStartsOn: new Date('2026-10-01T00:00:00.000Z'),
      },
      {
        utility: 'water',
        consumption: 12,
        readAt: new Date('2026-10-31T11:00:00.000Z'),
        billingPeriodStartsOn: new Date('2026-10-01T00:00:00.000Z'),
      },
      {
        utility: 'electricity',
        consumption: 150,
        readAt: new Date('2026-09-30T10:00:00.000Z'),
        billingPeriodStartsOn: new Date('2026-09-01T00:00:00.000Z'),
      },
    ]);

    expect(series).toEqual([
      { monthKey: '2026-09', monthLabel: 'T9/2026', electricityKwh: 150, waterCubicMeters: 0 },
      { monthKey: '2026-10', monthLabel: 'T10/2026', electricityKwh: 200.5, waterCubicMeters: 12 },
    ]);
  });

  it('changes ETag when reading values or lock state change', () => {
    const base = {
      id: 'r-1',
      previousValue: 100,
      currentValue: 200,
      lockedForBilling: false,
      readAt: new Date('2026-10-31T10:00:00.000Z'),
      auditNote: null,
    };
    const tag1 = buildReadingEtag(base);
    const tag2 = buildReadingEtag({ ...base, currentValue: 205 });
    const tag3 = buildReadingEtag({ ...base, lockedForBilling: true });
    expect(tag1).not.toBe(tag2);
    expect(tag1).not.toBe(tag3);
  });
});

describe('utilities.schemas', () => {
  it('requires evidenceFileId and valid purpose fields when creating meter reading', () => {
    const FILE_ID = '99999999-9999-4999-8999-999999999901';
    const valid = createMeterReadingSchema.safeParse({
      roomId: ROOM_ID,
      billingPeriodId: PERIOD_ID,
      utility: 'electricity',
      purpose: 'period_close',
      previousValue: 100,
      currentValue: 150,
      evidenceCode: 'IMG_P101_E10',
      evidenceFileId: FILE_ID,
    });
    expect(valid.success).toBe(true);

    // Missing file reference
    const missingPhoto = createMeterReadingSchema.safeParse({
      roomId: ROOM_ID,
      billingPeriodId: PERIOD_ID,
      utility: 'electricity',
      purpose: 'period_close',
      currentValue: 150,
      evidenceCode: 'IMG_P101_E10',
    });
    expect(missingPhoto.success).toBe(false);

    // Legacy base64 dataUrl rejected by strict schema
    const legacyBase64 = createMeterReadingSchema.safeParse({
      roomId: ROOM_ID,
      billingPeriodId: PERIOD_ID,
      utility: 'electricity',
      purpose: 'period_close',
      currentValue: 150,
      evidenceCode: 'IMG_P101_E10',
      evidenceDataUrl: VALID_PNG_DATA_URL,
    });
    expect(legacyBase64.success).toBe(false);

    // move_out requires contractId
    const moveOutMissingContract = createMeterReadingSchema.safeParse({
      roomId: ROOM_ID,
      utility: 'water',
      purpose: 'move_out',
      currentValue: 20,
      evidenceCode: 'IMG_P101_W10',
      evidenceFileId: FILE_ID,
    });
    expect(moveOutMissingContract.success).toBe(false);
  });

  it('requires auditNote when updating meter reading', () => {
    expect(
      updateMeterReadingSchema.safeParse({
        currentValue: 160,
        auditNote: 'Đọc lại rõ số trên ảnh đồng hồ',
      }).success,
    ).toBe(true);

    expect(
      updateMeterReadingSchema.safeParse({
        currentValue: 160,
        auditNote: 'ab',
      }).success,
    ).toBe(false);
  });

  it('validates billing period date order', () => {
    expect(
      createBillingPeriodSchema.safeParse({
        code: '2026-11',
        label: 'Tháng 11/2026',
        startsOn: '2026-11-01',
        endsOn: '2026-11-30',
        dueOn: '2026-12-05',
      }).success,
    ).toBe(true);

    expect(
      createBillingPeriodSchema.safeParse({
        code: '2026-11',
        label: 'Tháng 11/2026',
        startsOn: '2026-11-30',
        endsOn: '2026-11-01',
        dueOn: '2026-12-05',
      }).success,
    ).toBe(false);
  });
});
