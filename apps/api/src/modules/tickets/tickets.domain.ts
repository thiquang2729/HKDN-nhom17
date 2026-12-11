export const TICKET_STATUSES = [
  'new',
  'assigned',
  'in_progress',
  'awaiting_acceptance',
  'reopened',
  'completed',
  'cancelled',
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const OPERATOR_TARGET_STATUSES = [
  'new',
  'assigned',
  'in_progress',
  'awaiting_acceptance',
  'cancelled',
] as const;

export type OperatorTargetStatus = (typeof OPERATOR_TARGET_STATUSES)[number];

export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_COST_ALLOCATIONS = ['none', 'expense', 'surcharge'] as const;
export type TicketCostAllocation = (typeof TICKET_COST_ALLOCATIONS)[number];

export const TICKET_SURCHARGE_STATUSES = ['none', 'unbilled', 'billed'] as const;
export type TicketSurchargeStatus = (typeof TICKET_SURCHARGE_STATUSES)[number];

export const TICKET_MEDIA_LIMITS = {
  maxImages: 5,
  maxVideos: 1,
  maxVideoDurationSeconds: 30,
  maxImageBytes: 5 * 1024 * 1024,
  maxVideoBytes: 15 * 1024 * 1024,
  maxImageDataUrlChars: 7_000_000,
  maxVideoDataUrlChars: 20_500_000,
} as const;

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

const ELIGIBLE_OCCUPANCY_STATUSES = new Set(['active', 'expiring', 'expired', 'settling']);

export function isEligibleOccupancyContractStatus(status: string): boolean {
  return ELIGIBLE_OCCUPANCY_STATUSES.has(status);
}

export function buildTicketEtag(id: string, version: number): string {
  return `W/"ticket-${id}-v${version}"`;
}

export function parseIfMatchVersion(
  ifMatchHeader: string | undefined,
  ticketId: string,
): number | null {
  if (!ifMatchHeader) return null;
  const trimmed = ifMatchHeader.trim();
  if (!trimmed || trimmed === '*') return null;

  const exactPattern = new RegExp(`^(?:W/)?"?ticket-${ticketId}-v(\\d+)"?$`);
  const exactMatch = trimmed.match(exactPattern);
  if (exactMatch?.[1]) {
    return Number.parseInt(exactMatch[1], 10);
  }

  const genericMatch = trimmed.match(/^(?:W\/)?"?v?(\d+)"?$/);
  if (genericMatch?.[1]) {
    return Number.parseInt(genericMatch[1], 10);
  }

  return Number.NaN;
}

export function checkTicketVersionMatch(input: {
  currentVersion: number;
  expectedVersion?: number | undefined;
  ifMatchHeader?: string | undefined;
  ticketId: string;
}): { ok: true } | { ok: false; status: 409 | 412; message: string } {
  if (input.ifMatchHeader !== undefined && input.ifMatchHeader.trim() !== '') {
    const parsed = parseIfMatchVersion(input.ifMatchHeader, input.ticketId);
    if (parsed !== null) {
      if (Number.isNaN(parsed) || parsed !== input.currentVersion) {
        return {
          ok: false,
          status: 412,
          message:
            'Phiên bản yêu cầu sửa chữa đã thay đổi (If-Match không khớp). Vui lòng tải lại dữ liệu mới nhất.',
        };
      }
    }
  }

  if (
    input.expectedVersion !== undefined &&
    input.expectedVersion !== input.currentVersion
  ) {
    return {
      ok: false,
      status: 409,
      message:
        'Yêu cầu sửa chữa đã được cập nhật bởi thao tác khác. Vui lòng tải lại trước khi lưu.',
    };
  }

  return { ok: true };
}

const ALLOWED_OPERATOR_TRANSITIONS: Record<TicketStatus, readonly OperatorTargetStatus[]> = {
  new: ['new', 'assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  reopened: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  assigned: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  in_progress: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  awaiting_acceptance: ['in_progress', 'awaiting_acceptance', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function isTerminalTicketStatus(status: string): boolean {
  return status === 'completed' || status === 'cancelled';
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: 'Mới tiếp nhận',
  assigned: 'Đã phân công',
  in_progress: 'Đang xử lý',
  awaiting_acceptance: 'Chờ nghiệm thu',
  reopened: 'Xử lý lại',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};

export const TICKET_COST_ALLOCATION_LABELS: Record<TicketCostAllocation, string> = {
  none: 'Không phát sinh',
  expense: 'Chi tòa nhà',
  surcharge: 'Phụ thu cư dân',
};

export function formatTicketStatusLabel(status: string): string {
  return TICKET_STATUS_LABELS[status as TicketStatus] ?? status;
}

export function formatTicketCostAllocationLabel(allocation: string): string {
  return TICKET_COST_ALLOCATION_LABELS[allocation as TicketCostAllocation] ?? allocation;
}

export function canOperatorTransition(
  fromStatus: TicketStatus,
  toStatus: string,
): { ok: true } | { ok: false; message: string } {
  if (toStatus === 'completed' || toStatus === 'reopened') {
    return {
      ok: false,
      message:
        'Quản trị/quản lý không được tự đặt trạng thái hoàn tất hoặc xử lý lại thay cư dân.',
    };
  }

  if (isTerminalTicketStatus(fromStatus)) {
    return {
      ok: false,
      message:
        fromStatus === 'completed'
          ? 'Yêu cầu đã được cư dân nghiệm thu hoàn tất, không thể chỉnh sửa thêm.'
          : 'Yêu cầu đã bị hủy, không thể thay đổi trạng thái.',
    };
  }

  const allowed = ALLOWED_OPERATOR_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus as OperatorTargetStatus)) {
    return {
      ok: false,
      message: `Không thể chuyển trạng thái yêu cầu từ "${formatTicketStatusLabel(fromStatus)}" sang "${formatTicketStatusLabel(toStatus)}".`,
    };
  }

  return { ok: true };
}

export function canResidentAcceptOrReopen(
  status: string,
): { ok: true } | { ok: false; message: string } {
  if (status !== 'awaiting_acceptance') {
    return {
      ok: false,
      message: 'Yêu cầu chưa ở trạng thái chờ nghiệm thu.',
    };
  }
  return { ok: true };
}

export interface TicketAttachmentInputLike {
  mediaKind: 'image' | 'video';
  mimeType: string;
  dataUrl?: string | undefined;
  byteSize?: number | null | undefined;
  durationSeconds?: number | null | undefined;
}

function verifyMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'video/mp4') {
    return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimeType === 'video/webm') {
    return (
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    );
  }
  return false;
}

/**
 * Đọc trực tiếp thời lượng từ box `mvhd` của container MP4 trên server (không tin mù client).
 */
export function parseMp4DurationSeconds(buf: Buffer): number | null {
  const mvhdTag = Buffer.from('mvhd', 'ascii');
  let offset = 0;
  while (offset >= 0 && offset < buf.length - 28) {
    const idx = buf.indexOf(mvhdTag, offset);
    if (idx < 4 || idx + 24 > buf.length) return null;
    const version = buf[idx + 4];
    if (version === 0 && idx + 24 <= buf.length) {
      const timescale = buf.readUInt32BE(idx + 16);
      const duration = buf.readUInt32BE(idx + 20);
      if (timescale > 0) return duration / timescale;
    } else if (version === 1 && idx + 36 <= buf.length) {
      const timescale = buf.readUInt32BE(idx + 24);
      const duration = Number(buf.readBigUInt64BE(idx + 28));
      if (timescale > 0) return duration / timescale;
    }
    offset = idx + 4;
  }
  return null;
}

export function inspectTicketAttachmentDataUrl(item: TicketAttachmentInputLike):
  | { ok: true; actualByteSize: number | null; verifiedDurationSeconds: number | null }
  | { ok: false; message: string } {
  if (!item.dataUrl) {
    return {
      ok: true,
      actualByteSize: item.byteSize ?? null,
      verifiedDurationSeconds: item.durationSeconds ?? null,
    };
  }

  const match = item.dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) {
    return { ok: false, message: 'Định dạng dataUrl tệp đính kèm không hợp lệ.' };
  }
  const declaredDataMime = match[1]!;
  const base64Body = match[2]!;
  if (declaredDataMime !== item.mimeType) {
    return {
      ok: false,
      message: 'Định dạng MIME trong dataUrl không khớp với trường mimeType khai báo.',
    };
  }

  const buffer = Buffer.from(base64Body, 'base64');
  const actualByteSize = buffer.byteLength;
  const maxBytes =
    item.mediaKind === 'video'
      ? TICKET_MEDIA_LIMITS.maxVideoBytes
      : TICKET_MEDIA_LIMITS.maxImageBytes;
  if (actualByteSize <= 0 || actualByteSize > maxBytes) {
    return {
      ok: false,
      message:
        item.mediaKind === 'video'
          ? 'Dung lượng video vượt quá giới hạn 15 MB.'
          : 'Dung lượng ảnh vượt quá giới hạn 5 MB.',
    };
  }

  if (
    item.byteSize !== undefined &&
    item.byteSize !== null &&
    Math.abs(item.byteSize - actualByteSize) > Math.max(64, Math.ceil(actualByteSize * 0.05))
  ) {
    return {
      ok: false,
      message: 'Kích thước byteSize khai báo không khớp với dung lượng thực tế của tệp.',
    };
  }

  if (!verifyMagicBytes(buffer, item.mimeType)) {
    return {
      ok: false,
      message: 'Nội dung nhị phân của tệp không khớp với định dạng MIME khai báo.',
    };
  }

  let verifiedDurationSeconds: number | null = item.durationSeconds ?? null;
  if (item.mediaKind === 'video' && item.mimeType === 'video/mp4') {
    const parsedDuration = parseMp4DurationSeconds(buffer);
    if (parsedDuration !== null) {
      if (parsedDuration > TICKET_MEDIA_LIMITS.maxVideoDurationSeconds + 0.5) {
        return {
          ok: false,
          message: 'Thời lượng thực tế của video vượt quá giới hạn 30 giây.',
        };
      }
      verifiedDurationSeconds = Math.max(1, Math.ceil(parsedDuration));
    }
  }

  return { ok: true, actualByteSize, verifiedDurationSeconds };
}

export function validateTicketAttachments(
  attachments: readonly TicketAttachmentInputLike[],
): { ok: true } | { ok: false; message: string } {
  let imageCount = 0;
  let videoCount = 0;

  for (const item of attachments) {
    if (item.mediaKind === 'image') {
      imageCount += 1;
      if (!ALLOWED_IMAGE_MIMES.has(item.mimeType)) {
        return {
          ok: false,
          message: 'Ảnh đính kèm chỉ hỗ trợ định dạng JPEG, PNG hoặc WebP.',
        };
      }
      if (item.dataUrl && item.dataUrl.length > TICKET_MEDIA_LIMITS.maxImageDataUrlChars) {
        return {
          ok: false,
          message: 'Dung lượng ảnh đính kèm vượt quá giới hạn cho phép (5 MB).',
        };
      }
    } else if (item.mediaKind === 'video') {
      videoCount += 1;
      if (!ALLOWED_VIDEO_MIMES.has(item.mimeType)) {
        return {
          ok: false,
          message: 'Video đính kèm chỉ hỗ trợ định dạng MP4 hoặc WebM.',
        };
      }
      // H16: Không cho phép bỏ trống durationSeconds đối với video
      if (
        item.durationSeconds === undefined ||
        item.durationSeconds === null ||
        item.durationSeconds <= 0
      ) {
        return {
          ok: false,
          message: 'Video đính kèm bắt buộc có thông tin thời lượng hợp lệ (> 0 giây).',
        };
      }
      if (item.durationSeconds > TICKET_MEDIA_LIMITS.maxVideoDurationSeconds) {
        return {
          ok: false,
          message: 'Video đính kèm không được dài quá 30 giây.',
        };
      }
      if (item.dataUrl && item.dataUrl.length > TICKET_MEDIA_LIMITS.maxVideoDataUrlChars) {
        return {
          ok: false,
          message: 'Dung lượng video đính kèm vượt quá giới hạn cho phép (15 MB).',
        };
      }
    }

    const binCheck = inspectTicketAttachmentDataUrl(item);
    if (!binCheck.ok) return binCheck;
  }

  if (imageCount > TICKET_MEDIA_LIMITS.maxImages) {
    return {
      ok: false,
      message: `Tối đa ${TICKET_MEDIA_LIMITS.maxImages} ảnh đính kèm cho mỗi yêu cầu sửa chữa.`,
    };
  }
  if (videoCount > TICKET_MEDIA_LIMITS.maxVideos) {
    return {
      ok: false,
      message: `Tối đa ${TICKET_MEDIA_LIMITS.maxVideos} video đính kèm cho mỗi yêu cầu sửa chữa.`,
    };
  }

  return { ok: true };
}

export function validateCostUpdate(input: {
  existingAllocation: string;
  existingCostVnd: number;
  existingSurchargeStatus: string;
  alreadyPostedToLedger: boolean;
  nextAllocation: TicketCostAllocation;
  nextCostVnd: number;
  hasContract: boolean;
}):
  | {
      ok: true;
      nextSurchargeStatus: TicketSurchargeStatus;
      shouldOffsetExistingLedger: boolean;
    }
  | { ok: false; status: 409 | 422; message: string } {
  const costChanged =
    input.nextAllocation !== input.existingAllocation ||
    input.nextCostVnd !== input.existingCostVnd;

  if (costChanged && input.existingSurchargeStatus === 'billed') {
    return {
      ok: false,
      status: 409,
      message:
        'Phụ thu sửa chữa đã được đưa vào hóa đơn, không thể chỉnh sửa chi phí trên yêu cầu này.',
    };
  }

  // H15: Khi đã hạch toán expense trên sổ quỹ mà đổi loại phân bổ hoặc số tiền -> cho phép và tự sinh bút toán bù trừ append-only
  const shouldOffsetExistingLedger = Boolean(costChanged && input.alreadyPostedToLedger);

  if (input.nextAllocation === 'none') {
    if (input.nextCostVnd > 0) {
      return {
        ok: false,
        status: 422,
        message: 'Vui lòng chọn phân bổ chi phí (Chi tòa nhà hoặc Phụ thu cư dân) khi số tiền lớn hơn 0.',
      };
    }
    return { ok: true, nextSurchargeStatus: 'none', shouldOffsetExistingLedger };
  }

  if (input.nextCostVnd <= 0) {
    return {
      ok: false,
      status: 422,
      message: 'Số tiền chi phí sửa chữa phải lớn hơn 0 đ khi đã chọn phân bổ chi phí.',
    };
  }

  if (input.nextAllocation === 'surcharge' && !input.hasContract) {
    return {
      ok: false,
      status: 409,
      message:
        'Không thể gắn phụ thu cư dân vì phòng chưa có hợp đồng hiệu lực gắn với yêu cầu này.',
    };
  }

  const nextSurchargeStatus: TicketSurchargeStatus =
    input.nextAllocation === 'surcharge'
      ? input.existingSurchargeStatus === 'billed'
        ? 'billed'
        : 'unbilled'
      : 'none';

  return { ok: true, nextSurchargeStatus, shouldOffsetExistingLedger };
}

export interface TicketSummaryRow {
  status: string;
  priority: string;
  rating: number | null;
}

export interface TicketOperationalSummary {
  total: number;
  incomingCount: number;
  activeCount: number;
  awaitingAcceptanceCount: number;
  completedCount: number;
  cancelledCount: number;
  urgentOpenCount: number;
  averageRating: number | null;
}

/**
 * Operational summary only — intentionally omits facility-wide financial totals
 * so Manager access stays compliant with docs/ROLES.md section 4 & 5.
 */
export function summarizeTickets(rows: readonly TicketSummaryRow[]): TicketOperationalSummary {
  let incomingCount = 0;
  let activeCount = 0;
  let awaitingAcceptanceCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let urgentOpenCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  for (const row of rows) {
    if (row.status === 'new' || row.status === 'reopened') {
      incomingCount += 1;
    } else if (row.status === 'assigned' || row.status === 'in_progress') {
      activeCount += 1;
    } else if (row.status === 'awaiting_acceptance') {
      awaitingAcceptanceCount += 1;
    } else if (row.status === 'completed') {
      completedCount += 1;
      if (row.rating !== null) {
        ratingSum += row.rating;
        ratingCount += 1;
      }
    } else if (row.status === 'cancelled') {
      cancelledCount += 1;
    }

    if (row.priority === 'urgent' && !isTerminalTicketStatus(row.status)) {
      urgentOpenCount += 1;
    }
  }

  return {
    total: rows.length,
    incomingCount,
    activeCount,
    awaitingAcceptanceCount,
    completedCount,
    cancelledCount,
    urgentOpenCount,
    averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
  };
}

export function buildTicketNumber(now: Date, sequence: number): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(sequence).padStart(4, '0');
  return `SC-${yyyy}${mm}-${seq}`;
}
