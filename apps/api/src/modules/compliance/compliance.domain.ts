import type { RegistrationStatus, RegistrationType } from './compliance.schemas.js';

export type ComplianceAlertKind =
  | 'deregistration_needed'
  | 'expired'
  | 'expiring_soon'
  | 'overdue_30d'
  | 'stay_notification_due'
  | 'ok';

export interface ComplianceEvaluationInput {
  hasActiveStay: boolean;
  startsOn: Date | null;
  endsOn: Date | null;
  status: RegistrationStatus;
  registrationType: RegistrationType;
  expiresOn: Date | null;
  today: Date;
}

export interface ComplianceEvaluationResult {
  daysSinceMoveIn: number | null;
  daysUntilExpiry: number | null;
  plannedStayDays: number | null;
  alertKind: ComplianceAlertKind;
  alertLabel: string;
  needsAction: boolean;
}

const MS_PER_DAY = 86_400_000;

function toUtcDayMs(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Đánh giá trạng thái tuân thủ cư trú theo Luật Cư trú 2020 & Nghị định 154/2024/NĐ-CP:
 * - Ở từ 1 ngày trở lên chưa khai báo: cần Thông báo lưu trú trước 23h (Điều 30).
 * - Ở từ 30 ngày trở lên (hoặc hợp đồng >= 30 ngày đã quá 30 ngày nhận phòng): bắt buộc Đăng ký tạm trú (Điều 27).
 * - Tạm trú còn <= 30 ngày: nhắc gia hạn (Điều 28).
 * - Đã kết thúc hợp đồng / rời phòng nhưng vẫn đang trạng thái 'registered': cần xóa đăng ký tạm trú (Điều 29).
 */
export function evaluateResidentCompliance(
  input: ComplianceEvaluationInput,
): ComplianceEvaluationResult {
  const todayMs = toUtcDayMs(input.today);
  const startMs = input.startsOn ? toUtcDayMs(input.startsOn) : null;
  const endMs = input.endsOn ? toUtcDayMs(input.endsOn) : null;
  const expMs = input.expiresOn ? toUtcDayMs(input.expiresOn) : null;

  const daysSinceMoveIn =
    startMs !== null ? Math.floor((todayMs - startMs) / MS_PER_DAY) : null;
  const plannedStayDays =
    startMs !== null && endMs !== null
      ? Math.max(0, Math.ceil((endMs - startMs) / MS_PER_DAY))
      : null;
  const daysUntilExpiry =
    expMs !== null ? Math.ceil((expMs - todayMs) / MS_PER_DAY) : null;

  // 1. Đã chuyển đi / hết hợp đồng nhưng vẫn ghi nhận đang đăng ký tạm trú
  if (!input.hasActiveStay) {
    if (input.status === 'registered') {
      return {
        daysSinceMoveIn,
        daysUntilExpiry,
        plannedStayDays,
        alertKind: 'deregistration_needed',
        alertLabel: 'Cần xóa đăng ký tạm trú',
        needsAction: true,
      };
    }
    return {
      daysSinceMoveIn,
      daysUntilExpiry,
      plannedStayDays,
      alertKind: 'ok',
      alertLabel: input.status === 'deregistered' ? 'Đã xóa tạm trú' : 'Không còn cư trú',
      needsAction: false,
    };
  }

  // 2. Đang cư trú và đã đăng ký tạm trú: kiểm tra hạn tạm trú
  if (input.status === 'registered') {
    if (daysUntilExpiry !== null && daysUntilExpiry <= 0) {
      return {
        daysSinceMoveIn,
        daysUntilExpiry,
        plannedStayDays,
        alertKind: 'expired',
        alertLabel: 'Tạm trú đã hết hạn',
        needsAction: true,
      };
    }
    if (daysUntilExpiry !== null && daysUntilExpiry <= 30) {
      return {
        daysSinceMoveIn,
        daysUntilExpiry,
        plannedStayDays,
        alertKind: 'expiring_soon',
        alertLabel: `Sắp hết hạn (${daysUntilExpiry} ngày)`,
        needsAction: true,
      };
    }
    return {
      daysSinceMoveIn,
      daysUntilExpiry,
      plannedStayDays,
      alertKind: 'ok',
      alertLabel: 'Đúng quy định',
      needsAction: false,
    };
  }

  // 3. Đang cư trú nhưng chưa đăng ký tạm trú (unregistered / notified / deregistered cũ)
  const stayOver30Days =
    (daysSinceMoveIn !== null && daysSinceMoveIn >= 30) ||
    (daysSinceMoveIn !== null && daysSinceMoveIn >= 0 && plannedStayDays !== null && plannedStayDays >= 30 && daysSinceMoveIn >= 25);

  if (daysSinceMoveIn !== null && daysSinceMoveIn >= 30) {
    return {
      daysSinceMoveIn,
      daysUntilExpiry,
      plannedStayDays,
      alertKind: 'overdue_30d',
      alertLabel: `Ở quá 30 ngày (${daysSinceMoveIn} ngày) chưa đăng ký tạm trú`,
      needsAction: true,
    };
  }

  if (input.status === 'unregistered' || input.status === 'deregistered') {
    if (daysSinceMoveIn !== null && daysSinceMoveIn >= 0) {
      return {
        daysSinceMoveIn,
        daysUntilExpiry,
        plannedStayDays,
        alertKind: stayOver30Days ? 'overdue_30d' : 'stay_notification_due',
        alertLabel: stayOver30Days
          ? 'Sắp đủ 30 ngày, cần đăng ký tạm trú'
          : 'Cần thông báo lưu trú trước 23h',
        needsAction: true,
      };
    }
    return {
      daysSinceMoveIn,
      daysUntilExpiry,
      plannedStayDays,
      alertKind: 'ok',
      alertLabel: 'Chưa đến ngày nhận phòng',
      needsAction: false,
    };
  }

  // status === 'notified' và chưa đến 30 ngày
  return {
    daysSinceMoveIn,
    daysUntilExpiry,
    plannedStayDays,
    alertKind: stayOver30Days ? 'overdue_30d' : 'ok',
    alertLabel: stayOver30Days
      ? 'Sắp đủ 30 ngày, cần đăng ký tạm trú'
      : 'Đã thông báo lưu trú',
    needsAction: stayOver30Days,
  };
}

export interface ComplianceSummary {
  totalActiveResidents: number;
  registeredCount: number;
  notifiedCount: number;
  unregisteredCount: number;
  overdue30dCount: number;
  expiringOrExpiredCount: number;
  deregistrationNeededCount: number;
  actionNeededCount: number;
}

export function buildComplianceSummary(
  items: ReadonlyArray<{
    hasActiveStay: boolean;
    status: RegistrationStatus;
    alertKind: ComplianceAlertKind;
    needsAction: boolean;
  }>,
): ComplianceSummary {
  let totalActiveResidents = 0;
  let registeredCount = 0;
  let notifiedCount = 0;
  let unregisteredCount = 0;
  let overdue30dCount = 0;
  let expiringOrExpiredCount = 0;
  let deregistrationNeededCount = 0;
  let actionNeededCount = 0;

  for (const item of items) {
    if (item.hasActiveStay) {
      totalActiveResidents += 1;
      if (item.status === 'registered') registeredCount += 1;
      else if (item.status === 'notified') notifiedCount += 1;
      else unregisteredCount += 1;
    }
    if (item.alertKind === 'overdue_30d') overdue30dCount += 1;
    if (item.alertKind === 'expired' || item.alertKind === 'expiring_soon') {
      expiringOrExpiredCount += 1;
    }
    if (item.alertKind === 'deregistration_needed') {
      deregistrationNeededCount += 1;
    }
    if (item.needsAction) actionNeededCount += 1;
  }

  return {
    totalActiveResidents,
    registeredCount,
    notifiedCount,
    unregisteredCount,
    overdue30dCount,
    expiringOrExpiredCount,
    deregistrationNeededCount,
    actionNeededCount,
  };
}

/**
 * Chống Excel Formula Injection cho các ô văn bản tự do.
 */
export function sanitizeSpreadsheetText(value: string | null | undefined): string {
  if (!value) return '';
  const cleaned = value.replace(/[\r\n\0]+/g, ' ').trim();
  if (/^[=+\-@\t]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

export function formatVnDate(isoDate: string | null | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  unregistered: 'Chưa đăng ký',
  notified: 'Đã thông báo lưu trú',
  registered: 'Đã đăng ký tạm trú',
  deregistered: 'Đã xóa tạm trú',
};

export const REGISTRATION_TYPE_LABELS: Record<RegistrationType, string> = {
  temporary_residence: 'Đăng ký tạm trú',
  stay_notification: 'Thông báo lưu trú',
};
