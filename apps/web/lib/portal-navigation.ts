export type Portal = 'admin' | 'resident';

export function parsePortal(value: string | null): Portal | null {
  return value === 'admin' || value === 'resident' ? value : null;
}

function portalOrigin(portal: Portal): string {
  const configured = portal === 'admin'
    ? process.env.NEXT_PUBLIC_ADMIN_ORIGIN || process.env.NEXT_PUBLIC_AUTH_WEB_ORIGIN || 'http://localhost:3000'
    : process.env.NEXT_PUBLIC_RESIDENT_ORIGIN || process.env.NEXT_PUBLIC_AUTH_WEB_ORIGIN || 'http://localhost:3000';
  const origin = new URL(configured);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Cấu hình địa chỉ cổng truy cập không hợp lệ. Vui lòng liên hệ quản trị viên.');
  }
  return origin.origin;
}

export function portalDestination(portal: Portal | null): string {
  if (!portal) return '/tai-khoan';
  const base = portal === 'admin' ? '/admin/dashboard' : '/resident';
  return `${portalOrigin(portal)}${base}`;
}

export function organizationSelectionDestination(portal: Portal | null): string {
  return portal ? `/chon-to-chuc?portal=${portal}` : '/chon-to-chuc';
}

export function authPath(path: '/dang-nhap' | '/truy-cap' | '/dang-xuat', portal: Portal | null): string {
  return portal ? `${path}?portal=${portal}` : path;
}
