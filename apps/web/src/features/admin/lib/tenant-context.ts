import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

const API = '/api/v1';
const TENANT_STORAGE_KEY = 'hkdn_tenant_id';

export interface TenantMembershipSummary {
  tenantId: string;
  role: string;
  status?: string | undefined;
}

export interface ResolvedAdminMembership {
  tenantId: string;
  role: AdminPortalRole;
}

export function normalizeAdminPortalRole(role: string | null | undefined): AdminPortalRole | null {
  if (role === 'admin' || role === 'landlord') return 'admin';
  if (role === 'manager') return 'manager';
  return null;
}

/**
 * Thống nhất cách chọn cơ sở (tenant) và vai trò giữa AdminLayout và toàn bộ API client (H3, H4).
 * - Chỉ chấp nhận membership có status === 'active' và role thuộc {admin, landlord, manager}.
 * - Nếu đã lưu hkdn_tenant_id hợp lệ trong danh sách active thì giữ nguyên.
 * - Ngược lại ưu tiên membership vai trò Admin (admin / landlord), rồi mới đến Manager.
 * - Tuyệt đối không mặc định trả 'admin' khi không có membership hợp lệ.
 */
export function selectAdminMembership(
  memberships: ReadonlyArray<TenantMembershipSummary> | undefined,
  savedTenantId?: string | null,
): ResolvedAdminMembership | null {
  if (!memberships || memberships.length === 0) return null;

  const eligible: ResolvedAdminMembership[] = [];
  for (const m of memberships) {
    if (m.status !== 'active') continue;
    const normalizedRole = normalizeAdminPortalRole(m.role);
    if (!normalizedRole) continue;
    eligible.push({ tenantId: m.tenantId, role: normalizedRole });
  }

  if (eligible.length === 0) return null;

  if (savedTenantId) {
    const matched = eligible.find((item) => item.tenantId === savedTenantId);
    if (matched) return matched;
  }

  return eligible.find((item) => item.role === 'admin') ?? eligible[0] ?? null;
}

export function getSavedTenantId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TENANT_STORAGE_KEY);
}

export function saveSelectedTenantId(tenantId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TENANT_STORAGE_KEY, tenantId);
}

export class AdminTenantResolutionError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'AdminTenantResolutionError';
  }
}

export async function resolveAdminTenantId(): Promise<string> {
  const savedId = getSavedTenantId();
  const response = await fetch(`${API}/me/tenant-memberships`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const result = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: TenantMembershipSummary[];
  } | null;

  if (!response.ok) {
    throw new AdminTenantResolutionError(
      response.status,
      result?.detail || 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.',
    );
  }

  const chosen = selectAdminMembership(result?.data ?? [], savedId);
  if (!chosen) {
    throw new AdminTenantResolutionError(
      403,
      'Tài khoản chưa được gán quyền quản trị hoặc quản lý tại cơ sở nào.',
    );
  }

  saveSelectedTenantId(chosen.tenantId);
  return chosen.tenantId;
}
