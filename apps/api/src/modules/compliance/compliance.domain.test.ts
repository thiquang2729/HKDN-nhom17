import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { maskNationalId, sealIdentity, unsealIdentity } from '../../portal/security.js';
import {
  buildComplianceSummary,
  evaluateResidentCompliance,
  sanitizeSpreadsheetText,
} from './compliance.domain.js';
import { upsertResidenceRegistrationSchema } from './compliance.schemas.js';
import { buildResidencyWorkbookBuffer } from './compliance.xlsx.js';

describe('compliance.domain & security', () => {
  it('roundtrips sealIdentity -> unsealIdentity and masks CCCD safely', () => {
    const secret = 's'.repeat(64);
    const sealed = sealIdentity('079203001234', secret);
    const unsealed = unsealIdentity(sealed.nationalIdEncrypted, secret);
    expect(unsealed).toBe('079203001234');
    expect(maskNationalId(unsealed)).toBe('••••••••1234');
  });

  it('flags resident staying >= 30 days without temporary residence as overdue_30d', () => {
    const res = evaluateResidentCompliance({
      hasActiveStay: true,
      startsOn: new Date('2026-10-01T00:00:00Z'),
      endsOn: new Date('2027-04-01T00:00:00Z'),
      status: 'unregistered',
      registrationType: 'temporary_residence',
      expiresOn: null,
      today: new Date('2026-11-15T00:00:00Z'),
    });
    expect(res.alertKind).toBe('overdue_30d');
    expect(res.needsAction).toBe(true);
    expect(res.daysSinceMoveIn).toBe(45);
  });

  it('flags newly moved-in unregistered resident as stay_notification_due', () => {
    const res = evaluateResidentCompliance({
      hasActiveStay: true,
      startsOn: new Date('2026-12-08T00:00:00Z'),
      endsOn: new Date('2027-06-08T00:00:00Z'),
      status: 'unregistered',
      registrationType: 'stay_notification',
      expiresOn: null,
      today: new Date('2026-12-10T00:00:00Z'),
    });
    expect(res.alertKind).toBe('stay_notification_due');
    expect(res.needsAction).toBe(true);
  });

  it('flags expiring temporary residence within 30 days and expired after expiry date', () => {
    const soon = evaluateResidentCompliance({
      hasActiveStay: true,
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2027-12-31T00:00:00Z'),
      status: 'registered',
      registrationType: 'temporary_residence',
      expiresOn: new Date('2026-12-25T00:00:00Z'),
      today: new Date('2026-12-10T00:00:00Z'),
    });
    expect(soon.alertKind).toBe('expiring_soon');
    expect(soon.daysUntilExpiry).toBe(15);

    const expired = evaluateResidentCompliance({
      hasActiveStay: true,
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2027-12-31T00:00:00Z'),
      status: 'registered',
      registrationType: 'temporary_residence',
      expiresOn: new Date('2026-12-01T00:00:00Z'),
      today: new Date('2026-12-10T00:00:00Z'),
    });
    expect(expired.alertKind).toBe('expired');
  });

  it('flags departed resident still marked registered as deregistration_needed', () => {
    const res = evaluateResidentCompliance({
      hasActiveStay: false,
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2026-11-30T00:00:00Z'),
      status: 'registered',
      registrationType: 'temporary_residence',
      expiresOn: new Date('2027-01-01T00:00:00Z'),
      today: new Date('2026-12-10T00:00:00Z'),
    });
    expect(res.alertKind).toBe('deregistration_needed');
    expect(res.needsAction).toBe(true);
  });

  it('enforces max 2-year temporary residence duration per Luật Cư trú 2020', () => {
    const invalid = upsertResidenceRegistrationSchema.safeParse({
      registrationType: 'temporary_residence',
      status: 'registered',
      registeredOn: '2026-01-01',
      expiresOn: '2028-01-02',
    });
    expect(invalid.success).toBe(false);

    const valid = upsertResidenceRegistrationSchema.safeParse({
      registrationType: 'temporary_residence',
      status: 'registered',
      registeredOn: '2026-01-01',
      expiresOn: '2028-01-01',
    });
    expect(valid.success).toBe(true);
  });

  it('sanitizes formula injection and builds valid XLSX preserving leading zero in CCCD', async () => {
    expect(sanitizeSpreadsheetText('=CMD()')).toBe("'=CMD()");
    expect(sanitizeSpreadsheetText('Nguyễn Văn A')).toBe('Nguyễn Văn A');

    const buf = await buildResidencyWorkbookBuffer({
      facilityName: 'Nhà trọ HKDN',
      facilityAddress: '123 Võ Văn Ngân, TP. Thủ Đức',
      templateVersion: 'asm_v1',
      exportedByName: 'Chủ trọ',
      exportedAt: new Date('2026-12-10T07:00:00Z'),
      filterSummary: 'Tất cả cư dân đang cư trú',
      rows: [
        {
          displayName: 'Nguyễn Văn An',
          nationalId: '001203004567',
          phone: '0901234567',
          email: 'an@example.com',
          roomCode: 'P101',
          floor: 1,
          startsOn: '2026-10-01',
          endsOn: '2027-10-01',
          registrationType: 'temporary_residence',
          status: 'registered',
          registeredOn: '2026-10-05',
          expiresOn: '2027-10-05',
          declarationCode: 'DVC-2026-01',
          policeAuthority: 'Công an Phường Linh Trung',
          reason: 'Thuê trọ',
          note: null,
        },
      ],
    });

    // Magic bytes for XLSX/ZIP: PK\x03\x04
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const sheet = wb.getWorksheet('Thong_bao_luu_tru_ASM');
    expect(sheet).toBeDefined();
    const cccdCell = sheet!.getRow(7).getCell(3);
    expect(cccdCell.value).toBe('001203004567');
    expect(cccdCell.numFmt).toBe('@');

    const summary = buildComplianceSummary([
      { hasActiveStay: true, status: 'registered', alertKind: 'ok', needsAction: false },
      {
        hasActiveStay: true,
        status: 'unregistered',
        alertKind: 'overdue_30d',
        needsAction: true,
      },
      {
        hasActiveStay: false,
        status: 'registered',
        alertKind: 'deregistration_needed',
        needsAction: true,
      },
    ]);
    expect(summary.totalActiveResidents).toBe(2);
    expect(summary.registeredCount).toBe(1);
    expect(summary.overdue30dCount).toBe(1);
    expect(summary.deregistrationNeededCount).toBe(1);
  });
});
