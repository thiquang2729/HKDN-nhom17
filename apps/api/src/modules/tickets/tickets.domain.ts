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
  maxImageDataUrlChars: 1_500_000,
  maxVideoDataUrlChars: 1_800_000,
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
      message: `Không thể chuyển trạng thái yêu cầu từ "${fromStatus}" sang "${toStatus}".`,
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
  durationSeconds?: number | null | undefined;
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
          message: 'Dung lượng ảnh đính kèm vượt quá giới hạn cho phép.',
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
      if (
        item.durationSeconds !== undefined &&
        item.durationSeconds !== null &&
        item.durationSeconds > TICKET_MEDIA_LIMITS.maxVideoDurationSeconds
      ) {
        return {
          ok: false,
          message: 'Video đính kèm không được dài quá 30 giây.',
        };
      }
      if (item.dataUrl && item.dataUrl.length > TICKET_MEDIA_LIMITS.maxVideoDataUrlChars) {
        return {
          ok: false,
          message: 'Dung lượng video đính kèm vượt quá giới hạn cho phép.',
        };
      }
    }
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
}): { ok: true; nextSurchargeStatus: TicketSurchargeStatus } | { ok: false; status: 409 | 422; message: string } {
  const costChanged =
    input.nextAllocation !== input.existingAllocation ||
    input.nextCostVnd !== input.existingCostVnd;

  if (costChanged && input.alreadyPostedToLedger) {
    return {
      ok: false,
      status: 409,
      message:
        'Chi phí sửa chữa đã được hạch toán sang sổ chi, không thể ghi đè trực tiếp. Vui lòng lập bút toán bù trừ tại sổ quỹ.',
    };
  }

  if (costChanged && input.existingSurchargeStatus === 'billed') {
    return {
      ok: false,
      status: 409,
      message:
        'Phụ thu sửa chữa đã được đưa vào hóa đơn, không thể chỉnh sửa chi phí trên yêu cầu này.',
    };
  }

  if (input.nextAllocation === 'none') {
    if (input.nextCostVnd > 0) {
      return {
        ok: false,
        status: 422,
        message: 'Vui lòng chọn phân bổ chi phí (Chi tòa nhà hoặc Phụ thu cư dân) khi số tiền lớn hơn 0.',
      };
    }
    return { ok: true, nextSurchargeStatus: 'none' };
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

  return { ok: true, nextSurchargeStatus };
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
