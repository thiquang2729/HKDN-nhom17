import { api, loadSession } from './api';
import { portalDestination, selectPortalMembership, type Portal } from './portal-navigation';

type TenantContext = { data: { tenantId: string; permissionCodes: string[] } };

/** Resolve a user's active membership and establish its verified tenant context. */
export async function portalEntryDestination(requestedPortal: Portal | null): Promise<string> {
  const session = await loadSession();
  const selected = selectPortalMembership(session.data.memberships || [], requestedPortal);
  if (!selected) {
    throw new Error(requestedPortal === 'resident'
      ? 'Tài khoản chưa được cấp quyền cư dân đang hoạt động.'
      : requestedPortal === 'admin'
        ? 'Tài khoản chưa được cấp quyền quản trị đang hoạt động.'
        : 'Tài khoản chưa được cấp quyền truy cập đang hoạt động.');
  }

  const result = await api<TenantContext>('/identity/tenant-context', 'POST', {
    tenantId: selected.membership.tenantId,
  });
  if (result.data.tenantId !== selected.membership.tenantId || !Array.isArray(result.data.permissionCodes)) {
    throw new Error('Máy chủ trả về thông tin quyền không hợp lệ.');
  }

  localStorage.setItem('hkdn_tenant_id', selected.membership.tenantId);
  return portalDestination(selected.portal);
}
