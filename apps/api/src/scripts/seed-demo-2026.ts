import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Prisma, PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';

const __scriptDir = path.dirname(fileURLToPath(import.meta.url));
for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__scriptDir, '../../../../.env'),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}
import {
  CloudflareR2StorageAdapter,
  LocalObjectStorageAdapter,
  resolveR2Config,
  type ObjectStorageAdapter,
} from '../infrastructure/storage/r2-storage.js';
import {
  buildActiveInvoiceSlotKey,
  buildInvoiceNumber,
} from '../modules/billing/billing.domain.js';
import { validateAndPrepareUpload } from '../modules/files/files.domain.js';
import {
  calculateProratedAmount,
  calculateUtilityCharge,
  computePeriodProration,
  roundVnd,
  type PricingTierInput,
} from '../modules/pricing/pricing.domain.js';
import { hashPassword, sealIdentity } from '../portal/security.js';
import {
  DEMO_EVIDENCE_SPECS,
  renderEvidenceCardPng,
  type DemoEvidenceSpec,
} from './png-evidence.js';

/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng dựng sẵn Unicode NFC để đảm bảo 100% không lỗi dấu
 * hoặc ký tự lạ khi lưu xuống MySQL utf8mb4 và hiển thị trên trình duyệt / PDF / Excel.
 */
function vn(text: string): string {
  return text.normalize('NFC');
}

function deterministicUuid(seedKey: string): string {
  const hex = createHash('sha256').update(`hkdn-demo-2026:${seedKey}`).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

function utcDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function vnDateTime(isoDate: string, hhmm = '09:30:00'): Date {
  return new Date(`${isoDate}T${hhmm}+07:00`);
}

interface ResidentBlueprint {
  index: number; // 1..50
  fullName: string;
  email: string;
  phone: string;
  nationalId: string;
  hometownReason: string;
}

const RESIDENT_NAMES: readonly string[] = [
  'Nguyễn Minh Tuấn',
  'Trần Ngọc Ánh',
  'Lê Hoàng Nam',
  'Phạm Thị Hương Giang',
  'Hoàng Đức Trọng',
  'Huỳnh Thanh Trúc',
  'Phan Quốc Khánh',
  'Vũ Thị Phương Thảo',
  'Đặng Gia Huy',
  'Bùi Thị Bích Ngọc',
  'Đỗ Quang Vinh',
  'Hồ Thị Kim Ngân',
  'Ngô Tuấn Kiệt',
  'Dương Thùy Linh',
  'Lý Minh Khôi',
  'Đinh Thị Tuyết Mai',
  'Trương Quốc Đạt',
  'Đoàn Ngọc Diệp',
  'Võ Hoàng Phúc',
  'Mai Thị Thanh Tâm',
  'Nguyễn Trọng Nghĩa',
  'Trần Thị Bảo Châu',
  'Lê Quang Hải',
  'Phạm Nhật Minh',
  'Hoàng Thị Lan Anh',
  'Huỳnh Hữu Phước',
  'Phan Thị Mỹ Duyên',
  'Vũ Đình Khang',
  'Đặng Thị Thu Thủy',
  'Bùi Anh Dũng',
  'Đỗ Thị Khánh Huyền',
  'Hồ Minh Triết',
  'Ngô Thị Yến Nhi',
  'Dương Quốc Việt',
  'Lý Thị Hồng Nhung',
  'Đinh Hoàng Long',
  'Trương Thị Quỳnh Như',
  'Đoàn Minh Quân',
  'Võ Thị Thảo Vy',
  'Mai Xuân Trường',
  'Nguyễn Thị Thanh Hà',
  'Trần Đăng Khoa',
  'Lê Thị Cẩm Tú',
  'Phạm Quốc Cường',
  'Hoàng Minh Châu',
  'Huỳnh Quốc Thắng',
  'Phan Thanh Tùng',
  'Vũ Thị Ngọc Bích',
  'Đặng Minh Nhật',
  'Bùi Thị Kim Oanh',
];

const RESIDENCE_REASONS: readonly string[] = [
  'Làm việc tại doanh nghiệp trên địa bàn TP.HCM',
  'Học tập đại học tại quận Bình Thạnh, TP.HCM',
  'Kỹ sư công nghệ thông tin làm việc dài hạn',
  'Nhân viên văn phòng làm việc tại Quận 1',
  'Chuyên viên tài chính – ngân hàng làm việc tại TP.HCM',
  'Sinh viên năm cuối thực tập và làm việc tại TP.HCM',
];

function buildResidents50(): ResidentBlueprint[] {
  return RESIDENT_NAMES.map((rawName, idx) => {
    const num = idx + 1;
    const padded = String(num).padStart(2, '0');
    const provincePrefix = ['079', '075', '048', '001', '083', '092'][idx % 6]!;
    const genderCentury = idx % 2 === 0 ? '2' : '3';
    const birthYear = String(96 + (idx % 9)).slice(-2).padStart(2, '0');
    const serial = String(184200 + num * 37).slice(0, 6);
    const nationalId = `${provincePrefix}${genderCentury}${birthYear}${serial}`;
    const phonePrefix = ['090', '091', '093', '097', '098', '038'][idx % 6]!;
    const phone = `${phonePrefix}${String(2468100 + num * 137).slice(0, 7)}`;

    return {
      index: num,
      fullName: vn(rawName),
      email: `cudan${padded}@hkdn.vn`,
      phone,
      nationalId,
      hometownReason: vn(RESIDENCE_REASONS[idx % RESIDENCE_REASONS.length]!),
    };
  });
}

interface RoomBlueprint {
  code: string;
  floor: number;
  slotOnFloor: number; // 1..8
  roomType: string;
  areaSqm: number;
  capacity: number;
  rentAmountVnd: number;
  requiredDepositVnd: number;
  operationalStatus: 'available' | 'reserved' | 'maintenance';
}

function buildRooms40(): RoomBlueprint[] {
  const reservedCodes = new Set(['P.207', 'P.407']);
  const maintenanceCodes = new Set(['P.208', 'P.508']);
  const rooms: RoomBlueprint[] = [];

  for (let floor = 1; floor <= 5; floor++) {
    for (let slot = 1; slot <= 8; slot++) {
      const code = `P.${floor}0${slot}`;
      let roomType = 'Studio tiêu chuẩn';
      let areaSqm = 24;
      let capacity = 2;
      let rentAmountVnd = 4_500_000 + (floor - 1) * 150_000;

      if (slot === 3 || slot === 4 || slot === 5) {
        roomType = 'Căn hộ 1PN ban công';
        areaSqm = 32;
        capacity = 2;
        rentAmountVnd = 5_600_000 + (floor - 1) * 200_000;
      } else if (slot === 6) {
        roomType = 'Duplex gác lửng';
        areaSqm = 38;
        capacity = 3;
        rentAmountVnd = 6_600_000 + (floor - 1) * 200_000;
      } else if (slot >= 7) {
        roomType = floor >= 4 ? 'Căn hộ 2PN góc' : 'Studio cửa sổ thoáng';
        areaSqm = floor >= 4 ? 44 : 26;
        capacity = floor >= 4 ? 3 : 2;
        rentAmountVnd = floor >= 4 ? 7_500_000 : 4_800_000;
      }

      const operationalStatus: RoomBlueprint['operationalStatus'] = reservedCodes.has(code)
        ? 'reserved'
        : maintenanceCodes.has(code)
          ? 'maintenance'
          : 'available';

      rooms.push({
        code,
        floor,
        slotOnFloor: slot,
        roomType: vn(roomType),
        areaSqm,
        capacity,
        rentAmountVnd,
        requiredDepositVnd: rentAmountVnd,
        operationalStatus,
      });
    }
  }
  return rooms;
}

interface PeriodSpec {
  monthIndex: number; // 1..12
  code: string;
  label: string;
  startsOn: string;
  endsOn: string;
  dueOn: string;
  issuedOn: string;
  status: 'open' | 'closed';
}

const PERIOD_SPECS_2026: readonly PeriodSpec[] = [
  {
    monthIndex: 1,
    code: '2026-01',
    label: 'Kỳ hóa đơn Tháng 01/2026',
    startsOn: '2026-01-01',
    endsOn: '2026-01-25',
    dueOn: '2026-01-30',
    issuedOn: '2026-01-26',
    status: 'closed',
  },
  {
    monthIndex: 2,
    code: '2026-02',
    label: 'Kỳ hóa đơn Tháng 02/2026',
    startsOn: '2026-01-26',
    endsOn: '2026-02-25',
    dueOn: '2026-03-02',
    issuedOn: '2026-02-26',
    status: 'closed',
  },
  {
    monthIndex: 3,
    code: '2026-03',
    label: 'Kỳ hóa đơn Tháng 03/2026',
    startsOn: '2026-02-26',
    endsOn: '2026-03-25',
    dueOn: '2026-03-30',
    issuedOn: '2026-03-26',
    status: 'closed',
  },
  {
    monthIndex: 4,
    code: '2026-04',
    label: 'Kỳ hóa đơn Tháng 04/2026',
    startsOn: '2026-03-26',
    endsOn: '2026-04-25',
    dueOn: '2026-04-30',
    issuedOn: '2026-04-26',
    status: 'closed',
  },
  {
    monthIndex: 5,
    code: '2026-05',
    label: 'Kỳ hóa đơn Tháng 05/2026',
    startsOn: '2026-04-26',
    endsOn: '2026-05-25',
    dueOn: '2026-05-30',
    issuedOn: '2026-05-26',
    status: 'closed',
  },
  {
    monthIndex: 6,
    code: '2026-06',
    label: 'Kỳ hóa đơn Tháng 06/2026',
    startsOn: '2026-05-26',
    endsOn: '2026-06-25',
    dueOn: '2026-06-30',
    issuedOn: '2026-06-26',
    status: 'closed',
  },
  {
    monthIndex: 7,
    code: '2026-07',
    label: 'Kỳ hóa đơn Tháng 07/2026',
    startsOn: '2026-06-26',
    endsOn: '2026-07-25',
    dueOn: '2026-07-30',
    issuedOn: '2026-07-26',
    status: 'closed',
  },
  {
    monthIndex: 8,
    code: '2026-08',
    label: 'Kỳ hóa đơn Tháng 08/2026',
    startsOn: '2026-07-26',
    endsOn: '2026-08-25',
    dueOn: '2026-08-30',
    issuedOn: '2026-08-26',
    status: 'closed',
  },
  {
    monthIndex: 9,
    code: '2026-09',
    label: 'Kỳ hóa đơn Tháng 09/2026',
    startsOn: '2026-08-26',
    endsOn: '2026-09-25',
    dueOn: '2026-09-30',
    issuedOn: '2026-09-26',
    status: 'closed',
  },
  {
    monthIndex: 10,
    code: '2026-10',
    label: 'Kỳ hóa đơn Tháng 10/2026',
    startsOn: '2026-09-26',
    endsOn: '2026-10-25',
    dueOn: '2026-10-30',
    issuedOn: '2026-10-26',
    status: 'closed',
  },
  {
    monthIndex: 11,
    code: '2026-11',
    label: 'Kỳ hóa đơn Tháng 11/2026',
    startsOn: '2026-10-26',
    endsOn: '2026-11-25',
    dueOn: '2026-11-30',
    issuedOn: '2026-11-26',
    status: 'closed',
  },
  {
    monthIndex: 12,
    code: '2026-12',
    label: 'Kỳ hóa đơn Tháng 12/2026',
    startsOn: '2026-11-26',
    endsOn: '2026-12-25',
    dueOn: '2026-12-30',
    issuedOn: '2026-12-08',
    status: 'open',
  },
];

const ELECTRICITY_TIERS: PricingTierInput[] = [
  { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 3_200 },
  { position: 2, fromQuantity: 50, toQuantity: 100, unitPriceVnd: 3_500 },
  { position: 3, fromQuantity: 100, toQuantity: 200, unitPriceVnd: 3_800 },
  { position: 4, fromQuantity: 200, toQuantity: null, unitPriceVnd: 4_200 },
];

const WATER_TIERS: PricingTierInput[] = [
  { position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 18_000 },
];

async function ensureUtf8mb4Database(db: PrismaClient): Promise<void> {
  await db.$executeRawUnsafe('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci');

  const schemaRows = await db.$queryRawUnsafe<
    Array<{ SCHEMA_NAME: string; DEFAULT_CHARACTER_SET_NAME: string; DEFAULT_COLLATION_NAME: string }>
  >(
    'SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = DATABASE()',
  );

  const schemaInfo = schemaRows[0];
  if (schemaInfo && schemaInfo.DEFAULT_CHARACTER_SET_NAME !== 'utf8mb4') {
    const safeDbName = schemaInfo.SCHEMA_NAME.replace(/`/g, '');
    await db.$executeRawUnsafe(
      `ALTER DATABASE \`${safeDbName}\` CHARACTER SET = utf8mb4 COLLATE = utf8mb4_unicode_ci`,
    );
  }

  const nonUtf8Tables = await db.$queryRawUnsafe<
    Array<{ TABLE_NAME: string; TABLE_COLLATION: string | null }>
  >(
    "SELECT TABLE_NAME, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' AND (TABLE_COLLATION IS NULL OR TABLE_COLLATION NOT LIKE 'utf8mb4%')",
  );

  for (const tbl of nonUtf8Tables) {
    const safeTable = tbl.TABLE_NAME.replace(/`/g, '');
    await db.$executeRawUnsafe(
      `ALTER TABLE \`${safeTable}\` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  }
}

async function wipeAllExistingData(db: PrismaClient): Promise<void> {
  await db.noticeRead.deleteMany();
  await db.noticeRevision.deleteMany();
  await db.noticeAttachment.deleteMany();
  await db.noticeRecipient.deleteMany();
  await db.notice.deleteMany();

  await db.ticketWorkLog.deleteMany();
  await db.ticketAttachment.deleteMany();

  await db.bankWebhookEvent.deleteMany();
  await db.paymentRequest.deleteMany();
  await db.debtReminder.deleteMany();
  await db.cashLedgerEntry.deleteMany();
  await db.payment.deleteMany();

  await db.invoiceLine.deleteMany();
  await db.ticket.updateMany({ data: { surchargeInvoiceId: null } });
  await db.invoice.deleteMany();
  await db.ticket.deleteMany();

  await db.meterReading.deleteMany();
  await db.billingPeriod.deleteMany();

  await db.contractService.deleteMany();
  await db.contractSettlement.deleteMany();
  await db.contractParticipant.deleteMany();
  await db.roomReservation.deleteMany();
  await db.contract.deleteMany();

  await db.serviceRate.deleteMany();
  await db.serviceItem.deleteMany();
  await db.tariffTier.deleteMany();
  await db.tariffPlan.deleteMany();

  await db.residenceExportJob.deleteMany();
  await db.residenceRegistration.deleteMany();
  await db.roomChatMessage.deleteMany();
  await db.outboxJob.deleteMany();
  await db.auditEvent.deleteMany();

  await db.resident.deleteMany();
  await db.room.deleteMany();
  await db.floor.deleteMany();

  await db.membership.deleteMany();
  await db.session.deleteMany();
  await db.registration.deleteMany();

  await db.user.updateMany({ data: { avatarFileId: null } });
  await db.fileObject.deleteMany();
  await db.user.deleteMany();
  await db.organization.deleteMany();
}

interface UploadedDemoFile {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  storageProvider: string;
}

async function uploadDemoEvidencePool(
  db: PrismaClient,
  tenantId: string,
  uploadedById: string,
): Promise<Map<string, UploadedDemoFile>> {
  const forceLocal = process.argv.includes('--local-files');
  const r2Config = forceLocal ? null : resolveR2Config(process.env);
  let primaryAdapter: ObjectStorageAdapter = r2Config
    ? new CloudflareR2StorageAdapter(r2Config)
    : new LocalObjectStorageAdapter();

  const localFallback = new LocalObjectStorageAdapter();
  const result = new Map<string, UploadedDemoFile>();

  for (const spec of DEMO_EVIDENCE_SPECS) {
    const buffer = renderEvidenceCardPng(spec);
    const prepared = validateAndPrepareUpload({
      purpose: spec.purpose,
      buffer,
      originalName: spec.fileName,
      tenantId,
      now: vnDateTime('2026-01-15', '08:00:00'),
    });

    let activeAdapter = primaryAdapter;
    let objectKey =
      activeAdapter.provider === 'local' ? `local/${prepared.objectKey}` : prepared.objectKey;

    try {
      await activeAdapter.putObject({
        key: objectKey,
        body: buffer,
        contentType: prepared.mimeType,
        metadata: {
          purpose: spec.purpose,
          sha256: prepared.checksumSha256,
        },
      });
    } catch (err) {
      if (activeAdapter.provider === 'r2') {
        console.warn(
          `[seed] Không thể tải "${spec.fileName}" lên Cloudflare R2 (${err instanceof Error ? err.message : 'network'}), tự động chuyển sang lưu cục bộ (.local/uploads).`,
        );
        primaryAdapter = localFallback;
        activeAdapter = localFallback;
        objectKey = `local/${prepared.objectKey}`;
        await activeAdapter.putObject({
          key: objectKey,
          body: buffer,
          contentType: prepared.mimeType,
          metadata: {
            purpose: spec.purpose,
            sha256: prepared.checksumSha256,
          },
        });
      } else {
        throw err;
      }
    }

    const fileRecord = await db.fileObject.create({
      data: {
        id: deterministicUuid(`file:${spec.key}`),
        tenantId,
        uploadedById,
        purpose: spec.purpose,
        storageProvider: activeAdapter.provider,
        bucket: activeAdapter.bucket,
        objectKey,
        fileName: prepared.fileName,
        mimeType: prepared.mimeType,
        mediaKind: prepared.mediaKind,
        byteSize: prepared.byteSize,
        checksumSha256: prepared.checksumSha256,
        status: 'available',
        createdAt: vnDateTime('2026-01-05', '09:00:00'),
      },
    });

    result.set(spec.key, {
      id: fileRecord.id,
      fileName: fileRecord.fileName,
      mimeType: fileRecord.mimeType,
      byteSize: fileRecord.byteSize,
      storageProvider: fileRecord.storageProvider,
    });
  }

  return result;
}

export async function runSeedDemo2026(): Promise<void> {
  const appSecret = process.env.APP_SECRET?.trim();
  if (!appSecret || appSecret.length < 16) {
    throw new Error(
      'Thiếu APP_SECRET hợp lệ trong .env (cần tối thiểu 16 ký tự; chạy npm run setup:local nếu chưa tạo).',
    );
  }

  const demoPassword = process.env.DEMO_PASSWORD?.trim() || 'HkdnDemo@2026';
  if (demoPassword.length < 12) {
    throw new Error('DEMO_PASSWORD phải có ít nhất 12 ký tự để khớp quy tắc xác thực của ứng dụng.');
  }

  const db = new PrismaClient();

  try {
    console.log('1/9 Kiểm tra bảng mã UTF-8 (utf8mb4_unicode_ci) trên MySQL...');
    await ensureUtf8mb4Database(db);

    console.log('2/9 Dọn sạch dữ liệu cũ để khởi tạo bộ dữ liệu demo 2026 mới 100%...');
    await wipeAllExistingData(db);

    console.log('3/9 Tạo Cơ sở, 5 Tầng, tài khoản Chủ nhà (Admin), 2 Quản lý (Manager) và 50 Cư dân...');
    const sharedPasswordHash = await hashPassword(demoPassword);

    const tenantId = deterministicUuid('org:binh-thanh-residence');
    const org = await db.organization.create({
      data: {
        id: tenantId,
        name: vn('Căn hộ dịch vụ Bình Thạnh Residence'),
        address: vn('186 Nguyễn Gia Trí, Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh'),
        timezone: 'Asia/Ho_Chi_Minh',
        paymentBankName: vn('Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)'),
        paymentAccountNumber: '1029384756',
        paymentAccountName: vn('NGUYEN MINH HOANG - BINH THANH RESIDENCE'),
        billingCloseDay: 25,
        dueDays: 5,
      },
    });

    for (let floorNum = 1; floorNum <= 5; floorNum++) {
      await db.floor.create({
        data: {
          id: deterministicUuid(`floor:${floorNum}`),
          tenantId,
          name: vn(`Tầng ${floorNum}`),
          sortOrder: floorNum,
          createdAt: vnDateTime('2026-01-01', '08:00:00'),
        },
      });
    }

    const adminUser = await db.user.create({
      data: {
        id: deterministicUuid('user:admin'),
        email: 'admin@hkdn.vn',
        displayName: vn('Nguyễn Minh Hoàng'),
        phone: '0901234567',
        passwordHash: sharedPasswordHash,
        status: 'active',
        emailVerifiedAt: vnDateTime('2026-01-01', '08:00:00'),
        createdAt: vnDateTime('2026-01-01', '08:00:00'),
        memberships: {
          create: {
            id: deterministicUuid('member:admin'),
            tenantId,
            role: 'landlord',
            status: 'active',
          },
        },
      },
    });

    const manager1User = await db.user.create({
      data: {
        id: deterministicUuid('user:manager1'),
        email: 'manager1@hkdn.vn',
        displayName: vn('Trần Thu Hà'),
        phone: '0901234568',
        passwordHash: sharedPasswordHash,
        status: 'active',
        emailVerifiedAt: vnDateTime('2026-01-01', '08:15:00'),
        createdAt: vnDateTime('2026-01-01', '08:15:00'),
        memberships: {
          create: {
            id: deterministicUuid('member:manager1'),
            tenantId,
            role: 'manager',
            status: 'active',
          },
        },
      },
    });

    const manager2User = await db.user.create({
      data: {
        id: deterministicUuid('user:manager2'),
        email: 'manager2@hkdn.vn',
        displayName: vn('Lê Quốc Bảo'),
        phone: '0901234569',
        passwordHash: sharedPasswordHash,
        status: 'active',
        emailVerifiedAt: vnDateTime('2026-01-02', '08:30:00'),
        createdAt: vnDateTime('2026-01-02', '08:30:00'),
        memberships: {
          create: {
            id: deterministicUuid('member:manager2'),
            tenantId,
            role: 'manager',
            status: 'active',
          },
        },
      },
    });

    const residentBlueprints = buildResidents50();
    const createdResidents: Array<{
      blueprint: ResidentBlueprint;
      userId: string;
      residentId: string;
    }> = [];

    for (const rb of residentBlueprints) {
      const userId = deterministicUuid(`user:resident:${rb.index}`);
      const residentId = deterministicUuid(`resident:${rb.index}`);
      const sealed = sealIdentity(rb.nationalId, appSecret);

      await db.user.create({
        data: {
          id: userId,
          email: rb.email,
          displayName: rb.fullName,
          phone: rb.phone,
          passwordHash: sharedPasswordHash,
          status: 'active',
          emailVerifiedAt: vnDateTime('2026-01-02', '09:00:00'),
          createdAt: vnDateTime('2026-01-02', '09:00:00'),
          memberships: {
            create: {
              id: deterministicUuid(`member:resident:${rb.index}`),
              tenantId,
              role: 'resident',
              status: 'active',
            },
          },
        },
      });

      await db.resident.create({
        data: {
          id: residentId,
          tenantId,
          userId,
          nationalIdEncrypted: sealed.nationalIdEncrypted,
          nationalIdHash: sealed.nationalIdHash,
          status: 'active',
        },
      });

      createdResidents.push({ blueprint: rb, userId, residentId });
    }

    console.log('4/9 Sinh và tải lên bộ 11 ảnh PNG chứng từ mẫu sắc nét...');
    const filesMap = await uploadDemoEvidencePool(db, tenantId, adminUser.id);
    const getFile = (key: DemoEvidenceSpec['key']): UploadedDemoFile => {
      const found = filesMap.get(key);
      if (!found) throw new Error(`Missing demo file ${key}`);
      return found;
    };

    console.log('5/9 Tạo 40 Phòng, Biểu giá Điện/Nước và 4 Dịch vụ tòa nhà...');
    const roomBlueprints = buildRooms40();
    const roomsByCode = new Map<
      string,
      { id: string; blueprint: RoomBlueprint }
    >();

    for (const r of roomBlueprints) {
      const roomId = deterministicUuid(`room:${r.code}`);
      await db.room.create({
        data: {
          id: roomId,
          tenantId,
          code: r.code,
          floor: r.floor,
          roomType: r.roomType,
          areaSqm: new Prisma.Decimal(r.areaSqm),
          capacity: r.capacity,
          rentAmountVnd: new Prisma.Decimal(r.rentAmountVnd),
          requiredDepositVnd: new Prisma.Decimal(r.requiredDepositVnd),
          operationalStatus: r.operationalStatus,
          createdAt: vnDateTime('2026-01-01', '08:30:00'),
        },
      });
      roomsByCode.set(r.code, { id: roomId, blueprint: r });
    }

    await db.tariffPlan.create({
      data: {
        id: deterministicUuid('tariff:electricity:2026'),
        tenantId,
        utility: 'electricity',
        name: vn('Biểu giá điện sinh hoạt bậc thang 2026'),
        pricingMethod: 'tiered',
        validFrom: utcDate('2026-01-01'),
        validTo: null,
        version: 1,
        usedOnIssuedInvoice: true,
        tiers: {
          create: ELECTRICITY_TIERS.map((t) => ({
            id: deterministicUuid(`tariff:electricity:tier:${t.position}`),
            position: t.position,
            fromQuantity: new Prisma.Decimal(t.fromQuantity),
            toQuantity: t.toQuantity === null ? null : new Prisma.Decimal(t.toQuantity),
            unitPriceVnd: new Prisma.Decimal(t.unitPriceVnd),
          })),
        },
      },
    });

    await db.tariffPlan.create({
      data: {
        id: deterministicUuid('tariff:water:2026'),
        tenantId,
        utility: 'water',
        name: vn('Đơn giá nước sạch sinh hoạt 2026'),
        pricingMethod: 'fixed',
        validFrom: utcDate('2026-01-01'),
        validTo: null,
        version: 1,
        usedOnIssuedInvoice: true,
        tiers: {
          create: WATER_TIERS.map((t) => ({
            id: deterministicUuid(`tariff:water:tier:${t.position}`),
            position: t.position,
            fromQuantity: new Prisma.Decimal(t.fromQuantity),
            toQuantity: null,
            unitPriceVnd: new Prisma.Decimal(t.unitPriceVnd),
          })),
        },
      },
    });

    const serviceSpecs = [
      {
        code: 'WIFI',
        name: 'Internet cáp quang tốc độ cao',
        billingBasis: 'per_room',
        amountVnd: 150_000,
      },
      {
        code: 'VE_SINH',
        name: 'Thu gom rác & vệ sinh hành lang',
        billingBasis: 'per_room',
        amountVnd: 50_000,
      },
      {
        code: 'GUI_XE_MAY',
        name: 'Giữ xe máy tầng hầm (thẻ từ)',
        billingBasis: 'per_vehicle',
        amountVnd: 120_000,
      },
      {
        code: 'GIAT_SAY',
        name: 'Khu giặt sấy chung tự phục vụ',
        billingBasis: 'per_resident',
        amountVnd: 80_000,
      },
    ] as const;

    const servicesMap = new Map<
      string,
      { id: string; code: string; name: string; billingBasis: string; amountVnd: number }
    >();

    for (const svc of serviceSpecs) {
      const svcId = deterministicUuid(`service:${svc.code}`);
      await db.serviceItem.create({
        data: {
          id: svcId,
          tenantId,
          code: svc.code,
          name: vn(svc.name),
          billingBasis: svc.billingBasis,
          active: true,
          version: 1,
          rates: {
            create: {
              id: deterministicUuid(`service-rate:${svc.code}:2026`),
              validFrom: utcDate('2026-01-01'),
              validTo: null,
              amountVnd: new Prisma.Decimal(svc.amountVnd),
              version: 1,
              usedOnIssuedInvoice: true,
            },
          },
        },
      });
      servicesMap.set(svc.code, {
        id: svcId,
        code: svc.code,
        name: vn(svc.name),
        billingBasis: svc.billingBasis,
        amountVnd: svc.amountVnd,
      });
    }

    console.log('6/9 Tạo Hợp đồng (32 đang hiệu lực + 4 đã quyết toán trả phòng), Ở ghép & Phiếu giữ cọc...');

    // 32 phòng đang có hợp đồng active:
    // Toàn bộ tầng 1..5 các phòng 01..06 (30 phòng) + P.107, P.408 = 32 phòng!
    // Còn lại:
    // - P.207, P.407: reserved (2 phòng giữ cọc cho cư dân 45, 46)
    // - P.208, P.508: maintenance (2 phòng bảo trì)
    // - P.108, P.307, P.308, P.507: available trống (4 phòng, trước đây có hợp đồng đã quyết toán của cư dân 47..50!)
    const activeOccupiedRoomCodes: string[] = [];
    for (let floor = 1; floor <= 5; floor++) {
      for (let slot = 1; slot <= 6; slot++) {
        activeOccupiedRoomCodes.push(`P.${floor}0${slot}`);
      }
    }
    activeOccupiedRoomCodes.push('P.107', 'P.408');

    interface SeededContractInfo {
      id: string;
      roomId: string;
      roomCode: string;
      floor: number;
      primaryResident: (typeof createdResidents)[number];
      coTenants: Array<(typeof createdResidents)[number]>;
      startsOn: string;
      endsOn: string;
      rentAmountVnd: number;
      requiredDepositVnd: number;
      status: 'active' | 'terminated';
      terminatedMonth?: number; // 1..11
      services: Array<{ code: string; quantity: number }>;
    }

    const seededContracts: SeededContractInfo[] = [];

    // Phân bổ 44 cư dân (index 0..43 => cudan01..cudan44) vào 32 phòng active:
    // - 2 phòng 3 người (P.106, P.206): 6 cư dân
    // - 8 phòng 2 người (P.103, P.104, P.203, P.204, P.303, P.306, P.406, P.408): 16 cư dân
    // - 22 phòng 1 người: 22 cư dân
    const threePersonRooms = new Set(['P.106', 'P.206']);
    const twoPersonRooms = new Set([
      'P.103',
      'P.104',
      'P.203',
      'P.204',
      'P.303',
      'P.306',
      'P.406',
      'P.408',
    ]);

    let residentCursor = 0;
    activeOccupiedRoomCodes.forEach((roomCode, idx) => {
      const roomEntry = roomsByCode.get(roomCode)!;
      const occupantCount = threePersonRooms.has(roomCode)
        ? 3
        : twoPersonRooms.has(roomCode)
          ? 2
          : 1;

      const primary = createdResidents[residentCursor++]!;
      const coTenants: Array<(typeof createdResidents)[number]> = [];
      for (let c = 1; c < occupantCount; c++) {
        coTenants.push(createdResidents[residentCursor++]!);
      }

      // Ngày bắt đầu trải tự nhiên từ đầu năm đến quý 3/2026 để biểu đồ doanh thu tăng trưởng tự nhiên
      let startsOn = '2026-01-01';
      let endsOn = '2027-06-30';
      if (idx >= 22 && idx <= 25) {
        startsOn = '2026-02-01';
        endsOn = '2027-02-01';
      } else if (idx >= 26 && idx <= 28) {
        startsOn = '2026-04-01';
        endsOn = '2027-04-01';
      } else if (idx >= 29 && idx <= 30) {
        startsOn = '2026-06-01';
        endsOn = '2027-06-01';
      } else if (idx === 31) {
        startsOn = '2026-08-01';
        endsOn = '2027-08-01';
      }

      // 3 hợp đồng sắp hết hạn trong vòng 15–30 ngày kể từ 11/12/2026 để demo cảnh báo gia hạn
      if (roomCode === 'P.102') {
        startsOn = '2025-12-22';
        endsOn = '2026-12-22'; // còn 11 ngày (within_15_days)
      } else if (roomCode === 'P.202') {
        startsOn = '2025-12-28';
        endsOn = '2026-12-28'; // còn 17 ngày (within_30_days)
      } else if (roomCode === 'P.302') {
        startsOn = '2026-01-06';
        endsOn = '2027-01-06'; // còn 26 ngày (within_30_days)
      }

      const vehicleQty = occupantCount >= 2 ? 2 : idx % 4 === 0 ? 0 : 1;
      const subs: Array<{ code: string; quantity: number }> = [
        { code: 'WIFI', quantity: 1 },
        { code: 'VE_SINH', quantity: 1 },
      ];
      if (vehicleQty > 0) {
        subs.push({ code: 'GUI_XE_MAY', quantity: vehicleQty });
      }
      if (idx % 2 === 0) {
        subs.push({ code: 'GIAT_SAY', quantity: occupantCount });
      }

      seededContracts.push({
        id: deterministicUuid(`contract:active:${roomCode}`),
        roomId: roomEntry.id,
        roomCode,
        floor: roomEntry.blueprint.floor,
        primaryResident: primary,
        coTenants,
        startsOn,
        endsOn,
        rentAmountVnd: roomEntry.blueprint.rentAmountVnd,
        requiredDepositVnd: roomEntry.blueprint.requiredDepositVnd,
        status: 'active',
        services: subs,
      });
    });

    // 4 hợp đồng cũ đã trả phòng & quyết toán trong năm 2026 (cư dân 47..50 trên các phòng hiện đang trống P.108, P.307, P.308, P.507)
    const terminatedSpecs = [
      {
        roomCode: 'P.108',
        residentIdx: 46, // cudan47
        startsOn: '2026-01-01',
        endsOn: '2026-05-25',
        terminatedMonth: 5,
        finalChargesVnd: 450_000,
        note: 'Khấu trừ vệ sinh tổng quát và sơn dặm vách tường khi bàn giao phòng P.108.',
      },
      {
        roomCode: 'P.307',
        residentIdx: 47, // cudan48
        startsOn: '2026-01-01',
        endsOn: '2026-07-25',
        terminatedMonth: 7,
        finalChargesVnd: 0,
        note: 'Bàn giao phòng P.307 nguyên trạng sạch đẹp, hoàn trả 100% tiền cọc hợp đồng.',
      },
      {
        roomCode: 'P.308',
        residentIdx: 48, // cudan49
        startsOn: '2026-02-01',
        endsOn: '2026-08-25',
        terminatedMonth: 8,
        finalChargesVnd: 650_000,
        note: 'Khấu trừ thay vòi sen tắm và làm lại thẻ từ thang máy bị mất khi trả phòng P.308.',
      },
      {
        roomCode: 'P.507',
        residentIdx: 49, // cudan50
        startsOn: '2026-01-01',
        endsOn: '2026-10-25',
        terminatedMonth: 10,
        finalChargesVnd: 300_000,
        note: 'Khấu trừ chi phí vệ sinh rèm cửa và bảo dưỡng máy lạnh cuối kỳ thuê phòng P.507.',
      },
    ] as const;

    for (const ts of terminatedSpecs) {
      const roomEntry = roomsByCode.get(ts.roomCode)!;
      const primary = createdResidents[ts.residentIdx]!;
      seededContracts.push({
        id: deterministicUuid(`contract:terminated:${ts.roomCode}`),
        roomId: roomEntry.id,
        roomCode: ts.roomCode,
        floor: roomEntry.blueprint.floor,
        primaryResident: primary,
        coTenants: [],
        startsOn: ts.startsOn,
        endsOn: ts.endsOn,
        rentAmountVnd: roomEntry.blueprint.rentAmountVnd,
        requiredDepositVnd: roomEntry.blueprint.requiredDepositVnd,
        status: 'terminated',
        terminatedMonth: ts.terminatedMonth,
        services: [
          { code: 'WIFI', quantity: 1 },
          { code: 'VE_SINH', quantity: 1 },
          { code: 'GUI_XE_MAY', quantity: 1 },
        ],
      });
    }

    const ledgerDocFile = getFile('ledger_doc_1');

    for (const sc of seededContracts) {
      await db.contract.create({
        data: {
          id: sc.id,
          tenantId,
          roomId: sc.roomId,
          residentId: sc.primaryResident.residentId,
          startsOn: utcDate(sc.startsOn),
          endsOn: utcDate(sc.endsOn),
          rentAmountVnd: new Prisma.Decimal(sc.rentAmountVnd),
          requiredDepositVnd: new Prisma.Decimal(sc.requiredDepositVnd),
          depositPaidVnd: new Prisma.Decimal(sc.requiredDepositVnd),
          status: sc.status,
        },
      });

      await db.contractParticipant.createMany({
        data: [
          {
            id: deterministicUuid(`cp:${sc.id}:primary`),
            tenantId,
            contractId: sc.id,
            residentId: sc.primaryResident.residentId,
            isPrimaryPayer: true,
            joinedOn: utcDate(sc.startsOn),
          },
          ...sc.coTenants.map((co, cIdx) => ({
            id: deterministicUuid(`cp:${sc.id}:co:${cIdx}`),
            tenantId,
            contractId: sc.id,
            residentId: co.residentId,
            isPrimaryPayer: false,
            joinedOn: utcDate(sc.startsOn),
          })),
        ],
      });

      if (sc.services.length > 0) {
        await db.contractService.createMany({
          data: sc.services.map((sub) => ({
            id: deterministicUuid(`csub:${sc.id}:${sub.code}`),
            tenantId,
            contractId: sc.id,
            serviceId: servicesMap.get(sub.code)!.id,
            quantity: sub.quantity,
          })),
        });
      }

      if (sc.status === 'terminated') {
        const ts = terminatedSpecs.find((x) => x.roomCode === sc.roomCode)!;
        const refundVnd = Math.max(0, sc.requiredDepositVnd - ts.finalChargesVnd);
        const collectVnd = Math.max(0, ts.finalChargesVnd - sc.requiredDepositVnd);
        const confirmedDate = `${sc.endsOn.slice(0, 8)}26`;

        await db.contractSettlement.create({
          data: {
            id: deterministicUuid(`settlement:${sc.id}`),
            tenantId,
            contractId: sc.id,
            depositPaidVnd: new Prisma.Decimal(sc.requiredDepositVnd),
            finalChargesVnd: new Prisma.Decimal(ts.finalChargesVnd),
            refundVnd: new Prisma.Decimal(refundVnd),
            collectVnd: new Prisma.Decimal(collectVnd),
            evidenceCode: `QT-${sc.roomCode.replace('.', '')}-2026`,
            note: vn(ts.note),
            actorId: adminUser.id,
            confirmedAt: vnDateTime(confirmedDate, '15:00:00'),
          },
        });

        if (refundVnd > 0) {
          await db.cashLedgerEntry.create({
            data: {
              id: deterministicUuid(`ledger:settlement-refund:${sc.id}`),
              tenantId,
              occurredAt: vnDateTime(confirmedDate, '15:15:00'),
              direction: 'out',
              category: vn('Hoàn cọc quyết toán hợp đồng'),
              description: vn(
                `Hoàn trả tiền cọc quyết toán trả phòng ${sc.roomCode} (${sc.primaryResident.blueprint.fullName})`,
              ),
              detail: vn(ts.note),
              amountVnd: new Prisma.Decimal(refundVnd),
              actorId: adminUser.id,
              actorName: adminUser.displayName,
              channelLabel: vn('Chuyển khoản ngân hàng'),
              evidenceCode: `QT-${sc.roomCode.replace('.', '')}-2026`,
              evidenceFileId: ledgerDocFile.id,
              evidenceFileName: ledgerDocFile.fileName,
              idempotencyKey: `settlement-refund:${sc.id}`,
              createdAt: vnDateTime(confirmedDate, '15:15:00'),
            },
          });
        }
      }
    }

    // Tạo phiếu giữ cọc (2 active trên P.207 & P.407 cho cư dân 45 & 46 + 1 converted lịch sử + 1 cancelled lịch sử)
    const activeReservations = [
      {
        key: 'hold:P.207',
        roomCode: 'P.207',
        resident: createdResidents[44]!, // cudan45
        receivedAt: vnDateTime('2026-12-09', '10:20:00'),
        expiresAt: vnDateTime('2026-12-16', '10:20:00'),
      },
      {
        key: 'hold:P.407',
        roomCode: 'P.407',
        resident: createdResidents[45]!, // cudan46
        receivedAt: vnDateTime('2026-12-10', '14:45:00'),
        expiresAt: vnDateTime('2026-12-18', '14:45:00'),
      },
    ];

    for (const ar of activeReservations) {
      const roomEntry = roomsByCode.get(ar.roomCode)!;
      const resId = deterministicUuid(ar.key);
      await db.roomReservation.create({
        data: {
          id: resId,
          tenantId,
          roomId: roomEntry.id,
          residentId: ar.resident.residentId,
          fullName: ar.resident.blueprint.fullName,
          phone: ar.resident.blueprint.phone,
          amountVnd: new Prisma.Decimal(roomEntry.blueprint.requiredDepositVnd),
          receivedAt: ar.receivedAt,
          expiresAt: ar.expiresAt,
          status: 'active',
        },
      });

      await db.cashLedgerEntry.create({
        data: {
          id: deterministicUuid(`ledger:${ar.key}`),
          tenantId,
          occurredAt: ar.receivedAt,
          direction: 'in',
          category: vn('Cọc giữ phòng'),
          description: vn(`Nhận cọc phòng ${ar.roomCode} (${ar.resident.blueprint.fullName})`),
          amountVnd: new Prisma.Decimal(roomEntry.blueprint.requiredDepositVnd),
          actorId: adminUser.id,
          actorName: adminUser.displayName,
          channelLabel: vn('Thu cọc thủ công'),
          evidenceCode: resId,
          evidenceFileId: ledgerDocFile.id,
          evidenceFileName: ledgerDocFile.fileName,
          idempotencyKey: `reservation:${resId}`,
          createdAt: ar.receivedAt,
        },
      });
    }

    // 1 phiếu cọc đã chuyển đổi thành hợp đồng (P.408 hồi tháng 8/2026) & 1 phiếu hủy hoàn cọc (P.308 hồi tháng 10/2026)
    const p408Contract = seededContracts.find((c) => c.roomCode === 'P.408')!;
    const convertedHoldId = deterministicUuid('hold:converted:P.408');
    await db.roomReservation.create({
      data: {
        id: convertedHoldId,
        tenantId,
        roomId: p408Contract.roomId,
        residentId: p408Contract.primaryResident.residentId,
        contractId: p408Contract.id,
        fullName: p408Contract.primaryResident.blueprint.fullName,
        phone: p408Contract.primaryResident.blueprint.phone,
        amountVnd: new Prisma.Decimal(p408Contract.requiredDepositVnd),
        receivedAt: vnDateTime('2026-07-27', '09:15:00'),
        expiresAt: vnDateTime('2026-08-03', '09:15:00'),
        status: 'converted',
      },
    });
    await db.cashLedgerEntry.create({
      data: {
        id: deterministicUuid('ledger:hold:converted:P.408'),
        tenantId,
        occurredAt: vnDateTime('2026-07-27', '09:15:00'),
        direction: 'in',
        category: vn('Cọc giữ phòng'),
        description: vn(`Nhận cọc phòng P.408 (${p408Contract.primaryResident.blueprint.fullName})`),
        amountVnd: new Prisma.Decimal(p408Contract.requiredDepositVnd),
        actorId: adminUser.id,
        actorName: adminUser.displayName,
        channelLabel: vn('Thu cọc thủ công'),
        evidenceCode: convertedHoldId,
        evidenceFileId: ledgerDocFile.id,
        evidenceFileName: ledgerDocFile.fileName,
        idempotencyKey: `reservation:${convertedHoldId}`,
        createdAt: vnDateTime('2026-07-27', '09:15:00'),
      },
    });

    const p308Room = roomsByCode.get('P.308')!;
    const cancelledHoldId = deterministicUuid('hold:cancelled:P.308');
    await db.roomReservation.create({
      data: {
        id: cancelledHoldId,
        tenantId,
        roomId: p308Room.id,
        fullName: vn('Lâm Gia Bảo'),
        phone: '0938811223',
        amountVnd: new Prisma.Decimal(4_800_000),
        receivedAt: vnDateTime('2026-10-12', '11:00:00'),
        expiresAt: vnDateTime('2026-10-19', '11:00:00'),
        status: 'cancelled',
        refundVnd: new Prisma.Decimal(2_400_000),
        cancellationNote: vn('Khách thay đổi nơi công tác đột xuất trước ngày ký hợp đồng, thỏa thuận hoàn 50% cọc giữ chỗ.'),
        refundEvidenceCode: 'HC-P308-202610',
      },
    });
    await db.cashLedgerEntry.create({
      data: {
        id: deterministicUuid('ledger:hold:cancelled-in:P.308'),
        tenantId,
        occurredAt: vnDateTime('2026-10-12', '11:00:00'),
        direction: 'in',
        category: vn('Cọc giữ phòng'),
        description: vn('Nhận cọc phòng P.308 (Lâm Gia Bảo)'),
        amountVnd: new Prisma.Decimal(4_800_000),
        actorId: adminUser.id,
        actorName: adminUser.displayName,
        channelLabel: vn('Thu cọc thủ công'),
        evidenceCode: cancelledHoldId,
        evidenceFileId: ledgerDocFile.id,
        evidenceFileName: ledgerDocFile.fileName,
        idempotencyKey: `reservation:${cancelledHoldId}`,
        createdAt: vnDateTime('2026-10-12', '11:00:00'),
      },
    });
    await db.cashLedgerEntry.create({
      data: {
        id: deterministicUuid('ledger:hold:cancelled-out:P.308'),
        tenantId,
        occurredAt: vnDateTime('2026-10-16', '16:10:00'),
        direction: 'out',
        category: vn('Hoàn cọc giữ phòng'),
        description: vn(`Hoàn cọc phiếu ${cancelledHoldId.slice(0, 8)} phòng P.308`),
        detail: vn('Hoàn 50% tiền cọc giữ chỗ theo biên bản thỏa thuận hủy cọc.'),
        amountVnd: new Prisma.Decimal(2_400_000),
        actorId: adminUser.id,
        actorName: adminUser.displayName,
        channelLabel: vn('Hoàn cọc thủ công'),
        evidenceCode: 'HC-P308-202610',
        evidenceFileId: ledgerDocFile.id,
        evidenceFileName: ledgerDocFile.fileName,
        idempotencyKey: `reservation-refund:${cancelledHoldId}`,
        createdAt: vnDateTime('2026-10-16', '16:10:00'),
      },
    });

    console.log('7/9 Tạo Sự cố Kanban, 12 Kỳ hóa đơn 2026, Chỉ số Điện/Nước liên hoàn, Hóa đơn & Sổ quỹ...');

    // Tạo trước các Ticket để những sự cố có phụ thu (surcharge) gắn mượt vào hóa đơn T09/T10 và chờ lập hóa đơn T12
    const ticketPhotoFile = getFile('ticket_ac');
    const ticketCostFile = getFile('ticket_cost');

    interface TicketSeedSpec {
      key: string;
      ticketNumber: string;
      roomCode: string;
      title: string;
      description: string;
      category: string;
      priority: 'low' | 'normal' | 'high' | 'urgent';
      status:
        | 'new'
        | 'assigned'
        | 'in_progress'
        | 'awaiting_acceptance'
        | 'reopened'
        | 'completed'
        | 'cancelled';
      createdDate: string;
      assignee: 'manager1' | 'manager2' | 'admin' | null;
      costVnd: number;
      costAllocation: 'none' | 'expense' | 'surcharge';
      surchargePeriodCode?: string; // Nếu có => billed vào hóa đơn kỳ đó; nếu không mà allocation === 'surcharge' => 'unbilled' chờ T12!
      rating?: number;
      acceptanceNote?: string;
      cancelledReason?: string;
      externalContractorNote?: string;
      logs: readonly string[];
    }

    const ticketSpecs: readonly TicketSeedSpec[] = [
      {
        key: 't1',
        ticketNumber: 'TK-202603-001',
        roomCode: 'P.101',
        title: 'Vệ sinh bảo dưỡng máy lạnh định kỳ bị chảy nước máng sau',
        description:
          'Máy lạnh Daikin trong phòng nhỏ nước xuống sàn gỗ sau khoảng 2 tiếng bật liên tục, nhờ kỹ thuật kiểm tra ống thoát nước ngưng.',
        category: 'Điều hòa & thông gió',
        priority: 'normal',
        status: 'completed',
        createdDate: '2026-03-10',
        assignee: 'manager2',
        costVnd: 250_000,
        costAllocation: 'expense',
        rating: 5,
        acceptanceNote: 'Anh kỹ thuật xử lý rất nhanh, vệ sinh sạch sẽ, máy mát sâu không còn nhỏ nước.',
        logs: [
          'Đã tiếp nhận yêu cầu và hẹn cư dân kiểm tra lúc 14h00.',
          'Thông rửa đường ống thoát nước ngưng và bơm bổ sung gas điều hòa.',
        ],
      },
      {
        key: 't2',
        ticketNumber: 'TK-202605-002',
        roomCode: 'P.203',
        title: 'Thay van phao bồn cầu rò nước âm ỉ trong đêm',
        description:
          'Bồn cầu phòng vệ sinh có tiếng nước rỉ nhẹ liên tục làm tốn nước, đề nghị kỹ thuật kiểm tra cụm phao cấp nước.',
        category: 'Điện & cấp thoát nước',
        priority: 'high',
        status: 'completed',
        createdDate: '2026-05-14',
        assignee: 'manager2',
        costVnd: 320_000,
        costAllocation: 'expense',
        rating: 5,
        acceptanceNote: 'Đã thay cụm van cấp Inax mới, hết hẳn tiếng ồn và không còn rò nước.',
        logs: [
          'Kiểm tra thực tế gioăng cao su cụm phao đã lão hóa.',
          'Thay mới bộ cụm van phao Inax chính hãng và kiểm tra áp lực nước.',
        ],
      },
      {
        key: 't3',
        ticketNumber: 'TK-202607-003',
        roomCode: 'P.304',
        title: 'Làm lại thẻ từ thang máy và khóa vân tay cửa phòng',
        description:
          'Cư dân làm rơi mất ví nên mất 01 thẻ từ thang máy kiêm cửa chính, đề nghị xóa mã thẻ cũ và cấp thẻ từ mới.',
        category: 'Khóa cửa & an ninh',
        priority: 'normal',
        status: 'completed',
        createdDate: '2026-07-08',
        assignee: 'manager1',
        costVnd: 150_000,
        costAllocation: 'surcharge',
        surchargePeriodCode: '2026-07',
        rating: 5,
        acceptanceNote: 'Đã nhận thẻ mới và kiểm tra lên thang máy bình thường.',
        logs: [
          'Thu hồi quyền truy cập mã thẻ RFID cũ trên bộ điều khiển trung tâm.',
          'Phát hành thẻ từ mới và thống nhất tính phụ thu 150.000đ vào hóa đơn kỳ 07/2026.',
        ],
      },
      {
        key: 't4',
        ticketNumber: 'TK-202609-004',
        roomCode: 'P.406',
        title: 'Thay mặt kính bàn trà sofa bị nứt vỡ do va chạm mạnh',
        description:
          'Trong lúc di chuyển đồ cá nhân mình vô ý làm nứt tấm kính cường lực mặt bàn trà phòng khách, nhờ BQL đặt cắt kính mới giúp.',
        category: 'Nội thất & thiết bị',
        priority: 'normal',
        status: 'completed',
        createdDate: '2026-09-12',
        assignee: 'manager1',
        costVnd: 420_000,
        costAllocation: 'surcharge',
        surchargePeriodCode: '2026-09',
        rating: 4,
        acceptanceNote: 'Mặt kính cường lực bo góc vừa khít, cảm ơn Ban quản lý hỗ trợ.',
        logs: [
          'Đo kích thước thực tế bàn trà 90x50cm kính cường lực dày 8mm.',
          'Lắp đặt bàn giao mặt kính mới, cư dân xác nhận phụ thu vào hóa đơn tháng 09/2026.',
        ],
      },
      {
        key: 't5',
        ticketNumber: 'TK-202610-005',
        roomCode: 'P.106',
        title: 'Sửa bản lề tủ quần áo gỗ công nghiệp bị xệ cánh',
        description:
          'Cánh bên phải tủ quần áo 3 buồng bị bung vít bản lề giảm chấn khiến đóng mở bị cạ vào khung tủ.',
        category: 'Nội thất & thiết bị',
        priority: 'low',
        status: 'completed',
        createdDate: '2026-10-18',
        assignee: 'manager2',
        costVnd: 180_000,
        costAllocation: 'expense',
        rating: 5,
        acceptanceNote: 'Cánh tủ đóng êm như mới.',
        logs: ['Thay cặp bản lề giảm chấn inox 304 và gia cố lại lỗ bắt vít.'],
      },
      {
        key: 't6',
        ticketNumber: 'TK-202611-006',
        roomCode: 'P.206',
        title: 'Thay bóng đèn LED âm trần khu vực bếp bị nhấp nháy',
        description: 'Hai bóng đèn downlight 9W ngay trên bồn rửa bát nhấp nháy liên tục khi bật công tắc.',
        category: 'Điện & cấp thoát nước',
        priority: 'normal',
        status: 'completed',
        createdDate: '2026-11-09',
        assignee: 'manager2',
        costVnd: 160_000,
        costAllocation: 'expense',
        rating: 5,
        acceptanceNote: 'Ánh sáng trung tính dễ chịu, xử lý gọn gàng.',
        logs: ['Thay mới 02 bộ đèn LED âm trần Panasonic 9W kèm chấn lưu.'],
      },
      {
        key: 't7',
        ticketNumber: 'TK-202612-007',
        roomCode: 'P.303',
        title: 'Thay điều khiển máy lạnh bị rơi hỏng màn hình LCD',
        description:
          'Remote điều hòa trong phòng bị rơi vỡ màn hình không chỉnh được nhiệt độ, nhờ BQL cấp lại remote chính hãng.',
        category: 'Điều hòa & thông gió',
        priority: 'normal',
        status: 'awaiting_acceptance',
        createdDate: '2026-12-04',
        assignee: 'manager1',
        costVnd: 220_000,
        costAllocation: 'surcharge', // unbilled -> sẵn sàng tự động gom vào hóa đơn kỳ 2026-12!
        logs: [
          'Cấp mới điều khiển Daikin Inverter chính hãng kèm pin Alkaline.',
          'Đã bàn giao tại phòng P.303, chờ cư dân bấm xác nhận nghiệm thu trên ứng dụng.',
        ],
      },
      {
        key: 't8',
        ticketNumber: 'TK-202612-008',
        roomCode: 'P.502',
        title: 'Bình nước nóng gián tiếp Ariston làm nóng chậm bất thường',
        description:
          'Bật công tắc bình nóng lạnh hơn 30 phút nhưng nước chỉ hơi ấm nhẹ, đèn báo nhiệt vẫn sáng đỏ.',
        category: 'Điện & cấp thoát nước',
        priority: 'high',
        status: 'in_progress',
        createdDate: '2026-12-07',
        assignee: 'manager2',
        costVnd: 480_000,
        costAllocation: 'expense',
        externalContractorNote: 'Đơn vị bảo hành điện lạnh Minh Phát kiểm tra thanh đốt magie lúc 15h00.',
        logs: [
          'Kiểm tra sơ bộ thanh nhiệt bị bám cặn canxi dày làm giảm hiệu suất đun.',
          'Đang tiến hành xúc rửa bình chứa và thay thanh magie chống ăn mòn.',
        ],
      },
      {
        key: 't9',
        ticketNumber: 'TK-202612-009',
        roomCode: 'P.403',
        title: 'Bộ phát Wifi gắn trần sóng yếu trong phòng ngủ trong',
        description:
          'Khu vực bàn làm việc trong phòng ngủ sóng Wifi chỉ còn 1–2 vạch, họp trực tuyến buổi tối hay bị trễ tiếng.',
        category: 'Internet & truyền hình',
        priority: 'normal',
        status: 'reopened',
        createdDate: '2026-12-05',
        assignee: 'manager2',
        costVnd: 0,
        costAllocation: 'none',
        acceptanceNote: 'Sau khi đổi kênh phát sóng hôm qua thì tối nay tốc độ vẫn tụt xuống dưới 15 Mbps, nhờ kiểm tra lại dây mạng âm tường.',
        logs: [
          'Đã cấu hình lại kênh phát 5GHz trên Access Point tầng 4.',
          'Cư dân phản hồi vẫn nghẽn buổi tối, mở lại phiếu để bấm lại đầu hạt mạng RJ45 tại phòng.',
        ],
      },
      {
        key: 't10',
        ticketNumber: 'TK-202612-010',
        roomCode: 'P.105',
        title: 'Gioăng cao su cửa ban công bị hở gây lọt gió khi mưa lớn',
        description: 'Khi trời mưa to kèm gió tạt thì mép dưới cửa lùa ban công bị rỉ ít nước mưa vào thảm.',
        category: 'Nội thất & thiết bị',
        priority: 'normal',
        status: 'assigned',
        createdDate: '2026-12-09',
        assignee: 'manager2',
        costVnd: 0,
        costAllocation: 'none',
        logs: ['Đã phân công Lê Quốc Bảo khảo sát kích thước nẹp gioăng cửa nhôm Xingfa.'],
      },
      {
        key: 't11',
        ticketNumber: 'TK-202612-011',
        roomCode: 'P.504',
        title: 'Ống thoát sàn nhà tắm thoát nước hơi chậm vào buổi tối',
        description: 'Khi tắm vòi sen khoảng 10 phút thì nước rút chậm hơn bình thường, nhờ kỹ thuật hỗ trợ thông tắc phễu thu sàn.',
        category: 'Điện & cấp thoát nước',
        priority: 'urgent',
        status: 'new',
        createdDate: '2026-12-11',
        assignee: null,
        costVnd: 0,
        costAllocation: 'none',
        logs: ['Yêu cầu mới được cư dân gửi kèm ảnh chụp hiện trạng.'],
      },
      {
        key: 't12',
        ticketNumber: 'TK-202611-012',
        roomCode: 'P.301',
        title: 'Báo nhầm mất điện ổ cắm bàn bếp (do aptomat nhánh chưa gạt)',
        description: 'Ổ cắm bếp từ không vào điện sau khi cắm ấm siêu tốc.',
        category: 'Điện & cấp thoát nước',
        priority: 'low',
        status: 'cancelled',
        createdDate: '2026-11-21',
        assignee: 'manager1',
        costVnd: 0,
        costAllocation: 'none',
        cancelledReason: 'Cư dân đã tự gạt lại CB chống giật nhánh bếp và xác nhận ổ cắm hoạt động bình thường.',
        logs: ['Hướng dẫn cư dân kiểm tra tủ điện âm tường trong phòng, CB nhánh bếp đã bật lại ổn định.'],
      },
      {
        key: 't13',
        ticketNumber: 'TK-202612-013',
        roomCode: 'P.208',
        title: 'Chống thấm cổ ống hộp kỹ thuật và sơn mới toàn bộ phòng P.208',
        description: 'Bảo trì tổng thể phòng trống P.208 trước khi mở cho thuê kỳ mới.',
        category: 'Bảo trì phòng trống',
        priority: 'high',
        status: 'in_progress',
        createdDate: '2026-12-03',
        assignee: 'admin',
        costVnd: 1_850_000,
        costAllocation: 'expense',
        externalContractorNote: 'Đội thi công chống thấm Hoàng Gia xử lý 2 lớp Sika Top Seal 107.',
        logs: [
          'Đã đục tẩy lớp vữa cũ quanh hộp kỹ thuật và quét 2 lớp chống thấm.',
          'Đang chờ khô bề mặt để bả matit và lăn sơn hoàn thiện.',
        ],
      },
    ];

    const createdTicketsByPeriodContract = new Map<
      string,
      Array<{ id: string; ticketNumber: string; title: string; costVnd: number }>
    >();

    for (const ts of ticketSpecs) {
      const roomEntry = roomsByCode.get(ts.roomCode)!;
      const matchingContract = seededContracts.find(
        (c) => c.roomCode === ts.roomCode && c.status === 'active',
      );
      const assigneeUser =
        ts.assignee === 'manager1'
          ? manager1User
          : ts.assignee === 'manager2'
            ? manager2User
            : ts.assignee === 'admin'
              ? adminUser
              : null;

      const ticketId = deterministicUuid(`ticket:${ts.key}`);
      const reporterIsAdmin = !matchingContract;
      const surchargeStatus =
        ts.costAllocation === 'surcharge'
          ? ts.surchargePeriodCode
            ? 'billed'
            : 'unbilled'
          : 'none';

      await db.ticket.create({
        data: {
          id: ticketId,
          tenantId,
          ticketNumber: ts.ticketNumber,
          roomId: roomEntry.id,
          residentId: matchingContract?.primaryResident.residentId ?? null,
          contractId: matchingContract?.id ?? null,
          title: vn(ts.title),
          description: vn(ts.description),
          category: vn(ts.category),
          priority: ts.priority,
          status: ts.status,
          version: ts.logs.length + 1,
          assigneeId: assigneeUser?.id ?? null,
          assigneeName: assigneeUser?.displayName ?? null,
          externalContractorNote: ts.externalContractorNote ? vn(ts.externalContractorNote) : null,
          evidenceFileId: ts.costVnd > 0 ? ticketCostFile.id : ticketPhotoFile.id,
          costVnd: new Prisma.Decimal(ts.costVnd),
          costAllocation: ts.costAllocation,
          surchargeStatus,
          reportedById: reporterIsAdmin
            ? adminUser.id
            : matchingContract.primaryResident.userId,
          reportedByName: reporterIsAdmin
            ? adminUser.displayName
            : matchingContract.primaryResident.blueprint.fullName,
          reportedByRole: reporterIsAdmin ? 'admin' : 'resident',
          rating: ts.rating ?? null,
          acceptanceNote: ts.acceptanceNote ? vn(ts.acceptanceNote) : null,
          cancelledReason: ts.cancelledReason ? vn(ts.cancelledReason) : null,
          createdAt: vnDateTime(ts.createdDate, '09:20:00'),
          updatedAt: vnDateTime(ts.createdDate, '16:40:00'),
          attachments: {
            create: {
              id: deterministicUuid(`ticket-att:${ts.key}`),
              mediaKind: 'image',
              evidenceCode: `IMG-${ts.ticketNumber}`,
              fileName: ticketPhotoFile.fileName,
              mimeType: ticketPhotoFile.mimeType,
              fileId: ticketPhotoFile.id,
              byteSize: ticketPhotoFile.byteSize,
              createdAt: vnDateTime(ts.createdDate, '09:20:00'),
            },
          },
          workLogs: {
            create: ts.logs.map((logText, lIdx) => ({
              id: deterministicUuid(`ticket-log:${ts.key}:${lIdx}`),
              actorId: assigneeUser?.id ?? manager1User.id,
              actorName: assigneeUser?.displayName ?? manager1User.displayName,
              action: lIdx === 0 ? 'progress' : 'note',
              note: vn(logText),
              createdAt: vnDateTime(ts.createdDate, `${11 + lIdx * 3}:15:00`),
            })),
          },
        },
      });

      if (ts.costAllocation === 'expense' && ts.costVnd > 0) {
        await db.cashLedgerEntry.create({
          data: {
            id: deterministicUuid(`ledger:ticket:${ts.key}`),
            tenantId,
            occurredAt: vnDateTime(ts.createdDate, '17:00:00'),
            direction: 'out',
            category: vn('Chi phí sửa chữa & bảo trì'),
            description: vn(`Chi phí xử lý sự cố ${ts.ticketNumber} (${ts.roomCode}): ${ts.title}`),
            detail: vn('Hạch toán tự động từ phiếu sự cố kỹ thuật do tòa nhà chi trả.'),
            amountVnd: new Prisma.Decimal(ts.costVnd),
            actorId: assigneeUser?.id ?? adminUser.id,
            actorName: assigneeUser?.displayName ?? adminUser.displayName,
            channelLabel: vn('Chi tiền mặt / chuyển khoản'),
            evidenceCode: `CP-${ts.ticketNumber}`,
            evidenceFileId: ticketCostFile.id,
            evidenceFileName: ticketCostFile.fileName,
            sourceTicketId: ticketId,
            sourceTicketSeq: 1,
            idempotencyKey: `ticket-cost:${ticketId}:1`,
            createdAt: vnDateTime(ts.createdDate, '17:00:00'),
          },
        });
      }

      if (ts.costAllocation === 'surcharge' && ts.surchargePeriodCode && matchingContract) {
        const mapKey = `${ts.surchargePeriodCode}:${matchingContract.id}`;
        const list = createdTicketsByPeriodContract.get(mapKey) ?? [];
        list.push({
          id: ticketId,
          ticketNumber: ts.ticketNumber,
          title: vn(ts.title),
          costVnd: ts.costVnd,
        });
        createdTicketsByPeriodContract.set(mapKey, list);
      }
    }

    // Tạo 12 kỳ hóa đơn T01/2026..T12/2026 + chuỗi chỉ số điện nước liên hoàn + hóa đơn + thanh toán + sổ quỹ
    const periodIdByCode = new Map<string, string>();
    for (const ps of PERIOD_SPECS_2026) {
      const pid = deterministicUuid(`period:${ps.code}`);
      await db.billingPeriod.create({
        data: {
          id: pid,
          tenantId,
          code: ps.code,
          label: vn(ps.label),
          startsOn: utcDate(ps.startsOn),
          endsOn: utcDate(ps.endsOn),
          dueOn: utcDate(ps.dueOn),
          status: ps.status,
          createdAt: vnDateTime(ps.startsOn, '08:00:00'),
        },
      });
      periodIdByCode.set(ps.code, pid);
    }

    // Trạng thái công tơ lũy kế theo từng phòng để previousReadingId & previousValue -> currentValue khớp tuyệt đối 100%
    const meterStateByRoom = new Map<
      string,
      {
        elecValue: number;
        elecPrevId: string | null;
        waterValue: number;
        waterPrevId: string | null;
      }
    >();

    for (const [code, roomObj] of roomsByCode.entries()) {
      const seedOffset = roomObj.blueprint.floor * 130 + roomObj.blueprint.slotOnFloor * 27;
      meterStateByRoom.set(code, {
        elecValue: 420 + seedOffset,
        elecPrevId: null,
        waterValue: 35 + Math.floor(seedOffset / 18),
        waterPrevId: null,
      });
    }

    // Theo dõi nợ cũ từng hợp đồng để điền priorDebtDisplayVnd chính xác đúng chuẩn ADR-011
    const outstandingByContract = new Map<string, number>();

    // Danh sách 8 phòng đã phát hành sớm hóa đơn kỳ 2026-12 (để biểu đồ T12 có số liệu & có hóa đơn chưa quá hạn dueOn 30/12/2026)
    const decInvoicedRooms = new Set([
      'P.101',
      'P.103',
      'P.201',
      'P.203',
      'P.301',
      'P.303',
      'P.401',
      'P.501',
    ]);
    // Thêm 6 phòng đã nhập sẵn chỉ số điện nước kỳ 2026-12 (unlocked) nhưng CHƯA phát hành hóa đơn -> bấm "Phát hành lô hóa đơn" ăn ngay 6 phòng!
    const decMeteredOnlyRooms = new Set([
      'P.102',
      'P.104',
      'P.202',
      'P.204',
      'P.302',
      'P.402',
    ]);

    const elecFiles = [getFile('elec_1'), getFile('elec_2'), getFile('elec_3')] as const;
    const waterFiles = [getFile('water_1'), getFile('water_2')] as const;
    const bankFiles = [getFile('payment_bank_1'), getFile('payment_bank_2')] as const;

    // Seasonal multiplier (mùa nóng T04–T07 tại TP.HCM dùng điều hòa nhiều hơn -> biểu đồ điện lên đỉnh mùa hè rất thực tế!)
    const seasonalElecFactor: Record<number, number> = {
      1: 0.92,
      2: 0.88,
      3: 1.02,
      4: 1.24,
      5: 1.32,
      6: 1.26,
      7: 1.18,
      8: 1.1,
      9: 1.04,
      10: 0.98,
      11: 0.95,
      12: 0.94,
    };

    let totalInvoicesCreated = 0;
    let totalPaymentsCreated = 0;
    let totalMeterReadingsCreated = 0;

    for (const ps of PERIOD_SPECS_2026) {
      const periodId = periodIdByCode.get(ps.code)!;
      const pStart = utcDate(ps.startsOn);
      const pEnd = utcDate(ps.endsOn);

      for (let cIdx = 0; cIdx < seededContracts.length; cIdx++) {
        const sc = seededContracts[cIdx]!;
        const cStart = utcDate(sc.startsOn);
        const cEnd = utcDate(sc.endsOn);

        // Kiểm tra hợp đồng có hiệu lực giao thoa với kỳ này không
        if (!(cStart <= pEnd && cEnd >= pStart)) {
          continue;
        }

        const isDec = ps.monthIndex === 12;
        const shouldMeterInDec =
          decInvoicedRooms.has(sc.roomCode) || decMeteredOnlyRooms.has(sc.roomCode);
        const shouldInvoiceInDec = decInvoicedRooms.has(sc.roomCode);

        if (isDec && !shouldMeterInDec) {
          continue; // Để trống 18 phòng còn lại trong kỳ T12 cho giảng viên/sinh viên demo nhập chỉ số trực tiếp!
        }

        const mState = meterStateByRoom.get(sc.roomCode)!;
        const occupantCount = 1 + sc.coTenants.length;
        const baseElec = 95 + occupantCount * 42 + ((cIdx * 11 + ps.monthIndex * 7) % 38);
        const elecConsumption = Math.round(baseElec * (seasonalElecFactor[ps.monthIndex] ?? 1));
        const waterConsumption = 4 + occupantCount * 3 + ((cIdx + ps.monthIndex) % 4);

        const nextElecValue = mState.elecValue + elecConsumption;
        const nextWaterValue = mState.waterValue + waterConsumption;

        const isLastTerminatedPeriod =
          sc.status === 'terminated' && sc.terminatedMonth === ps.monthIndex;
        const willIssueInvoice = !isDec || shouldInvoiceInDec;

        const readDateIso = isDec ? '2026-12-08' : ps.endsOn;
        const elecFile =
          sc.floor <= 2 ? elecFiles[0] : sc.floor <= 4 ? elecFiles[1] : elecFiles[2];
        const waterFile = sc.floor % 2 === 1 ? waterFiles[0] : waterFiles[1];
        const meterOperator = ps.monthIndex % 2 === 0 ? manager2User : manager1User;

        const elecReadingId = deterministicUuid(`mr:elec:${ps.code}:${sc.roomCode}`);
        const waterReadingId = deterministicUuid(`mr:water:${ps.code}:${sc.roomCode}`);

        await db.meterReading.create({
          data: {
            id: elecReadingId,
            tenantId,
            roomId: sc.roomId,
            billingPeriodId: periodId,
            contractId: sc.id,
            utility: 'electricity',
            purpose: 'period_close',
            previousReadingId: mState.elecPrevId,
            previousValue: new Prisma.Decimal(mState.elecValue),
            currentValue: new Prisma.Decimal(nextElecValue),
            consumption: new Prisma.Decimal(elecConsumption),
            unit: 'kWh',
            readAt: vnDateTime(readDateIso, '09:30:00'),
            evidenceCode: `EL-${ps.code.replace('-', '')}-${sc.roomCode.replace('.', '')}`,
            evidenceFileName: elecFile.fileName,
            evidenceFileId: elecFile.id,
            lockedForBilling: willIssueInvoice,
            actorId: meterOperator.id,
            actorName: meterOperator.displayName,
            auditNote: isLastTerminatedPeriod
              ? vn(`Chốt chỉ số điện cuối kỳ kết hợp bàn giao trả phòng ${sc.roomCode}.`)
              : null,
            createdAt: vnDateTime(readDateIso, '09:35:00'),
            updatedAt: vnDateTime(readDateIso, '09:35:00'),
          },
        });

        await db.meterReading.create({
          data: {
            id: waterReadingId,
            tenantId,
            roomId: sc.roomId,
            billingPeriodId: periodId,
            contractId: sc.id,
            utility: 'water',
            purpose: 'period_close',
            previousReadingId: mState.waterPrevId,
            previousValue: new Prisma.Decimal(mState.waterValue),
            currentValue: new Prisma.Decimal(nextWaterValue),
            consumption: new Prisma.Decimal(waterConsumption),
            unit: 'm³',
            readAt: vnDateTime(readDateIso, '09:40:00'),
            evidenceCode: `WA-${ps.code.replace('-', '')}-${sc.roomCode.replace('.', '')}`,
            evidenceFileName: waterFile.fileName,
            evidenceFileId: waterFile.id,
            lockedForBilling: willIssueInvoice,
            actorId: meterOperator.id,
            actorName: meterOperator.displayName,
            auditNote: isLastTerminatedPeriod
              ? vn(`Chốt chỉ số nước cuối kỳ kết hợp bàn giao trả phòng ${sc.roomCode}.`)
              : null,
            createdAt: vnDateTime(readDateIso, '09:45:00'),
            updatedAt: vnDateTime(readDateIso, '09:45:00'),
          },
        });

        totalMeterReadingsCreated += 2;

        // Nếu hợp đồng trả phòng ở kỳ này, tạo thêm cặp bản ghi move_out (consumption = 0 tại thời điểm bàn giao chìa khóa) để màn hình Quyết toán có đầy đủ biên bản move_out!
        if (isLastTerminatedPeriod) {
          const moveOutElecId = deterministicUuid(`mr:moveout:elec:${sc.id}`);
          const moveOutWaterId = deterministicUuid(`mr:moveout:water:${sc.id}`);
          await db.meterReading.create({
            data: {
              id: moveOutElecId,
              tenantId,
              roomId: sc.roomId,
              billingPeriodId: null,
              contractId: sc.id,
              utility: 'electricity',
              purpose: 'move_out',
              previousReadingId: elecReadingId,
              previousValue: new Prisma.Decimal(nextElecValue),
              currentValue: new Prisma.Decimal(nextElecValue),
              consumption: new Prisma.Decimal(0),
              unit: 'kWh',
              readAt: vnDateTime(ps.endsOn, '14:00:00'),
              evidenceCode: `MO-EL-${sc.roomCode.replace('.', '')}`,
              evidenceFileName: elecFile.fileName,
              evidenceFileId: elecFile.id,
              lockedForBilling: true,
              actorId: adminUser.id,
              actorName: adminUser.displayName,
              auditNote: vn(`Chốt đồng hồ điện bàn giao trả phòng ${sc.roomCode}.`),
              createdAt: vnDateTime(ps.endsOn, '14:00:00'),
              updatedAt: vnDateTime(ps.endsOn, '14:00:00'),
            },
          });
          await db.meterReading.create({
            data: {
              id: moveOutWaterId,
              tenantId,
              roomId: sc.roomId,
              billingPeriodId: null,
              contractId: sc.id,
              utility: 'water',
              purpose: 'move_out',
              previousReadingId: waterReadingId,
              previousValue: new Prisma.Decimal(nextWaterValue),
              currentValue: new Prisma.Decimal(nextWaterValue),
              consumption: new Prisma.Decimal(0),
              unit: 'm³',
              readAt: vnDateTime(ps.endsOn, '14:05:00'),
              evidenceCode: `MO-WA-${sc.roomCode.replace('.', '')}`,
              evidenceFileName: waterFile.fileName,
              evidenceFileId: waterFile.id,
              lockedForBilling: true,
              actorId: adminUser.id,
              actorName: adminUser.displayName,
              auditNote: vn(`Chốt đồng hồ nước bàn giao trả phòng ${sc.roomCode}.`),
              createdAt: vnDateTime(ps.endsOn, '14:05:00'),
              updatedAt: vnDateTime(ps.endsOn, '14:05:00'),
            },
          });
          totalMeterReadingsCreated += 2;
          mState.elecValue = nextElecValue;
          mState.elecPrevId = moveOutElecId;
          mState.waterValue = nextWaterValue;
          mState.waterPrevId = moveOutWaterId;
        } else {
          mState.elecValue = nextElecValue;
          mState.elecPrevId = elecReadingId;
          mState.waterValue = nextWaterValue;
          mState.waterPrevId = waterReadingId;
        }

        if (!willIssueInvoice) {
          continue;
        }

        // Tính hóa đơn chi tiết theo đúng logic domain của billing.routes.ts
        const proration = computePeriodProration(cStart, cEnd, pStart, pEnd);
        const prorationSuffix = proration.isProrated
          ? ` [${proration.activeDays}/${proration.totalPeriodDays} ngày]`
          : '';

        const rentVnd = proration.isProrated
          ? calculateProratedAmount(
              roundVnd(sc.rentAmountVnd),
              proration.activeDays,
              proration.totalPeriodDays,
            )
          : roundVnd(sc.rentAmountVnd);

        const elecCharge = calculateUtilityCharge(
          elecConsumption,
          'tiered',
          ELECTRICITY_TIERS,
          proration,
        );
        const waterCharge = calculateUtilityCharge(
          waterConsumption,
          'fixed',
          WATER_TIERS,
          proration,
        );

        const invoiceLines: Array<{
          id: string;
          kind: string;
          description: string;
          quantity: Prisma.Decimal;
          unitLabel: string;
          unitPriceVnd: Prisma.Decimal;
          amountVnd: Prisma.Decimal;
          meterReadingId?: string;
          sourceTicketId?: string;
        }> = [
          {
            id: deterministicUuid(`invline:rent:${ps.code}:${sc.roomCode}`),
            kind: 'rent',
            description: vn(`Tiền thuê phòng ${sc.roomCode} (${ps.code})${prorationSuffix}`),
            quantity: new Prisma.Decimal(1),
            unitLabel: proration.isProrated
              ? vn(`${proration.activeDays}/${proration.totalPeriodDays} ngày`)
              : vn('tháng'),
            unitPriceVnd: new Prisma.Decimal(rentVnd),
            amountVnd: new Prisma.Decimal(rentVnd),
          },
        ];

        const prevElec = nextElecValue - elecConsumption;
        elecCharge.breakdown.forEach((tier, tIdx) => {
          const rangeText =
            tier.toQuantity === null ? `>${tier.fromQuantity} kWh` : `${tier.fromQuantity}–${tier.toQuantity} kWh`;
          const desc =
            elecCharge.breakdown.length > 1
              ? `Tiền điện ${ps.code} — Bậc ${tier.position} (${rangeText}, số ${prevElec} → ${nextElecValue})${prorationSuffix}`
              : `Tiền điện ${ps.code} (${prevElec} → ${nextElecValue})${prorationSuffix}`;
          invoiceLines.push({
            id: deterministicUuid(`invline:elec:${ps.code}:${sc.roomCode}:${tIdx}`),
            kind: 'electricity',
            description: vn(desc),
            quantity: new Prisma.Decimal(tier.quantity),
            unitLabel: 'kWh',
            unitPriceVnd: new Prisma.Decimal(tier.unitPriceVnd),
            amountVnd: new Prisma.Decimal(tier.amountVnd),
            ...(tIdx === 0 ? { meterReadingId: elecReadingId } : {}),
          });
        });

        const prevWater = nextWaterValue - waterConsumption;
        waterCharge.breakdown.forEach((tier, tIdx) => {
          invoiceLines.push({
            id: deterministicUuid(`invline:water:${ps.code}:${sc.roomCode}:${tIdx}`),
            kind: 'water',
            description: vn(`Tiền nước ${ps.code} (${prevWater} → ${nextWaterValue})${prorationSuffix}`),
            quantity: new Prisma.Decimal(tier.quantity),
            unitLabel: vn('m³'),
            unitPriceVnd: new Prisma.Decimal(tier.unitPriceVnd),
            amountVnd: new Prisma.Decimal(tier.amountVnd),
            ...(tIdx === 0 ? { meterReadingId: waterReadingId } : {}),
          });
        });

        for (const sub of sc.services) {
          const svc = servicesMap.get(sub.code)!;
          const unitPrice = proration.isProrated
            ? calculateProratedAmount(svc.amountVnd, proration.activeDays, proration.totalPeriodDays)
            : svc.amountVnd;
          const svcAmount = roundVnd(unitPrice * sub.quantity);
          const unitLabel =
            svc.billingBasis === 'per_room'
              ? 'phòng'
              : svc.billingBasis === 'per_vehicle'
                ? 'xe'
                : 'người';
          invoiceLines.push({
            id: deterministicUuid(`invline:svc:${ps.code}:${sc.roomCode}:${sub.code}`),
            kind: 'service',
            description: vn(`${svc.name} (${ps.code})${prorationSuffix}`),
            quantity: new Prisma.Decimal(sub.quantity),
            unitLabel: vn(unitLabel),
            unitPriceVnd: new Prisma.Decimal(unitPrice),
            amountVnd: new Prisma.Decimal(svcAmount),
          });
        }

        const billedTickets = createdTicketsByPeriodContract.get(`${ps.code}:${sc.id}`) ?? [];
        for (const bt of billedTickets) {
          invoiceLines.push({
            id: deterministicUuid(`invline:surcharge:${ps.code}:${bt.id}`),
            kind: 'surcharge',
            description: vn(`Phụ thu sửa chữa (${bt.ticketNumber}): ${bt.title}`),
            quantity: new Prisma.Decimal(1),
            unitLabel: vn('sự cố'),
            unitPriceVnd: new Prisma.Decimal(bt.costVnd),
            amountVnd: new Prisma.Decimal(bt.costVnd),
            sourceTicketId: bt.id,
          });
        }

        const currentTotalVnd = invoiceLines.reduce((sum, l) => sum + Number(l.amountVnd), 0);
        const priorDebtDisplayVnd = outstandingByContract.get(sc.id) ?? 0;

        // Kịch bản trạng thái thanh toán phong phú để demo Công nợ, Sổ quỹ, Duyệt chuyển khoản:
        type PaymentScenario =
          | 'paid_full'
          | 'paid_excess_resolved'
          | 'paid_excess_pending'
          | 'partial_overdue'
          | 'unpaid_overdue'
          | 'dec_paid'
          | 'dec_issued_pending_req'
          | 'dec_issued';

        let scenario: PaymentScenario = 'paid_full';
        if (ps.monthIndex === 10 && sc.roomCode === 'P.205') {
          scenario = 'unpaid_overdue'; // Quá hạn >40 ngày
        } else if (ps.monthIndex === 11 && (sc.roomCode === 'P.205' || sc.roomCode === 'P.305')) {
          scenario = 'unpaid_overdue'; // Quá hạn tháng 11
        } else if (ps.monthIndex === 11 && (sc.roomCode === 'P.404' || sc.roomCode === 'P.503')) {
          scenario = 'partial_overdue'; // Thanh toán 1 phần, còn nợ quá hạn
        } else if (ps.monthIndex === 10 && sc.roomCode === 'P.103') {
          scenario = 'paid_excess_resolved'; // Đã hoàn tiền thừa
        } else if (ps.monthIndex === 11 && sc.roomCode === 'P.106') {
          scenario = 'paid_excess_pending'; // Chuyển dư 350.000đ đang chờ xử lý trên Sổ quỹ!
        } else if (ps.monthIndex === 12) {
          if (sc.roomCode === 'P.101' || sc.roomCode === 'P.201' || sc.roomCode === 'P.301') {
            scenario = 'dec_paid'; // Đã thanh toán kỳ T12 ngày 09–10/12/2026
          } else if (
            sc.roomCode === 'P.103' ||
            sc.roomCode === 'P.203' ||
            sc.roomCode === 'P.303'
          ) {
            scenario = 'dec_issued_pending_req'; // Cư dân vừa bấm gửi yêu cầu xác nhận chuyển khoản chờ Admin duyệt!
          } else {
            scenario = 'dec_issued'; // Mới phát hành, hạn 30/12/2026 (trạng thái issued xanh)
          }
        }

        let paidVnd = currentTotalVnd;
        let outstandingVnd = 0;
        let storedStatus = 'paid';
        let excessVnd = 0;

        if (scenario === 'unpaid_overdue' || scenario === 'dec_issued' || scenario === 'dec_issued_pending_req') {
          paidVnd = 0;
          outstandingVnd = currentTotalVnd;
          storedStatus = 'issued';
        } else if (scenario === 'partial_overdue') {
          paidVnd = Math.round(currentTotalVnd * 0.5 / 10_000) * 10_000;
          outstandingVnd = currentTotalVnd - paidVnd;
          storedStatus = 'partially_paid';
        } else if (scenario === 'paid_excess_resolved') {
          excessVnd = 200_000;
          paidVnd = currentTotalVnd;
          outstandingVnd = 0;
          storedStatus = 'paid';
        } else if (scenario === 'paid_excess_pending') {
          excessVnd = 350_000;
          paidVnd = currentTotalVnd;
          outstandingVnd = 0;
          storedStatus = 'paid';
        }

        const invoiceId = deterministicUuid(`inv:${ps.code}:${sc.roomCode}`);
        const invoiceNumber = buildInvoiceNumber(ps.code, sc.roomCode);

        await db.invoice.create({
          data: {
            id: invoiceId,
            tenantId,
            invoiceNumber,
            billingPeriodId: periodId,
            roomId: sc.roomId,
            contractId: sc.id,
            residentId: sc.primaryResident.residentId,
            primaryPayerName: sc.primaryResident.blueprint.fullName,
            issuedAt: vnDateTime(ps.issuedOn, '10:00:00'),
            dueOn: utcDate(ps.dueOn),
            currentTotalVnd: new Prisma.Decimal(currentTotalVnd),
            priorDebtDisplayVnd: new Prisma.Decimal(priorDebtDisplayVnd),
            paidVnd: new Prisma.Decimal(paidVnd),
            outstandingVnd: new Prisma.Decimal(outstandingVnd),
            version: paidVnd > 0 ? 2 : 1,
            status: storedStatus,
            activeSlotKey: buildActiveInvoiceSlotKey(periodId, sc.id),
            lines: {
              create: invoiceLines,
            },
          },
        });

        totalInvoicesCreated += 1;

        for (const bt of billedTickets) {
          await db.ticket.update({
            where: { id: bt.id },
            data: { surchargeInvoiceId: invoiceId },
          });
        }

        outstandingByContract.set(sc.id, (outstandingByContract.get(sc.id) ?? 0) + outstandingVnd);

        // Ghi nhận Payment & CashLedgerEntry nếu có thanh toán
        if (paidVnd > 0) {
          const paymentId = deterministicUuid(`pay:${ps.code}:${sc.roomCode}`);
          const isCash = (cIdx + ps.monthIndex) % 5 === 0;
          const channel = isCash ? 'cash' : 'bank_manual';
          const bankFile = bankFiles[(cIdx + ps.monthIndex) % bankFiles.length]!;
          const payActor = (cIdx + ps.monthIndex) % 3 === 0 ? adminUser : manager1User;

          // Ngày thanh toán rơi tự nhiên trong khoảng 1–4 ngày sau khi phát hành (riêng T11 một số khoản trả vào đầu T12 để dòng tiền T12 dày dặn!)
          let payDateIso = ps.dueOn;
          if (ps.monthIndex === 11 && cIdx % 4 === 0) {
            payDateIso = `2026-12-0${1 + (cIdx % 5)}`;
          } else if (ps.monthIndex === 12) {
            payDateIso = '2026-12-09';
          } else {
            const issuedDayNum = Number(ps.issuedOn.slice(8, 10));
            const payDay = Math.min(28, issuedDayNum + 1 + (cIdx % 3));
            payDateIso = `${ps.issuedOn.slice(0, 8)}${String(payDay).padStart(2, '0')}`;
          }

          const totalReceived = paidVnd + excessVnd;
          const extRef = isCash
            ? null
            : `VCB2026${String(ps.monthIndex).padStart(2, '0')}${sc.roomCode.replace('.', '')}${String(cIdx).padStart(2, '0')}`;

          const excessResolved = scenario === 'paid_excess_resolved';

          await db.payment.create({
            data: {
              id: paymentId,
              tenantId,
              invoiceId,
              idempotencyKey: `seed-payment:${invoiceId}`,
              channel,
              amountVnd: new Prisma.Decimal(totalReceived),
              allocatedVnd: new Prisma.Decimal(paidVnd),
              excessVnd: new Prisma.Decimal(excessVnd),
              receivedAt: vnDateTime(payDateIso, '14:20:00'),
              reason: vn(
                scenario === 'partial_overdue'
                  ? `Thu tạm ứng một phần hóa đơn ${invoiceNumber} phòng ${sc.roomCode}`
                  : `Thu tiền hóa đơn ${invoiceNumber} phòng ${sc.roomCode}`,
              ),
              externalReference: extRef,
              evidenceCode: extRef ?? `PT-${ps.code.replace('-', '')}-${sc.roomCode.replace('.', '')}`,
              evidenceFileName: isCash ? ledgerDocFile.fileName : bankFile.fileName,
              evidenceFileId: isCash ? ledgerDocFile.id : bankFile.id,
              actorId: payActor.id,
              actorName: payActor.displayName,
              excessResolved,
              excessResolutionKind: excessResolved ? 'refund' : null,
              excessResolutionNote: excessResolved
                ? vn('Đã chuyển khoản hoàn lại 200.000đ tiền chuyển dư cho cư dân phòng P.103.')
                : null,
              excessResolvedAt: excessResolved ? vnDateTime('2026-10-29', '16:00:00') : null,
              excessResolvedById: excessResolved ? adminUser.id : null,
              excessResolvedByName: excessResolved ? adminUser.displayName : null,
              createdAt: vnDateTime(payDateIso, '14:20:00'),
            },
          });

          totalPaymentsCreated += 1;

          await db.cashLedgerEntry.create({
            data: {
              id: deterministicUuid(`ledger:pay:${paymentId}`),
              tenantId,
              occurredAt: vnDateTime(payDateIso, '14:20:00'),
              direction: 'in',
              category: vn('Thu tiền hóa đơn phòng'),
              description: vn(
                `Thu hóa đơn ${invoiceNumber} · Phòng ${sc.roomCode} (${sc.primaryResident.blueprint.fullName})`,
              ),
              detail:
                excessVnd > 0
                  ? vn(`Thực nhận ${totalReceived.toLocaleString('vi-VN')}đ (tiền thừa ${excessVnd.toLocaleString('vi-VN')}đ).`)
                  : null,
              amountVnd: new Prisma.Decimal(totalReceived),
              actorId: payActor.id,
              actorName: payActor.displayName,
              channelLabel: vn(isCash ? 'Tiền mặt tại quầy' : 'Chuyển khoản ngân hàng'),
              evidenceCode: extRef ?? `PT-${ps.code.replace('-', '')}-${sc.roomCode.replace('.', '')}`,
              evidenceFileId: isCash ? ledgerDocFile.id : bankFile.id,
              evidenceFileName: isCash ? ledgerDocFile.fileName : bankFile.fileName,
              sourceInvoiceId: invoiceId,
              sourcePaymentId: paymentId,
              idempotencyKey: `payment:${paymentId}`,
              createdAt: vnDateTime(payDateIso, '14:20:00'),
            },
          });

          if (excessResolved && excessVnd > 0) {
            await db.cashLedgerEntry.create({
              data: {
                id: deterministicUuid(`ledger:excess-refund:${paymentId}`),
                tenantId,
                occurredAt: vnDateTime('2026-10-29', '16:00:00'),
                direction: 'out',
                category: vn('Hoàn tiền thừa thanh toán'),
                description: vn(`Hoàn tiền chuyển thừa hóa đơn ${invoiceNumber} phòng ${sc.roomCode}`),
                detail: vn('Đã chuyển khoản hoàn trả phần tiền dư cho cư dân đại diện.'),
                amountVnd: new Prisma.Decimal(excessVnd),
                actorId: adminUser.id,
                actorName: adminUser.displayName,
                channelLabel: vn('Chuyển khoản ngân hàng'),
                evidenceCode: `HT-${invoiceNumber}`,
                evidenceFileId: bankFile.id,
                evidenceFileName: bankFile.fileName,
                sourceInvoiceId: invoiceId,
                idempotencyKey: `excess-refund:${paymentId}`,
                createdAt: vnDateTime('2026-10-29', '16:00:00'),
              },
            });
          }
        }

        // Nhắc nợ cho các hóa đơn quá hạn
        if (scenario === 'unpaid_overdue' || scenario === 'partial_overdue') {
          await db.debtReminder.create({
            data: {
              id: deterministicUuid(`reminder:1:${invoiceId}`),
              tenantId,
              invoiceId,
              residentId: sc.primaryResident.residentId,
              channel: 'in_app',
              reason: vn(
                `Nhắc thanh toán công nợ hóa đơn ${invoiceNumber} phòng ${sc.roomCode} đã quá hạn thanh toán. Vui lòng hoàn tất chuyển khoản hoặc liên hệ Ban quản lý.`,
              ),
              sentById: manager1User.id,
              sentByName: manager1User.displayName,
              sentAt: vnDateTime('2026-12-03', '09:15:00'),
            },
          });

          if (ps.monthIndex === 10) {
            await db.debtReminder.create({
              data: {
                id: deterministicUuid(`reminder:2:${invoiceId}`),
                tenantId,
                invoiceId,
                residentId: sc.primaryResident.residentId,
                channel: 'email',
                reason: vn(
                  `Nhắc nợ lần 2 đối với hóa đơn ${invoiceNumber} kỳ 10/2026 phòng ${sc.roomCode}. Đề nghị cư dân tất toán trước ngày 15/12/2026.`,
                ),
                sentById: adminUser.id,
                sentByName: adminUser.displayName,
                sentAt: vnDateTime('2026-12-09', '10:00:00'),
              },
            });
          }
        }

        // Yêu cầu xác nhận chuyển khoản chờ duyệt (PaymentRequest pending) của cư dân cho kỳ T12
        if (scenario === 'dec_issued_pending_req') {
          await db.paymentRequest.create({
            data: {
              id: deterministicUuid(`payreq:${invoiceId}`),
              tenantId,
              invoiceId,
              amountVnd: new Prisma.Decimal(outstandingVnd),
              channel: 'bank_manual',
              externalReference: `NAPAS261210${sc.roomCode.replace('.', '')}`,
              evidenceFileId: bankFiles[0].id,
              status: 'pending',
              createdAt: vnDateTime('2026-12-10', '20:15:00'),
            },
          });
        }
      }
    }

    // Thêm 1 hóa đơn lịch sử đã void và phát hành lại (-R2) ở tháng 06/2026 cho P.105 để demo dấu vết kiểm toán bất biến ADR-011
    const p105Contract = seededContracts.find((c) => c.roomCode === 'P.105')!;
    const p06Id = periodIdByCode.get('2026-06')!;
    await db.invoice.create({
      data: {
        id: deterministicUuid('inv:void-sample:2026-06:P.105'),
        tenantId,
        invoiceNumber: 'INV-202606-P105-VOID1',
        billingPeriodId: p06Id,
        roomId: p105Contract.roomId,
        contractId: p105Contract.id,
        residentId: p105Contract.primaryResident.residentId,
        primaryPayerName: p105Contract.primaryResident.blueprint.fullName,
        issuedAt: vnDateTime('2026-06-25', '18:00:00'),
        dueOn: utcDate('2026-06-30'),
        currentTotalVnd: new Prisma.Decimal(5_400_000),
        priorDebtDisplayVnd: new Prisma.Decimal(0),
        paidVnd: new Prisma.Decimal(0),
        outstandingVnd: new Prisma.Decimal(0),
        version: 2,
        status: 'void',
        activeSlotKey: null,
        lines: {
          create: [
            {
              id: deterministicUuid('invline:void-sample:rent'),
              kind: 'rent',
              description: vn('Tiền thuê phòng P.105 (2026-06) — bản hủy trước khi chốt lại dịch vụ gửi xe'),
              quantity: new Prisma.Decimal(1),
              unitLabel: vn('tháng'),
              unitPriceVnd: new Prisma.Decimal(5_400_000),
              amountVnd: new Prisma.Decimal(5_400_000),
            },
          ],
        },
      },
    });

    // Bút toán chi vận hành tòa nhà cố định hàng tháng (T01..T12/2026) trên Sổ quỹ thu chi + 1 cặp bút toán bù trừ (adjustment) mẫu
    for (let m = 1; m <= 12; m++) {
      const mm = String(m).padStart(2, '0');
      const expenseDate = m === 12 ? '2026-12-06' : `2026-${mm}-06`;
      const utilityBillVnd = Math.round(
        (24_500_000 + (m >= 4 && m <= 7 ? 5_800_000 : 1_600_000) + (m % 3) * 750_000) / 10_000,
      ) * 10_000;

      await db.cashLedgerEntry.create({
        data: {
          id: deterministicUuid(`ledger:building-power:${mm}`),
          tenantId,
          occurredAt: vnDateTime(expenseDate, '10:30:00'),
          direction: 'out',
          category: vn('Điện nước tổng tòa nhà'),
          description: vn(`Thanh toán hóa đơn Điện lực & Cấp nước tổng tòa nhà kỳ Tháng ${mm}/2026`),
          detail: vn('Bao gồm điện chiếu sáng hành lang, thang máy, máy bơm tăng áp và đồng hồ tổng EVN/SAWACO.'),
          amountVnd: new Prisma.Decimal(utilityBillVnd),
          actorId: adminUser.id,
          actorName: adminUser.displayName,
          channelLabel: vn('Ủy nhiệm chi ngân hàng'),
          evidenceCode: `UNC-EVN-2026${mm}`,
          evidenceFileId: ledgerDocFile.id,
          evidenceFileName: ledgerDocFile.fileName,
          idempotencyKey: `building-utility:2026-${mm}`,
          createdAt: vnDateTime(expenseDate, '10:30:00'),
        },
      });

      const opsDate = m === 12 ? '2026-12-10' : `2026-${mm}-15`;
      await db.cashLedgerEntry.create({
        data: {
          id: deterministicUuid(`ledger:building-ops:${mm}`),
          tenantId,
          occurredAt: vnDateTime(opsDate, '11:00:00'),
          direction: 'out',
          category: vn('Vận hành & vệ sinh định kỳ'),
          description: vn(`Chi phí tạp vụ vệ sinh hành lang, thu gom rác & đường truyền cáp quang Tháng ${mm}/2026`),
          detail: vn('Hợp đồng dịch vụ vệ sinh định kỳ 3 buổi/tuần và gói kênh thuê riêng Viettel Leased Line.'),
          amountVnd: new Prisma.Decimal(9_800_000),
          actorId: adminUser.id,
          actorName: adminUser.displayName,
          channelLabel: vn('Chuyển khoản ngân hàng'),
          evidenceCode: `VH-BTR-2026${mm}`,
          evidenceFileId: ledgerDocFile.id,
          evidenceFileName: ledgerDocFile.fileName,
          idempotencyKey: `building-ops:2026-${mm}`,
          createdAt: vnDateTime(opsDate, '11:00:00'),
        },
      });

      if (m % 3 === 0) {
        const maintDate = m === 12 ? '2026-12-08' : `2026-${mm}-20`;
        await db.cashLedgerEntry.create({
          data: {
            id: deterministicUuid(`ledger:elevator-maint:${mm}`),
            tenantId,
            occurredAt: vnDateTime(maintDate, '15:30:00'),
            direction: 'out',
            category: vn('Bảo trì thang máy & PCCC'),
            description: vn(`Bảo trì định kỳ Quý ${m / 3}/2026 hệ thống thang máy Mitsubishi & tủ báo cháy trung tâm`),
            amountVnd: new Prisma.Decimal(4_500_000),
            actorId: adminUser.id,
            actorName: adminUser.displayName,
            channelLabel: vn('Chuyển khoản ngân hàng'),
            evidenceCode: `BT-TM-Q${m / 3}-2026`,
            evidenceFileId: ledgerDocFile.id,
            evidenceFileName: ledgerDocFile.fileName,
            idempotencyKey: `elevator-maint:2026-Q${m / 3}`,
            createdAt: vnDateTime(maintDate, '15:30:00'),
          },
        });
      }
    }

    // 1 bút toán thủ công + bút toán bù trừ một phần (append-only adjustment) để demo tính năng Sổ quỹ bất biến
    const rawManualEntryId = deterministicUuid('ledger:manual-supplies:2026-11');
    await db.cashLedgerEntry.create({
      data: {
        id: rawManualEntryId,
        tenantId,
        occurredAt: vnDateTime('2026-11-18', '09:45:00'),
        direction: 'out',
        category: vn('Mua vật tư dự phòng'),
        description: vn('Mua dự phòng 10 bóng đèn LED hành lang và vật tư khóa từ'),
        detail: vn('Nhập kho kỹ thuật tầng trệt (phiếu xuất kho cửa hàng điện dân dụng Quốc Cường).'),
        amountVnd: new Prisma.Decimal(2_500_000),
        actorId: adminUser.id,
        actorName: adminUser.displayName,
        channelLabel: vn('Tiền mặt tại quầy'),
        evidenceCode: 'VT-202611-01',
        evidenceFileId: ledgerDocFile.id,
        evidenceFileName: ledgerDocFile.fileName,
        idempotencyKey: 'manual-supplies:2026-11',
        createdAt: vnDateTime('2026-11-18', '09:45:00'),
      },
    });
    await db.cashLedgerEntry.create({
      data: {
        id: deterministicUuid('ledger:manual-supplies-offset:2026-11'),
        tenantId,
        occurredAt: vnDateTime('2026-11-19', '10:15:00'),
        direction: 'in',
        category: vn('Bù trừ bút toán sổ quỹ'),
        description: vn('Bù trừ hoàn trả 2 bộ vật tư khóa từ không đúng chủng loại'),
        detail: vn('Nhà cung cấp hoàn lại 500.000đ tiền mặt theo phiếu trả hàng ngày 19/11/2026.'),
        amountVnd: new Prisma.Decimal(500_000),
        actorId: adminUser.id,
        actorName: adminUser.displayName,
        channelLabel: vn('Tiền mặt tại quầy'),
        evidenceCode: 'BT-VT-202611-01',
        evidenceFileId: ledgerDocFile.id,
        evidenceFileName: ledgerDocFile.fileName,
        adjustedFromId: rawManualEntryId,
        idempotencyKey: 'manual-supplies-offset:2026-11',
        createdAt: vnDateTime('2026-11-19', '10:15:00'),
      },
    });

    console.log('8/9 Tạo Thông báo bảng tin, Hồ sơ đăng ký tạm trú CT01/ASM, Tin nhắn Chat phòng & Nhật ký Audit...');

    const noticeDocFile = getFile('notice_doc');
    const activeResidentContracts = seededContracts.filter((c) => c.status === 'active');
    const allActiveOccupancyResidents: Array<{
      residentId: string;
      userId: string;
      fullName: string;
      roomCode: string;
      floor: number;
    }> = [];
    for (const ac of activeResidentContracts) {
      allActiveOccupancyResidents.push({
        residentId: ac.primaryResident.residentId,
        userId: ac.primaryResident.userId,
        fullName: ac.primaryResident.blueprint.fullName,
        roomCode: ac.roomCode,
        floor: ac.floor,
      });
      for (const co of ac.coTenants) {
        allActiveOccupancyResidents.push({
          residentId: co.residentId,
          userId: co.userId,
          fullName: co.blueprint.fullName,
          roomCode: ac.roomCode,
          floor: ac.floor,
        });
      }
    }

    const noticesData = [
      {
        key: 'n1',
        title: 'Chào mừng năm mới 2026 & Lịch trực Ban quản lý dịp Tết Dương lịch',
        body: 'Ban quản lý Bình Thạnh Residence kính chúc Quý cư dân năm mới 2026 An Khang – Thịnh Vượng. Trong kỳ nghỉ Tết Dương lịch, quầy hỗ trợ kỹ thuật và bảo vệ tầng hầm vẫn trực 24/24 qua số hotline 0901 234 568.',
        importance: 'normal',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'published',
        revision: 1,
        publishedDate: '2026-01-02',
        readRatio: 0.92,
        withAttachment: false,
      },
      {
        key: 'n2',
        title: 'Lịch diễn tập PCCC định kỳ và kiểm tra đầu báo khói toàn tòa nhà Quý I/2026',
        body: 'Từ 09h00 đến 11h00 Chủ nhật ngày 15/03/2026, Ban quản lý phối hợp cùng Đội Cảnh sát PCCC & CNCH Quận Bình Thạnh tổ chức kiểm tra chuông báo cháy và bình chữa cháy tại cả 5 tầng. Kính mong Quý cư dân phối hợp và không hoang mang khi chuông thử nghiệm kêu.',
        importance: 'emergency',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'published',
        revision: 1,
        publishedDate: '2026-03-10',
        readRatio: 0.95,
        withAttachment: true,
      },
      {
        key: 'n3',
        title: 'Thông báo vệ sinh bể nước ngầm & tạm ngưng cấp nước 2 giờ trưa ngày 20/06/2026',
        body: 'Để đảm bảo chất lượng nguồn nước sinh hoạt mùa hè, tòa nhà tiến hành thau rửa bể chứa nước ngầm và bể mái từ 13h00 đến 15h00 ngày 20/06/2026. Quý cư dân vui lòng chủ động trữ nước sinh hoạt cần thiết trong khung giờ trên.',
        importance: 'emergency',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'published',
        revision: 2, // Đã cập nhật giờ hoàn thành sớm hơn
        publishedDate: '2026-06-17',
        readRatio: 0.88,
        withAttachment: false,
      },
      {
        key: 'n4',
        title: 'Nâng cấp hệ thống Wifi 6 băng tần kép cho khu vực Tầng 3 và Tầng 4',
        body: 'Kỹ thuật Viettel sẽ thay thế bộ phát Access Point chuẩn Wifi 6 mới tại hành lang Tầng 3 và Tầng 4 vào sáng ngày 14/09/2026. Tên mạng (SSID) và mật khẩu truy cập của từng phòng được giữ nguyên không thay đổi.',
        importance: 'normal',
        targetScope: 'floor',
        targetFilter: '3,4',
        status: 'published',
        revision: 1,
        publishedDate: '2026-09-12',
        readRatio: 0.85,
        withAttachment: false,
      },
      {
        key: 'n5',
        title: 'Hướng dẫn lịch chốt chỉ số điện nước & thanh toán hóa đơn Tháng 12/2026',
        body: 'Ban quản lý thông báo lịch ghi chỉ số đồng hồ điện, nước kỳ Tháng 12/2026 diễn ra từ ngày 08/12 đến ngày 25/12/2026. Quý cư dân có thể đối chiếu ảnh chụp mặt đồng hồ trực tiếp trên Cổng cư dân và gửi yêu cầu xác nhận chuyển khoản ngay trên ứng dụng.',
        importance: 'normal',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'published',
        revision: 1,
        publishedDate: '2026-12-07',
        readRatio: 0.64,
        withAttachment: true,
      },
      {
        key: 'n6',
        title: '[Thu hồi] Tạm ngưng thang máy chở khách để kiểm định tải trọng ngày 18/11/2026',
        body: 'Dự kiến tạm dừng thang máy khoảng 90 phút để đơn vị kiểm định đo tải trọng.',
        importance: 'normal',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'withdrawn',
        revision: 1,
        publishedDate: '2026-11-16',
        readRatio: 0.3,
        withAttachment: false,
      },
      {
        key: 'n7',
        title: 'Dự thảo kế hoạch trang trí sảnh Giáng sinh & lịch nghỉ Tết Nguyên đán 2027',
        body: 'Bản nháp thông báo lịch trực lễ cuối năm, quy định gửi xe qua đêm dịp lễ và đăng ký khách đến thăm dài ngày tại quầy bảo vệ.',
        importance: 'normal',
        targetScope: 'all_residents',
        targetFilter: null,
        status: 'draft',
        revision: 1,
        publishedDate: '2026-12-10',
        readRatio: 0,
        withAttachment: false,
      },
    ] as const;

    for (const nd of noticesData) {
      const noticeId = deterministicUuid(`notice:${nd.key}`);
      const isPublishedOrWithdrawn = nd.status !== 'draft';
      const scopedRecipients =
        nd.targetScope === 'floor'
          ? allActiveOccupancyResidents.filter((r) => r.floor === 3 || r.floor === 4)
          : allActiveOccupancyResidents;

      await db.notice.create({
        data: {
          id: noticeId,
          tenantId,
          title: vn(nd.title),
          body: vn(nd.body),
          importance: nd.importance,
          targetScope: nd.targetScope,
          targetFilter: nd.targetFilter,
          status: nd.status,
          revision: nd.revision,
          lockVersion: nd.revision,
          recipientSnapshotted: isPublishedOrWithdrawn,
          publishedById: adminUser.id,
          publishedByName: adminUser.displayName,
          createdAt: vnDateTime(nd.publishedDate, '08:30:00'),
          publishedAt: isPublishedOrWithdrawn ? vnDateTime(nd.publishedDate, '08:45:00') : null,
          visibleFrom: isPublishedOrWithdrawn ? vnDateTime(nd.publishedDate, '08:45:00') : null,
          expiresAt: null,
          withdrawnAt:
            nd.status === 'withdrawn' ? vnDateTime('2026-11-17', '09:00:00') : null,
          withdrawnById: nd.status === 'withdrawn' ? adminUser.id : null,
          withdrawnByName: nd.status === 'withdrawn' ? adminUser.displayName : null,
          withdrawalReason:
            nd.status === 'withdrawn'
              ? vn('Đơn vị kiểm định dời lịch sang khung giờ 23h30 đêm nên không ảnh hưởng việc đi lại của cư dân.')
              : null,
          ...(nd.withAttachment
            ? {
                attachments: {
                  create: {
                    id: deterministicUuid(`notice-att:${nd.key}`),
                    evidenceCode: `TB-${nd.key.toUpperCase()}-2026`,
                    fileName: noticeDocFile.fileName,
                    fileId: noticeDocFile.id,
                    byteSize: noticeDocFile.byteSize,
                  },
                },
              }
            : {}),
          ...(isPublishedOrWithdrawn
            ? {
                recipients: {
                  create: scopedRecipients.map((r) => ({
                    id: deterministicUuid(`notice-rec:${nd.key}:${r.residentId}`),
                    residentId: r.residentId,
                    userId: r.userId,
                    residentName: r.fullName,
                    roomCode: r.roomCode,
                    floor: r.floor,
                  })),
                },
              }
            : {}),
        },
      });

      if (nd.revision === 2) {
        await db.noticeRevision.createMany({
          data: [
            {
              id: deterministicUuid(`notice-rev:${nd.key}:1`),
              noticeId,
              version: 1,
              title: vn('Thông báo vệ sinh bể nước ngầm & tạm ngưng cấp nước chiều ngày 20/06/2026'),
              body: vn('Dự kiến tạm ngưng cấp nước từ 13h00 đến 16h30 ngày 20/06/2026 để vệ sinh bể nước ngầm.'),
              importance: nd.importance,
              targetScope: nd.targetScope,
              changeNote: vn('Bản phát hành lần đầu.'),
              actorId: adminUser.id,
              actorName: adminUser.displayName,
              occurredAt: vnDateTime(nd.publishedDate, '08:45:00'),
            },
            {
              id: deterministicUuid(`notice-rev:${nd.key}:2`),
              noticeId,
              version: 2,
              title: vn(nd.title),
              body: vn(nd.body),
              importance: nd.importance,
              targetScope: nd.targetScope,
              changeNote: vn('Cập nhật rút ngắn thời gian tạm ngưng cấp nước chỉ còn 2 giờ (13h00 – 15h00).'),
              actorId: adminUser.id,
              actorName: adminUser.displayName,
              occurredAt: vnDateTime(nd.publishedDate, '11:10:00'),
            },
          ],
        });
      }

      if (isPublishedOrWithdrawn && nd.readRatio > 0) {
        const readCount = Math.floor(scopedRecipients.length * nd.readRatio);
        for (let rIdx = 0; rIdx < readCount; rIdx++) {
          const rec = scopedRecipients[rIdx]!;
          await db.noticeRead.create({
            data: {
              id: deterministicUuid(`notice-read:${nd.key}:${rec.userId}`),
              noticeId,
              userId: rec.userId,
              readRevision: nd.revision,
              readAt: vnDateTime(nd.publishedDate, '19:30:00'),
            },
          });
        }
      }
    }

    // Đăng ký tạm trú (ResidenceRegistration) cho 48 cư dân có/đã từng có hợp đồng (36 đã đăng ký, 4 đã thông báo lưu trú, 4 chưa đăng ký để hiện cảnh báo cần xử lý, 4 đã xóa đăng ký khi trả phòng)
    for (let idx = 0; idx < 44; idx++) {
      const res = createdResidents[idx]!;
      const activeContract = activeResidentContracts.find(
        (c) =>
          c.primaryResident.residentId === res.residentId ||
          c.coTenants.some((co) => co.residentId === res.residentId),
      )!;

      let status: 'registered' | 'notified' | 'unregistered' = 'registered';
      let registrationType: 'temporary_residence' | 'stay_notification' = 'temporary_residence';
      let registeredOn: Date | null = utcDate(activeContract.startsOn);
      let expiresOn: Date | null = utcDate('2027-12-31');
      let declarationCode: string | null = `HS-TT-2026-${String(idx + 1).padStart(4, '0')}`;
      let note: string | null = vn('Đã tiếp nhận và phê duyệt hồ sơ đăng ký tạm trú trên Cổng dịch vụ công Bộ Công an.');

      if (idx === 14 || idx === 28) {
        // Sắp hết hạn tạm trú trong 15–20 ngày tới để demo cảnh báo expiring_soon!
        expiresOn = utcDate('2026-12-26');
        note = vn('Sắp đến hạn gia hạn tạm trú, cần nhắc cư dân ký tờ khai CT01 gia hạn.');
      } else if (idx >= 36 && idx <= 39) {
        status = 'notified';
        registrationType = 'stay_notification';
        registeredOn = utcDate('2026-11-28');
        expiresOn = utcDate('2027-02-28');
        declarationCode = `TB-LT-2026-${String(idx + 1).padStart(4, '0')}`;
        note = vn('Đã gửi thông báo lưu trú qua phần mềm ASM, đang chờ bổ sung hợp đồng lao động để đăng ký tạm trú dài hạn.');
      } else if (idx >= 40 && idx <= 43) {
        status = 'unregistered';
        registeredOn = null;
        expiresOn = null;
        declarationCode = null;
        note = vn('Cư dân chưa hoàn tất ảnh chụp mặt sau CCCD gắn chip để nộp hồ sơ CT01.');
      }

      await db.residenceRegistration.create({
        data: {
          id: deterministicUuid(`res-reg:${res.residentId}`),
          tenantId,
          residentId: res.residentId,
          registrationType,
          status,
          registeredOn,
          expiresOn,
          declarationCode,
          policeAuthority: vn('Công an Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh'),
          reason: res.blueprint.hometownReason,
          note,
          updatedById: adminUser.id,
          updatedByName: adminUser.displayName,
        },
      });
    }

    for (let idx = 46; idx < 50; idx++) {
      const res = createdResidents[idx]!;
      const termContract = seededContracts.find(
        (c) => c.primaryResident.residentId === res.residentId && c.status === 'terminated',
      )!;
      await db.residenceRegistration.create({
        data: {
          id: deterministicUuid(`res-reg:departed:${res.residentId}`),
          tenantId,
          residentId: res.residentId,
          registrationType: 'temporary_residence',
          status: 'deregistered',
          registeredOn: utcDate(termContract.startsOn),
          expiresOn: utcDate(termContract.endsOn),
          declarationCode: `HS-TT-2026-00${idx + 1}`,
          policeAuthority: vn('Công an Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh'),
          reason: res.blueprint.hometownReason,
          note: vn(`Đã cập nhật xóa đăng ký tạm trú sau khi cư dân quyết toán trả phòng ${termContract.roomCode}.`),
          updatedById: adminUser.id,
          updatedByName: adminUser.displayName,
        },
      });
    }

    // Tin nhắn Chat trực tuyến (RoomChatMessage) cho 6 phòng tiêu biểu để mở RoomChatWidget thấy hội thoại tiếng Việt tự nhiên ngay
    const chatConversations = [
      {
        roomCode: 'P.101',
        messages: [
          {
            from: 'resident' as const,
            at: '2026-12-08T19:12:00+07:00',
            text: 'Chào anh Hoàng, em vừa thấy thông báo hóa đơn tháng 12 phòng P.101. Sáng mai em chuyển khoản qua Vietcombank nhé ạ!',
          },
          {
            from: 'admin' as const,
            at: '2026-12-08T19:16:00+07:00',
            text: 'Chào Tuấn nhé, khi chuyển khoản em ghi mã phòng P.101 trong nội dung để chị Hà đối soát nhanh nha.',
          },
          {
            from: 'resident' as const,
            at: '2026-12-09T14:15:00+07:00',
            text: 'Dạ em đã chuyển khoản đủ rồi anh, hóa đơn trên app cũng cập nhật Đã thanh toán luôn rồi. Cảm ơn BQL!',
          },
        ],
      },
      {
        roomCode: 'P.103',
        messages: [
          {
            from: 'resident' as const,
            at: '2026-12-10T20:16:00+07:00',
            text: 'Chị Hà ơi, phòng P.103 tụi em vừa chuyển khoản tiền phòng kỳ 12/2026 và đính kèm ảnh biên lai trên app rồi ạ.',
          },
          {
            from: 'manager1' as const,
            at: '2026-12-10T20:25:00+07:00',
            text: 'Chị đã thấy yêu cầu xác nhận thanh toán của phòng P.103 trên hệ thống rồi, để chị kiểm tra sao kê và duyệt ngay nhé!',
          },
        ],
      },
      {
        roomCode: 'P.203',
        messages: [
          {
            from: 'resident' as const,
            at: '2026-12-10T20:10:00+07:00',
            text: 'Ban quản lý cho em hỏi thứ Bảy tuần này bạn em ghé chơi gửi thêm 1 xe máy dưới hầm đến 22h có cần đăng ký trước không ạ?',
          },
          {
            from: 'manager1' as const,
            at: '2026-12-10T20:14:00+07:00',
            text: 'Khách ghé thăm trong ngày trước 22h30 chỉ cần lấy thẻ khách ở chốt bảo vệ tầng hầm là được nhé, hoàn toàn miễn phí nha em.',
          },
        ],
      },
      {
        roomCode: 'P.303',
        messages: [
          {
            from: 'manager2' as const,
            at: '2026-12-04T16:30:00+07:00',
            text: 'Anh Bảo đã gửi remote máy lạnh Daikin mới ở phòng P.303 rồi. Tối về em bật thử rồi bấm nghiệm thu trên mục Sự cố giúp anh nhé.',
          },
          {
            from: 'resident' as const,
            at: '2026-12-04T18:45:00+07:00',
            text: 'Dạ vâng anh Bảo, remote bấm nhạy lắm ạ, để em vào xác nhận nghiệm thu trên app.',
          },
        ],
      },
    ];

    for (const conv of chatConversations) {
      const contract = activeResidentContracts.find((c) => c.roomCode === conv.roomCode)!;
      for (let mIdx = 0; mIdx < conv.messages.length; mIdx++) {
        const msg = conv.messages[mIdx]!;
        const senderId =
          msg.from === 'admin'
            ? adminUser.id
            : msg.from === 'manager1'
              ? manager1User.id
              : msg.from === 'manager2'
                ? manager2User.id
                : contract.primaryResident.userId;

        await db.roomChatMessage.create({
          data: {
            id: deterministicUuid(`chat:${conv.roomCode}:${mIdx}`),
            tenantId,
            roomId: contract.roomId,
            senderUserId: senderId,
            text: vn(msg.text),
            createdAt: new Date(msg.at),
          },
        });
      }
    }

    // Nhật ký kiểm toán (AuditEvent) trải đều các tháng năm 2026 để tab Nhật ký hệ thống trên Báo cáo quản trị hiển thị đầy đủ
    const sampleAuditEvents = [
      { action: 'settings.organization.updated', targetId: org.id, actorId: adminUser.id, at: '2026-01-01T08:30:00+07:00' },
      { action: 'staff.invited', targetId: manager1User.id, actorId: adminUser.id, at: '2026-01-01T08:40:00+07:00' },
      { action: 'staff.invited', targetId: manager2User.id, actorId: adminUser.id, at: '2026-01-02T08:45:00+07:00' },
      { action: 'pricing.tariff.created', targetId: deterministicUuid('tariff:electricity:2026'), actorId: adminUser.id, at: '2026-01-02T09:10:00+07:00' },
      { action: 'contract.created', targetId: activeResidentContracts[0]!.id, actorId: adminUser.id, at: '2026-01-03T10:00:00+07:00' },
      { action: 'billing.batch.issued', targetId: periodIdByCode.get('2026-10')!, actorId: adminUser.id, at: '2026-10-26T10:05:00+07:00' },
      { action: 'billing.batch.issued', targetId: periodIdByCode.get('2026-11')!, actorId: adminUser.id, at: '2026-11-26T10:05:00+07:00' },
      { action: 'notice.published', targetId: deterministicUuid('notice:n5'), actorId: adminUser.id, at: '2026-12-07T08:45:00+07:00' },
      { action: 'room.reservation.created', targetId: deterministicUuid('hold:P.207'), actorId: adminUser.id, at: '2026-12-09T10:20:00+07:00' },
      { action: 'room.reservation.created', targetId: deterministicUuid('hold:P.407'), actorId: adminUser.id, at: '2026-12-10T14:45:00+07:00' },
    ];

    for (let aIdx = 0; aIdx < sampleAuditEvents.length; aIdx++) {
      const ev = sampleAuditEvents[aIdx]!;
      await db.auditEvent.create({
        data: {
          id: deterministicUuid(`audit:${aIdx}`),
          tenantId,
          actorId: ev.actorId,
          action: ev.action,
          targetId: ev.targetId,
          createdAt: new Date(ev.at),
        },
      });
    }

    console.log('9/9 Kiểm chứng hậu kỳ tiếng Việt UTF-8 trực tiếp từ MySQL...');
    const verifyOrg = await db.organization.findUniqueOrThrow({ where: { id: tenantId } });
    const verifyUsers = await db.user.findMany({ select: { displayName: true } });
    const verifyNotices = await db.notice.findMany({ select: { title: true, body: true } });
    const verifyTickets = await db.ticket.findMany({ select: { title: true, description: true } });

    const checkSamples = [
      verifyOrg.name,
      verifyOrg.address,
      ...verifyUsers.map((u) => u.displayName),
      ...verifyNotices.map((n) => `${n.title} ${n.body}`),
      ...verifyTickets.map((t) => `${t.title} ${t.description}`),
    ];

    for (const text of checkSamples) {
      if (text.includes('???') || text.includes('\uFFFD')) {
        throw new Error(`Phát hiện lỗi mã hóa ký tự tiếng Việt trong chuỗi: "${text.slice(0, 80)}"`);
      }
    }

    if (verifyOrg.name !== vn('Căn hộ dịch vụ Bình Thạnh Residence')) {
      throw new Error(`Sai lệch dấu tiếng Việt khi đọc lại tên cơ sở: "${verifyOrg.name}"`);
    }

    const ledgerCount = await db.cashLedgerEntry.count({ where: { tenantId } });
    const storageUsed = Array.from(filesMap.values())[0]?.storageProvider ?? 'local';

    console.log('\n====================================================================');
    console.log('HOÀN TẤT NẠP DỮ LIỆU DEMO NĂM 2026 (01/01/2026 -> 11/12/2026)');
    console.log('====================================================================');
    console.log(`- Cơ sở           : ${verifyOrg.name}`);
    console.log(`- Địa chỉ         : ${verifyOrg.address}`);
    console.log(`- Sơ đồ phòng     : 5 tầng × 8 phòng = 40 phòng (32 đang ở, 4 trống, 2 giữ cọc, 2 bảo trì)`);
    console.log(`- Cư dân          : 50 cư dân (44 đang ở có đơn + ở ghép, 2 đang đặt cọc, 4 đã quyết toán trả phòng)`);
    console.log(`- Kỳ hóa đơn      : 12 kỳ (T01–T11 đã chốt, T12 đang mở có sẵn 6 phòng chờ phát hành lô)`);
    console.log(`- Chỉ số điện nước: ${totalMeterReadingsCreated} bản ghi liên hoàn + ảnh đồng hồ (${storageUsed.toUpperCase()})`);
    console.log(`- Hóa đơn & Thu   : ${totalInvoicesCreated} hóa đơn · ${totalPaymentsCreated} giao dịch thu · 3 yêu cầu chờ duyệt`);
    console.log(`- Sổ quỹ thu chi  : ${ledgerCount} bút toán đối ứng toàn năm 2026`);
    console.log(`- Kiểm tra UTF-8  : ĐẠT 100% (utf8mb4_unicode_ci, không có lỗi ??? hay vỡ dấu)`);
    const p101Email = activeResidentContracts.find((c) => c.roomCode === 'P.101')!.primaryResident.blueprint.email;
    const p103Email = activeResidentContracts.find((c) => c.roomCode === 'P.103')!.primaryResident.blueprint.email;
    const p205Email = activeResidentContracts.find((c) => c.roomCode === 'P.205')!.primaryResident.blueprint.email;
    const p303Email = activeResidentContracts.find((c) => c.roomCode === 'P.303')!.primaryResident.blueprint.email;

    console.log('--------------------------------------------------------------------');
    console.log('TÀI KHOẢN ĐĂNG NHẬP DEMO (Mật khẩu chung: ' + demoPassword + ')');
    console.log('  1. Admin (Chủ nhà)  : admin@hkdn.vn');
    console.log('  2. Manager (Quản lý): manager1@hkdn.vn | manager2@hkdn.vn');
    console.log('  3. Cư dân (50 TK)   : cudan01@hkdn.vn  ->  cudan50@hkdn.vn');
    console.log(`     - ${p101Email} (P.101 - đã thanh toán đủ kỳ T12, có lịch sử chat)`);
    console.log(`     - ${p103Email} (P.103 - ở ghép, vừa gửi yêu cầu duyệt chuyển khoản T12)`);
    console.log(`     - ${p205Email} (P.205 - có hóa đơn quá hạn & lịch sử nhắc nợ)`);
    console.log(`     - ${p303Email} (P.303 - có sự cố chờ cư dân bấm nghiệm thu)`);
    console.log('====================================================================\n');
  } finally {
    await db.$disconnect();
  }
}

runSeedDemo2026().catch((error) => {
  console.error('[seed-demo-2026] Lỗi khi khởi tạo dữ liệu demo:', error);
  process.exitCode = 1;
});
