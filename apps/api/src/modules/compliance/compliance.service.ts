import type { PrismaClient } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import {
  getDefaultObjectStorage,
  type ObjectStorageAdapter,
} from '../../infrastructure/storage/r2-storage.js';
import { day, iso } from '../../portal/context.js';
import { maskNationalId, unsealIdentity } from '../../portal/security.js';
import {
  evaluateResidentCompliance,
  REGISTRATION_STATUS_LABELS,
  type ComplianceAlertKind,
} from './compliance.domain.js';
import type {
  CreateResidenceExportInput,
  ExportTemplateVersion,
  RegistrationStatus,
  RegistrationType,
} from './compliance.schemas.js';
import {
  buildResidencyWorkbookBuffer,
  type ResidencyExportRow,
} from './compliance.xlsx.js';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface ComplianceResidentRecord {
  residentId: string;
  displayName: string;
  email: string;
  phone: string | null;
  residentStatus: string;
  maskedNationalId: string;
  hasActiveStay: boolean;
  isPrimaryPayer: boolean;
  contractId: string | null;
  contractNumber: string | null;
  contractStatus: string | null;
  roomId: string | null;
  roomCode: string | null;
  floor: number | null;
  startsOn: string | null;
  endsOn: string | null;
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn: string | null;
  expiresOn: string | null;
  declarationCode: string | null;
  policeAuthority: string | null;
  reason: string | null;
  note: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
  daysSinceMoveIn: number | null;
  daysUntilExpiry: number | null;
  plannedStayDays: number | null;
  alertKind: ComplianceAlertKind;
  alertLabel: string;
  needsAction: boolean;
}

interface RawResidentStay {
  residentId: string;
  displayName: string;
  email: string;
  phone: string | null;
  residentStatus: string;
  nationalIdEncrypted: string;
  hasActiveStay: boolean;
  isPrimaryPayer: boolean;
  contractId: string | null;
  contractStatus: string | null;
  roomId: string | null;
  roomCode: string | null;
  floor: number | null;
  startsOn: Date | null;
  endsOn: Date | null;
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn: Date | null;
  expiresOn: Date | null;
  declarationCode: string | null;
  policeAuthority: string | null;
  reason: string | null;
  note: string | null;
  updatedAt: Date | null;
  updatedByName: string | null;
}

function safeUnseal(encrypted: string, secret: string): string {
  try {
    return unsealIdentity(encrypted, secret);
  } catch {
    return '';
  }
}

function normalizeStatus(value: string | null | undefined): RegistrationStatus {
  if (
    value === 'unregistered' ||
    value === 'notified' ||
    value === 'registered' ||
    value === 'deregistered'
  ) {
    return value;
  }
  return 'unregistered';
}

function normalizeType(value: string | null | undefined): RegistrationType {
  if (value === 'temporary_residence' || value === 'stay_notification') {
    return value;
  }
  return 'temporary_residence';
}

export async function loadTenantResidentStays(
  db: PrismaClient,
  tenantId: string,
): Promise<RawResidentStay[]> {
  const residents = await db.resident.findMany({
    where: { tenantId },
    include: {
      user: { select: { displayName: true, email: true, phone: true } },
      residenceRegistration: true,
      contracts: {
        include: { room: { select: { id: true, code: true, floor: true } } },
        orderBy: [{ startsOn: 'desc' }],
      },
      contractParticipants: {
        include: {
          contract: {
            include: { room: { select: { id: true, code: true, floor: true } } },
          },
        },
        orderBy: [{ joinedOn: 'desc' }],
      },
    },
    orderBy: [{ user: { displayName: 'asc' } }],
  });

  return residents.map((r) => {
    const activeParticipant = r.contractParticipants.find(
      (p) => p.leftOn === null && p.contract.status === 'active',
    );
    const activePrimary = r.contracts.find((c) => c.status === 'active');

    let hasActiveStay = false;
    let isPrimaryPayer = true;
    let contractId: string | null = null;
    let contractStatus: string | null = null;
    let roomId: string | null = null;
    let roomCode: string | null = null;
    let floor: number | null = null;
    let startsOn: Date | null = null;
    let endsOn: Date | null = null;

    if (activeParticipant) {
      hasActiveStay = true;
      isPrimaryPayer = activeParticipant.isPrimaryPayer;
      contractId = activeParticipant.contractId;
      contractStatus = activeParticipant.contract.status;
      roomId = activeParticipant.contract.roomId;
      roomCode = activeParticipant.contract.room.code;
      floor = activeParticipant.contract.room.floor;
      startsOn = activeParticipant.joinedOn;
      endsOn = activeParticipant.contract.endsOn;
    } else if (activePrimary) {
      hasActiveStay = true;
      isPrimaryPayer = true;
      contractId = activePrimary.id;
      contractStatus = activePrimary.status;
      roomId = activePrimary.roomId;
      roomCode = activePrimary.room.code;
      floor = activePrimary.room.floor;
      startsOn = activePrimary.startsOn;
      endsOn = activePrimary.endsOn;
    } else {
      const latestParticipant = r.contractParticipants[0];
      const latestPrimary = r.contracts[0];
      if (latestParticipant) {
        isPrimaryPayer = latestParticipant.isPrimaryPayer;
        contractId = latestParticipant.contractId;
        contractStatus = latestParticipant.contract.status;
        roomId = latestParticipant.contract.roomId;
        roomCode = latestParticipant.contract.room.code;
        floor = latestParticipant.contract.room.floor;
        startsOn = latestParticipant.joinedOn;
        endsOn = latestParticipant.leftOn ?? latestParticipant.contract.endsOn;
      } else if (latestPrimary) {
        contractId = latestPrimary.id;
        contractStatus = latestPrimary.status;
        roomId = latestPrimary.roomId;
        roomCode = latestPrimary.room.code;
        floor = latestPrimary.room.floor;
        startsOn = latestPrimary.startsOn;
        endsOn = latestPrimary.endsOn;
      }
    }

    const reg = r.residenceRegistration;
    return {
      residentId: r.id,
      displayName: r.user.displayName,
      email: r.user.email,
      phone: r.user.phone,
      residentStatus: r.status,
      nationalIdEncrypted: r.nationalIdEncrypted,
      hasActiveStay,
      isPrimaryPayer,
      contractId,
      contractStatus,
      roomId,
      roomCode,
      floor,
      startsOn,
      endsOn,
      registrationType: normalizeType(reg?.registrationType),
      status: normalizeStatus(reg?.status),
      registeredOn: reg?.registeredOn ?? null,
      expiresOn: reg?.expiresOn ?? null,
      declarationCode: reg?.declarationCode ?? null,
      policeAuthority: reg?.policeAuthority ?? null,
      reason: reg?.reason ?? null,
      note: reg?.note ?? null,
      updatedAt: reg?.updatedAt ?? null,
      updatedByName: reg?.updatedByName ?? null,
    };
  });
}

export function buildComplianceResidentRecord(
  raw: RawResidentStay,
  identitySecret: string,
  today: Date = day(),
): ComplianceResidentRecord {
  const plainId = safeUnseal(raw.nationalIdEncrypted, identitySecret);
  const evaluation = evaluateResidentCompliance({
    hasActiveStay: raw.hasActiveStay,
    startsOn: raw.startsOn,
    endsOn: raw.endsOn,
    status: raw.status,
    registrationType: raw.registrationType,
    expiresOn: raw.expiresOn,
    today,
  });

  return {
    residentId: raw.residentId,
    displayName: raw.displayName,
    email: raw.email,
    phone: raw.phone,
    residentStatus: raw.residentStatus,
    maskedNationalId: plainId ? maskNationalId(plainId) : '••••••••',
    hasActiveStay: raw.hasActiveStay,
    isPrimaryPayer: raw.isPrimaryPayer,
    contractId: raw.contractId,
    contractNumber: raw.contractId ? `HD-${raw.contractId.slice(0, 8).toUpperCase()}` : null,
    contractStatus: raw.contractStatus,
    roomId: raw.roomId,
    roomCode: raw.roomCode,
    floor: raw.floor,
    startsOn: iso(raw.startsOn),
    endsOn: iso(raw.endsOn),
    registrationType: raw.registrationType,
    status: raw.status,
    registeredOn: iso(raw.registeredOn),
    expiresOn: iso(raw.expiresOn),
    declarationCode: raw.declarationCode,
    policeAuthority: raw.policeAuthority,
    reason: raw.reason,
    note: raw.note,
    updatedAt: raw.updatedAt ? raw.updatedAt.toISOString() : null,
    updatedByName: raw.updatedByName,
    daysSinceMoveIn: evaluation.daysSinceMoveIn,
    daysUntilExpiry: evaluation.daysUntilExpiry,
    plannedStayDays: evaluation.plannedStayDays,
    alertKind: evaluation.alertKind,
    alertLabel: evaluation.alertLabel,
    needsAction: evaluation.needsAction,
  };
}

export interface ExecuteResidencyExportOptions {
  identitySecret?: string | undefined;
  storage?: ObjectStorageAdapter | undefined;
}

function buildFilterSummary(filters: Partial<CreateResidenceExportInput>): string {
  const parts: string[] = [];
  if (filters.from) parts.push(`Từ ${filters.from}`);
  if (filters.to) parts.push(`đến ${filters.to}`);
  if (filters.floor !== undefined) parts.push(`Tầng ${filters.floor}`);
  if (filters.status) parts.push(`Trạng thái: ${REGISTRATION_STATUS_LABELS[filters.status]}`);
  if (filters.includeDeparted) parts.push('Gồm cả cư dân đã rời đi');
  return parts.length > 0 ? parts.join(' · ') : 'Tất cả cư dân đang cư trú';
}

export async function executeResidencyExportJob(
  db: PrismaClient,
  tenantId: string,
  payload: Record<string, unknown>,
  options: ExecuteResidencyExportOptions = {},
): Promise<void> {
  const exportJobId = typeof payload.exportJobId === 'string' ? payload.exportJobId : null;
  if (!exportJobId) {
    throw new Error('Thiếu exportJobId trong payload của tác vụ residency_export.');
  }

  const secret = options.identitySecret || process.env.APP_SECRET || '';
  if (!secret) {
    throw new Error('Thiếu cấu hình khóa giải mã CCCD (APP_SECRET) cho tác vụ xuất cư trú.');
  }

  const job = await db.residenceExportJob.findFirst({
    where: { id: exportJobId, tenantId },
    include: { tenant: { select: { name: true, address: true } } },
  });
  if (!job) {
    throw new Error(`Không tìm thấy lệnh xuất cư trú ${exportJobId}.`);
  }
  if (job.status === 'completed' && job.fileId) {
    return;
  }

  await db.residenceExportJob.update({
    where: { id: job.id },
    data: { status: 'processing', errorMessage: null },
  });

  try {
    let filters: Partial<CreateResidenceExportInput> = {};
    try {
      const parsed = JSON.parse(job.filtersJson) as unknown;
      if (parsed && typeof parsed === 'object') {
        filters = parsed as Partial<CreateResidenceExportInput>;
      }
    } catch {
      filters = {};
    }

    const stays = await loadTenantResidentStays(db, tenantId);
    const filtered = stays.filter((item) => {
      if (!filters.includeDeparted && !item.hasActiveStay) {
        return false;
      }
      if (filters.floor !== undefined && item.floor !== filters.floor) {
        return false;
      }
      if (filters.roomId && item.roomId !== filters.roomId) {
        return false;
      }
      if (filters.status && item.status !== filters.status) {
        return false;
      }
      const startIso = iso(item.startsOn);
      if (filters.from && (!startIso || startIso < filters.from)) {
        return false;
      }
      if (filters.to && (!startIso || startIso > filters.to)) {
        return false;
      }
      return true;
    });

    const rows: ResidencyExportRow[] = filtered.map((item) => ({
      displayName: item.displayName,
      nationalId: safeUnseal(item.nationalIdEncrypted, secret),
      phone: item.phone,
      email: item.email,
      roomCode: item.roomCode,
      floor: item.floor,
      startsOn: iso(item.startsOn),
      endsOn: iso(item.endsOn),
      registrationType: item.registrationType,
      status: item.status,
      registeredOn: iso(item.registeredOn),
      expiresOn: iso(item.expiresOn),
      declarationCode: item.declarationCode,
      policeAuthority: item.policeAuthority,
      reason: item.reason,
      note: item.note,
    }));

    const now = new Date();
    const templateVersion: ExportTemplateVersion =
      job.templateVersion === 'ct01_summary_v1' ? 'ct01_summary_v1' : 'asm_v1';

    const buffer = await buildResidencyWorkbookBuffer({
      facilityName: job.tenant.name,
      facilityAddress: job.tenant.address,
      templateVersion,
      exportedByName: job.requestedByName,
      exportedAt: now,
      filterSummary: buildFilterSummary(filters),
      rows,
    });

    const checksumSha256 = createHash('sha256').update(buffer).digest('hex');
    const storage = options.storage ?? getDefaultObjectStorage();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const prefix = templateVersion === 'asm_v1' ? 'khai-bao-luu-tru-asm' : 'tong-hop-tam-tru';
    const fileName = `${prefix}-${yyyy}${mm}${dd}-${job.id.slice(0, 8)}.xlsx`;
    const baseKey = `hkdn/${tenantId}/residency_export/${yyyy}/${mm}/${randomUUID()}.xlsx`;
    const objectKey = storage.provider === 'local' ? `local/${baseKey}` : baseKey;

    await storage.putObject({
      key: objectKey,
      body: buffer,
      contentType: XLSX_MIME,
      metadata: {
        purpose: 'residency_export',
        sha256: checksumSha256,
        exportJobId: job.id,
      },
    });

    await db.$transaction(async (tx) => {
      const fileRecord = await tx.fileObject.create({
        data: {
          tenantId,
          uploadedById: job.requestedById,
          purpose: 'residency_export',
          storageProvider: storage.provider,
          bucket: storage.bucket,
          objectKey,
          fileName,
          mimeType: XLSX_MIME,
          mediaKind: 'spreadsheet',
          byteSize: buffer.length,
          checksumSha256,
          status: 'available',
        },
      });

      await tx.residenceExportJob.update({
        where: { id: job.id },
        data: {
          status: 'completed',
          rowCount: rows.length,
          fileId: fileRecord.id,
          completedAt: now,
          errorMessage: null,
        },
      });
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Không thể tạo tệp xuất khai báo tạm trú.';
    await db.residenceExportJob.update({
      where: { id: job.id },
      data: {
        status: 'failed',
        errorMessage: message.slice(0, 500),
      },
    });
    throw error;
  }
}
