import {
  BarChart3,
  BookmarkCheck,
  DoorOpen,
  FileSpreadsheet,
  FileText,
  Gauge,
  HandCoins,
  Landmark,
  LayoutGrid,
  Megaphone,
  ReceiptText,
  Settings,
  Tags,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/** Vai trò được phép truy cập Admin Portal theo docs/ROLES.md. */
export type AdminPortalRole = 'admin' | 'manager';

export interface AdminNavItem {
  id: string;
  label: string;
  path: string;
  screenCode: string;
  icon: LucideIcon;
  roles: readonly AdminPortalRole[];
  summary: string;
  managerConstraint?: string;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  managerLabel?: string;
  items: readonly AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'operations',
    label: 'Phòng & cư dân',
    items: [
      {
        id: 'room-matrix',
        label: 'Ma trận phòng',
        path: '/admin/room-matrix',
        screenCode: 'A02',
        icon: LayoutGrid,
        roles: ['admin', 'manager'],
        summary:
          'Hiển thị mặt bằng theo tầng và 5 trạng thái vận hành (trống, đã cọc, đang ở, sắp hết hạn, bảo trì) của cơ sở duy nhất.',
      },
      {
        id: 'rooms',
        label: 'Phòng & tầng',
        path: '/admin/rooms',
        screenCode: 'A03',
        icon: DoorOpen,
        roles: ['admin', 'manager'],
        summary:
          'Quản lý danh sách tầng, mã phòng, diện tích, sức chứa, giá niêm yết và trạng thái vật lý (sẵn sàng, bảo trì, ngừng dùng).',
      },
      {
        id: 'residents',
        label: 'Cư dân',
        path: '/admin/residents',
        screenCode: 'A04 / A05',
        icon: Users,
        roles: ['admin', 'manager'],
        summary:
          'Tìm kiếm, lọc và quản lý hồ sơ cư dân, giấy tờ tùy thân được bảo vệ, phương tiện và tài khoản đã xác minh liên hệ.',
      },
      {
        id: 'reservations',
        label: 'Cọc & giữ chỗ',
        path: '/admin/reservations',
        screenCode: 'A06',
        icon: BookmarkCheck,
        roles: ['admin'],
        summary:
          'Tạo phiếu giữ chỗ, xác nhận thu cọc thủ công kèm chứng từ, theo dõi hạn giữ phòng và chuyển thành hợp đồng.',
      },
      {
        id: 'contracts',
        label: 'Hợp đồng',
        path: '/admin/contracts',
        screenCode: 'A07 / A08 / A10',
        icon: FileText,
        roles: ['admin', 'manager'],
        summary:
          'Theo dõi hợp đồng, cảnh báo hết hạn 30/15 ngày, soạn hợp đồng mới và xử lý vòng đời kích hoạt, gia hạn, quyết toán trả phòng.',
        managerConstraint:
          'Theo docs/ROLES.md, manager chỉ được xem và thêm hợp đồng mới; không sửa, xóa, kích hoạt, gia hạn hoặc xác nhận quyết toán hợp đồng đã lưu.',
      },
    ],
  },
  {
    id: 'finance',
    label: 'Điện nước & tài chính',
    items: [
      {
        id: 'meter-readings',
        label: 'Chỉ số điện nước',
        path: '/admin/meter-readings',
        screenCode: 'B02',
        icon: Gauge,
        roles: ['admin', 'manager'],
        summary:
          'Nhập chỉ số điện/nước thủ công theo phòng và kỳ kèm ảnh đồng hồ bắt buộc; kiểm tra chênh lệch trước khi lập hóa đơn.',
      },
      {
        id: 'pricing',
        label: 'Đơn giá & dịch vụ',
        path: '/admin/pricing',
        screenCode: 'B05',
        icon: Tags,
        roles: ['admin'],
        summary:
          'Quản trị biểu giá điện/nước cố định hoặc bậc thang và dịch vụ theo thời hiệu; bảo toàn giá đã dùng trên hóa đơn phát hành.',
      },
      {
        id: 'invoices',
        label: 'Hóa đơn & thu phí',
        path: '/admin/invoices',
        screenCode: 'B06 / B07 / B08',
        icon: ReceiptText,
        roles: ['admin', 'manager'],
        summary:
          'Kiểm tra dữ liệu trước kỳ, phát hành lô hóa đơn PDF, tách phòng thiếu chỉ số và ghi nhận thu tiền mặt/chuyển khoản thủ công kèm chứng từ.',
      },
      {
        id: 'debts',
        label: 'Công nợ',
        path: '/admin/debts',
        screenCode: 'B09',
        icon: HandCoins,
        roles: ['admin', 'manager'],
        summary:
          'Theo dõi số còn nợ, hóa đơn quá hạn và gửi nhắc nợ gắn về từng hóa đơn gốc.',
      },
      {
        id: 'cash-ledger',
        label: 'Sổ quỹ thu chi',
        path: '/admin/cash-ledger',
        screenCode: 'B09 / FR.09.4.1',
        icon: Landmark,
        roles: ['admin'],
        summary:
          'Sổ thu chi tổng hợp (append-only), ghi nhận thu/chi ngoài hóa đơn kèm chứng từ và xử lý ngoại lệ tiền thừa.',
      },
    ],
  },
  {
    id: 'support',
    label: 'Vận hành & cư dân',
    items: [
      {
        id: 'tickets',
        label: 'Sự cố & sửa chữa',
        path: '/admin/tickets',
        screenCode: 'B13',
        icon: Wrench,
        roles: ['admin', 'manager'],
        summary:
          'Tiếp nhận, phân công tài khoản admin/manager, cập nhật Kanban, ghi chi phí sửa chữa hoặc phụ thu; chờ cư dân nghiệm thu.',
      },
      {
        id: 'notices',
        label: 'Thông báo & bảng tin',
        path: '/admin/notices',
        screenCode: 'B14',
        icon: Megaphone,
        roles: ['admin', 'manager'],
        summary:
          'Soạn, chọn người nhận trong cơ sở, phát hành, lưu lịch sử chỉnh sửa hoặc thu hồi thông báo.',
      },
    ],
  },
  {
    id: 'system',
    label: 'Hệ thống & báo cáo',
    managerLabel: 'Hệ thống',
    items: [
      {
        id: 'reports',
        label: 'Báo cáo quản trị',
        path: '/admin/reports',
        screenCode: 'A11',
        icon: BarChart3,
        roles: ['admin'],
        summary:
          'Báo cáo lấp đầy, tổng tiền hóa đơn, thực thu, công nợ, thu chi và tiêu thụ điện nước từ dữ liệu thủ công của cơ sở.',
      },
      {
        id: 'compliance',
        label: 'Xuất cư trú & audit',
        path: '/admin/compliance',
        screenCode: 'A12',
        icon: FileSpreadsheet,
        roles: ['admin'],
        summary:
          'Xuất dữ liệu khai báo tạm trú theo biểu mẫu và tra cứu nhật ký audit các thao tác nhạy cảm.',
      },
      {
        id: 'accounts',
        label: 'Tài khoản',
        path: '/admin/accounts',
        screenCode: 'F04',
        icon: UserCog,
        roles: ['admin', 'manager'],
        summary:
          'Quản trị tài khoản nội bộ theo đúng 3 role (admin, manager, resident).',
        managerConstraint:
          'Theo docs/ROLES.md, manager chỉ được tạo tài khoản resident; mọi thao tác tạo hoặc nâng quyền lên manager/admin bị chặn ở backend.',
      },
      {
        id: 'settings',
        label: 'Cài đặt cơ sở',
        path: '/admin/settings',
        screenCode: 'A01',
        icon: Settings,
        roles: ['admin'],
        summary:
          'Cấu hình thông tin một tòa nhà hoặc dãy trọ duy nhất: tên cơ sở, địa chỉ, múi giờ, ngày chốt kỳ và hạn thanh toán.',
      },
    ],
  },
];

export const ADMIN_ACCOUNT_ITEM: AdminNavItem = {
  id: 'account',
  label: 'Tài khoản cá nhân',
  path: '/admin/account',
  screenCode: 'F03',
  icon: UserCheck,
  roles: ['admin', 'manager'],
  summary:
    'Xem thông tin tài khoản cá nhân và đổi mật khẩu theo quy trình xác thực phiên.',
};

export const ALL_ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  ...ADMIN_NAV_GROUPS.flatMap((group) => group.items),
  ADMIN_ACCOUNT_ITEM,
];

/** Lọc các nhóm và mục điều hướng mà role hiện tại được phép truy cập. */
export function getVisibleAdminNavGroups(
  role: AdminPortalRole,
): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    label: role === 'manager' && group.managerLabel ? group.managerLabel : group.label,
    items: group.items.filter((item) => item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);
}

/** Kiểm tra đường dẫn hiện tại có khớp một mục điều hướng hay không. */
export function isAdminNavItemActive(pathname: string, itemPath: string): boolean {
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

/** Tìm metadata màn hình theo đường dẫn hiện tại. */
export function findAdminNavItem(pathname: string): AdminNavItem | undefined {
  return ALL_ADMIN_NAV_ITEMS.find((item) => isAdminNavItemActive(pathname, item.path));
}

/** Kiểm tra quyền truy cập màn hình ở tầng giao diện (backend vẫn là nơi quyết định cuối). */
export function canAccessAdminItem(
  item: AdminNavItem,
  role: AdminPortalRole,
): boolean {
  return item.roles.includes(role);
}

