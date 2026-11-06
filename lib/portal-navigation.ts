export type Portal = 'admin' | 'resident';

export function parsePortal(value: string | null): Portal | null {
  return value === 'admin' || value === 'resident' ? value : null;
}

export function portalDestination(portal: Portal | null): string {
  if (!portal) return '/tai-khoan';
  const configured = portal === 'admin'
    ? process.env.NEXT_PUBLIC_ADMIN_ORIGIN || 'http://localhost:3000'
    : process.env.NEXT_PUBLIC_RESIDENT_ORIGIN || 'http://localhost:3001';
  const origin = new URL(configured);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Cấu hình địa chỉ cổng truy cập không hợp lệ. Vui lòng liên hệ quản trị viên.');
  }
  return `${origin.origin}/energy`;
}

export function authPath(path: '/dang-nhap' | '/truy-cap' | '/dang-xuat', portal: Portal | null): string {
  return portal ? `${path}?portal=${portal}` : path;
}
