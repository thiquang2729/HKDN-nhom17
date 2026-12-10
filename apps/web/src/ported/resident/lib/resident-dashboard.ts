import type { PortalUser } from './portal-auth';

export type ResidentDashboard = {
  residentName: string;
  residentStatus: string;
  hasCurrentContract: boolean;
  facilityName?: string;
  facilityAddress?: string;
  billingCloseDay?: number;
  dueDays?: number;
  roomCode?: string;
  floorName?: string;
  roomType?: string;
  areaSqm?: string | null;
  capacity?: number;
  occupantCount?: number;
  tenantNames?: string[];
  contractNumber?: string;
  startsOn?: string;
  endsOn?: string;
  rentAmountVnd?: string;
  requiredDepositVnd?: string;
  depositPaidVnd?: string | null;
  contractStatus?: string;
  services?: Array<{ serviceId: string; name: string; monthlyVnd: number | null }>;
  invoiceNumber?: string | null;
  invoiceOutstandingVnd?: string | null;
  invoiceTotalVnd?: string | null;
  invoicePaidVnd?: string | null;
  invoiceDueOn?: string | null;
  invoiceStatus?: string | null;
  invoiceLines?: Array<{ description: string; amountVnd: string }>;
};

const API = '/api/v1';

export async function fetchResidentDashboard(user: PortalUser, signal: AbortSignal): Promise<ResidentDashboard> {
  const memberships = user.memberships.filter(item => item.status === 'active' && item.role === 'resident');
  const savedTenantId = localStorage.getItem('hkdn_tenant_id');
  const tenantId = savedTenantId && memberships.some(item => item.tenantId === savedTenantId)
    ? savedTenantId
    : memberships.length === 1 ? memberships[0]!.tenantId : '';
  if (!tenantId) throw new Error('Không xác định được tổ chức cư dân. Hãy đăng nhập lại và chọn đúng tổ chức.');
  localStorage.setItem('hkdn_tenant_id', tenantId);
  const response = await fetch(`${API}/me/residents/dashboard`, {
    credentials: 'include', cache: 'no-store', signal,
    headers: { 'X-Tenant-Id': tenantId },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.detail || 'Không tải được thông tin cư dân.');
  if (!result?.data || typeof result.data !== 'object') throw new Error('Dữ liệu cư dân trả về không hợp lệ.');
  return result.data as ResidentDashboard;
}

export function money(value?: string | null) {
  return value == null ? '—' : `${new Intl.NumberFormat('vi-VN').format(Number(value))} ₫`;
}

export function dateLabel(value?: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
}
