import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

const API = '/api/v1';
const TENANT_STORAGE_KEY = 'hkdn_tenant_id';
const REFRESH_STAMP_KEY = 'hkdn.session.refreshedAt';
const CROSS_TAB_GRACE_MS = 4_000;

export interface TenantMembershipSummary {
  tenantId: string;
  tenantName?: string | undefined;
  role: string;
  status?: string | undefined;
}

export interface ResolvedAdminMembership {
  tenantId: string;
  tenantName?: string | undefined;
  role: AdminPortalRole;
}

let inFlightRefreshPromise: Promise<boolean> | null = null;
let verifiedTenantIdInMemory: string | null = null;

async function performTokenRefresh(forceNetwork: boolean): Promise<boolean> {
  const run = async (): Promise<boolean> => {
    if (!forceNetwork && typeof window !== 'undefined') {
      const lastRefreshed = Number(window.localStorage.getItem(REFRESH_STAMP_KEY) || 0);
      if (lastRefreshed > 0 && Date.now() - lastRefreshed < CROSS_TAB_GRACE_MS) {
        return true;
      }
    }

    try {
      const res = await fetch(`${API}/auth/tokens`, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (res.ok && typeof window !== 'undefined') {
        window.localStorage.setItem(REFRESH_STAMP_KEY, String(Date.now()));
      }
      return res.ok;
    } catch {
      return false;
    }
  };

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('hkdn.session-recovery', () => run());
  }
  return run();
}

export function refreshPortalSession(forceNetwork = false): Promise<boolean> {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = performTokenRefresh(forceNetwork).finally(() => {
      inFlightRefreshPromise = null;
    });
  }
  return inFlightRefreshPromise;
}

/**
 * M5: Tự động thử gia hạn phiên đăng nhập 15 phút (POST /api/v1/auth/tokens) đúng 1 lần khi gặp 401
 * để người dùng đang nhập dở form không bị văng ra màn hình đăng nhập.
 */
export async function fetchWithSessionRefresh(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const firstResponse = await fetch(input, init);
  if (firstResponse.status !== 401) {
    return firstResponse;
  }

  const refreshed = await refreshPortalSession(false);
  if (!refreshed) {
    return firstResponse;
  }

  const retryResponse = await fetch(input, init);
  if (retryResponse.status !== 401) {
    return retryResponse;
  }

  const forcedRefresh = await refreshPortalSession(true);
  if (!forcedRefresh) {
    return retryResponse;
  }

  return fetch(input, init);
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
    eligible.push({
      tenantId: m.tenantId,
      tenantName: m.tenantName,
      role: normalizedRole,
    });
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
  verifiedTenantIdInMemory = tenantId;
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
  if (savedId && verifiedTenantIdInMemory === savedId) {
    return savedId;
  }

  const response = await fetchWithSessionRefresh(`${API}/me/tenant-memberships`, {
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
