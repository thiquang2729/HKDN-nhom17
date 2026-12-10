import type { AuditModuleKey } from './reports.schemas.js';

export interface AuditActionMeta {
  module: AuditModuleKey;
  moduleLabel: string;
  actionLabel: string;
  isSensitive: boolean;
  targetPath: string | null;
}

export interface AuditLogItem {
  id: string;
  action: string;
  actionLabel: string;
  module: AuditModuleKey;
  moduleLabel: string;
  isSensitive: boolean;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  targetId: string | null;
  targetPath: string | null;
  createdAt: string;
}

export const AUDIT_MODULE_LABELS: Record<AuditModuleKey, string> = {
  rooms: 'Phòng & Cọc',
  contracts: 'Hợp đồng & Cư dân',
  utilities: 'Điện nước & Biểu giá',
  billing: 'Hóa đơn & Công nợ',
  payments: 'Thanh toán & Sổ quỹ',
  tickets: 'Sự cố & Sửa chữa',
  notices: 'Thông báo',
  settings: 'Cấu hình & Nhân sự',
  compliance: 'Tạm trú & Báo cáo',
  other: 'Hệ thống',
};

const EXACT_ACTION_LABELS: Record<string, string> = {
  'room.created': 'Tạo phòng mới',
  'room.updated': 'Cập nhật thông tin phòng',
  'room.archived': 'Lưu trữ / xóa phòng',
  'room.manage': 'Thao tác quản lý phòng',
  'room.resident.assigned': 'Gán cư dân vào phòng',
  'room.reservation.created': 'Tạo phiếu đặt cọc giữ phòng',
  'room.reservation.cancelled': 'Hủy phiếu đặt cọc giữ phòng',
  'room.reservation.converted': 'Chuyển phiếu đặt cọc thành hợp đồng',
  'resident.created': 'Tạo hồ sơ cư dân',
  'resident.updated': 'Cập nhật hồ sơ cư dân',
  'resident.archived': 'Lưu trữ hồ sơ cư dân',
  'resident.manage': 'Thao tác quản lý cư dân',
  'contract.created': 'Tạo hợp đồng thuê phòng',
  'contract.activated': 'Kích hoạt hợp đồng thuê',
  'contract.renewed': 'Gia hạn hợp đồng thuê',
  'contract.services.updated': 'Cập nhật dịch vụ theo hợp đồng',
  'contract.participant.added': 'Thêm người ở ghép vào hợp đồng',
  'contract.participant.removed': 'Gỡ người ở ghép khỏi hợp đồng',
  'contract.primary_payer.changed': 'Đổi người đại diện thanh toán hợp đồng',
  'contract.settlement.confirmed': 'Xác nhận quyết toán & trả phòng',
  'contract.expiry_reminders.sent': 'Gửi nhắc hợp đồng sắp hết hạn',
  'contract.manage': 'Thao tác quản lý hợp đồng',
  'utilities.reading.recorded': 'Ghi chỉ số điện nước mới',
  'utilities.reading.updated': 'Chỉnh sửa chỉ số điện nước',
  'pricing.tariff.created': 'Tạo biểu giá điện nước',
  'pricing.tariff.updated': 'Cập nhật biểu giá điện nước',
  'pricing.tariff.deleted': 'Xóa biểu giá điện nước',
  'pricing.service.created': 'Tạo dịch vụ mới',
  'pricing.service.updated': 'Cập nhật dịch vụ',
  'pricing.service.deleted': 'Xóa dịch vụ',
  'pricing.service_rate.created': 'Tạo đơn giá dịch vụ',
  'pricing.service_rate.updated': 'Cập nhật đơn giá dịch vụ',
  'pricing.service_rate.deleted': 'Xóa đơn giá dịch vụ',
  'billing.period.created': 'Tạo kỳ tính tiền mới',
  'billing.period.closed': 'Chốt kỳ tính tiền',
  'billing.invoice.issued': 'Phát hành hóa đơn',
  'billing.invoice.voided': 'Hủy hóa đơn đã phát hành',
  'debts.reminder.sent': 'Gửi thông báo nhắc công nợ',
  'payments.recorded': 'Ghi nhận thanh toán hóa đơn',
  'payments.excess.resolved': 'Xử lý khoản thanh toán thừa',
  'payment.request.submitted': 'Cư dân gửi xác nhận chuyển khoản',
  'payment.request.approved': 'Duyệt yêu cầu thanh toán',
  'payment.request.rejected': 'Từ chối yêu cầu thanh toán',
  'payment.apipay.created': 'Tạo giao dịch thu tự động ApiPay',
  'payment.instructions.updated': 'Cập nhật hướng dẫn chuyển khoản',
  'ledger.entry.created': 'Ghi bút toán sổ quỹ thu chi',
  'ledger.entry.adjusted': 'Điều chỉnh bút toán sổ quỹ',
  'tickets.created': 'Tạo phiếu sự cố & sửa chữa',
  'tickets.work_log.added': 'Cập nhật nhật ký xử lý sự cố',
  'tickets.cost.recorded': 'Ghi nhận chi phí sửa chữa',
  'notices.draft_created': 'Tạo bản nháp thông báo',
  'notices.draft_updated': 'Cập nhật bản nháp thông báo',
  'notices.draft_deleted': 'Xóa bản nháp thông báo',
  'notices.published': 'Phát hành thông báo',
  'notices.revised': 'Chỉnh sửa thông báo đã phát hành',
  'notices.withdrawn': 'Thu hồi thông báo',
  'settings.property.updated': 'Cập nhật thông tin tòa nhà / cơ sở',
  'settings.floor.created': 'Thêm tầng mới',
  'settings.floor.updated': 'Cập nhật tên / thứ tự tầng',
  'settings.floor.deleted': 'Xóa tầng',
  'settings.floor.rooms.updated': 'Cập nhật số lượng phòng theo tầng',
  'staff.invited': 'Mời nhân sự mới',
  'staff.updated': 'Cập nhật vai trò / trạng thái nhân sự',
  'membership.manage': 'Quản lý thành viên & phân quyền',
  'compliance.registration.updated': 'Cập nhật hồ sơ đăng ký tạm trú',
  'compliance.ct01.viewed': 'Xem mẫu CT01 tạm trú',
  'compliance.export.requested': 'Xuất danh sách đăng ký tạm trú',
  'reports.exported.csv': 'Xuất báo cáo quản trị (CSV)',
  'reports.exported.pdf': 'Xuất báo cáo quản trị (PDF)',
  'reports.exported.audit_csv': 'Xuất nhật ký kiểm toán hệ thống (CSV)',
};

const SENSITIVE_PREFIXES = [
  'payments.',
  'payment.',
  'ledger.',
  'billing.invoice.',
  'contract.settlement.',
  'room.reservation.',
  'staff.',
  'membership.',
  'pricing.',
  'reports.exported.',
  'compliance.export.',
];

export function classifyAuditAction(action: string): AuditActionMeta {
  const normalized = action.trim();
  let module: AuditModuleKey = 'other';
  let targetPath: string | null = null;

  if (normalized.startsWith('room.reservation.')) {
    module = 'rooms';
    targetPath = '/admin/reservations';
  } else if (normalized.startsWith('room.')) {
    module = 'rooms';
    targetPath = '/admin/rooms';
  } else if (normalized.startsWith('contract.')) {
    module = 'contracts';
    targetPath = '/admin/contracts';
  } else if (normalized.startsWith('resident.')) {
    module = 'contracts';
    targetPath = '/admin/residents';
  } else if (normalized.startsWith('utilities.')) {
    module = 'utilities';
    targetPath = '/admin/meter-readings';
  } else if (normalized.startsWith('pricing.')) {
    module = 'utilities';
    targetPath = '/admin/settings';
  } else if (normalized.startsWith('billing.')) {
    module = 'billing';
    targetPath = '/admin/invoices';
  } else if (normalized.startsWith('debts.')) {
    module = 'billing';
    targetPath = '/admin/debts';
  } else if (normalized.startsWith('ledger.')) {
    module = 'payments';
    targetPath = '/admin/cash-ledger';
  } else if (normalized.startsWith('payment.') || normalized.startsWith('payments.')) {
    module = 'payments';
    targetPath = '/admin/invoices';
  } else if (normalized.startsWith('tickets.')) {
    module = 'tickets';
    targetPath = '/admin/tickets';
  } else if (normalized.startsWith('notices.')) {
    module = 'notices';
    targetPath = '/admin/notices';
  } else if (normalized.startsWith('settings.')) {
    module = 'settings';
    targetPath = '/admin/settings';
  } else if (normalized.startsWith('staff.') || normalized.startsWith('membership.')) {
    module = 'settings';
    targetPath = '/admin/staff';
  } else if (normalized.startsWith('compliance.')) {
    module = 'compliance';
    targetPath = '/admin/compliance';
  } else if (normalized.startsWith('reports.')) {
    module = 'compliance';
    targetPath = '/admin/reports';
  }

  const isSensitive =
    SENSITIVE_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    normalized.endsWith('.deleted') ||
    normalized.endsWith('.archived') ||
    normalized.endsWith('.voided');

  return {
    module,
    moduleLabel: AUDIT_MODULE_LABELS[module],
    actionLabel: EXACT_ACTION_LABELS[normalized] ?? normalized,
    isSensitive,
    targetPath,
  };
}

function csvEscape(value: string | null | undefined): string {
  const raw = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAuditLogsCsv(items: AuditLogItem[]): string {
  const header = [
    'Thoi gian',
    'Nguoi thuc hien',
    'Email',
    'Vai tro',
    'Nhom nghiep vu',
    'Hanh dong',
    'Ma hanh dong',
    'Muc do',
    'Ma doi tuong',
    'Ma su kien',
  ]
    .map(csvEscape)
    .join(',');

  const rows = items.map((item) =>
    [
      item.createdAt,
      item.actorName,
      item.actorEmail ?? '',
      item.actorRole ?? '',
      item.moduleLabel,
      item.actionLabel,
      item.action,
      item.isSensitive ? 'Nhay cam' : 'Thong thuong',
      item.targetId ?? '',
      item.id,
    ]
      .map(csvEscape)
      .join(','),
  );

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}
