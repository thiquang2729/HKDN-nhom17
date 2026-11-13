export type Portal = 'admin' | 'resident';
export type PortalMembership = { tenantId: string; role: string; status?: string };

const adminRoles = new Set(['landlord', 'manager', 'staff', 'accountant', 'technician', 'security']);

export function parsePortal(value: string | null): Portal | null {
  return value === 'admin' || value === 'resident' ? value : null;
}

function portalOrigin(portal: Portal): string {
  const configured = portal === 'admin'
    ? window.location.origin
    : window.location.origin;
  const origin = new URL(configured);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Cấu hình địa chỉ cổng truy cập không hợp lệ. Vui lòng liên hệ quản trị viên.');
  }
  return origin.origin;
}

export function portalDestination(portal: Portal | null): string {
  if (!portal) return '/dang-nhap';
  const base = portal === 'admin' ? '/admin/dashboard' : '/resident';
  return `${portalOrigin(portal)}${base}`;
}

export function selectPortalMembership(
  memberships: PortalMembership[],
  requestedPortal: Portal | null,
): { membership: PortalMembership; portal: Portal } | null {
  const active = memberships.filter(membership => membership.status === 'active');
  const preferredPortal = requestedPortal ?? (active.some(membership => adminRoles.has(membership.role)) ? 'admin' : 'resident');
  const matchesPortal = (portal: Portal) => active.find(item => portal === 'admin' ? adminRoles.has(item.role) : item.role === 'resident');
  const preferredMembership = matchesPortal(preferredPortal);
  if (preferredMembership) return { membership: preferredMembership, portal: preferredPortal };

  // A stale portal preference must not block an account that has another active role.
  const fallbackPortal: Portal = preferredPortal === 'admin' ? 'resident' : 'admin';
  const fallbackMembership = matchesPortal(fallbackPortal);
  return fallbackMembership ? { membership: fallbackMembership, portal: fallbackPortal } : null;
}
