import type { SessionUser } from '@/ported/web/lib/api';

export type PortalUser = SessionUser & {
  email?: string | null;
  phone?: string | null;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
};
export type SessionAccess = { kind: 'allowed' | 'pending' | 'denied'; user: PortalUser } | { kind: 'invalid' };

export function handoffBlocked(value: string | null, now: number): boolean {
  return value === 'blocked' || (value !== null && now - Number(value) < 30000);
}

export function classifySession(payload: unknown): SessionAccess {
  if (!payload || typeof payload !== 'object' || !('data' in payload)) return { kind: 'invalid' };
  const data = payload.data;
  if (!data || typeof data !== 'object' || !('id' in data) || typeof data.id !== 'string' ||
      !('displayName' in data) || typeof data.displayName !== 'string' ||
      !('status' in data) || typeof data.status !== 'string' ||
      !('memberships' in data) || !Array.isArray(data.memberships)) return { kind: 'invalid' };
  for (const member of data.memberships) {
    if (!member || typeof member !== 'object' || typeof member.tenantId !== 'string' || typeof member.role !== 'string') {
      return { kind: 'invalid' };
    }
  }
  const user = data as PortalUser;
  if (user.status !== 'active') return { kind: 'denied', user };
  if (!user.memberships.length) return { kind: 'pending', user };
  return { kind: user.memberships.some(member => member.status === 'active' && member.role === 'resident') ? 'allowed' : 'denied', user };
}

export function authWebUrl(action: 'truy-cap' | 'dang-xuat'): string {
  const origin = new URL(window.location.origin);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Địa chỉ đăng nhập chưa được cấu hình đúng. Vui lòng liên hệ quản trị viên.');
  }
  return `${origin.origin}/${action}?portal=resident`;
}

export function profileSettingsUrl(): string {
  const origin = new URL(window.location.origin);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Địa chỉ hồ sơ chưa được cấu hình đúng. Vui lòng liên hệ quản trị viên.');
  }
  return `${origin.origin}/tai-khoan?portal=resident`;
}
