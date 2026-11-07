import type { ApiSchemas } from '@hkdn/contracts';

export type PortalUser = ApiSchemas['UserEnvelope']['data'];
export type SessionAccess = { kind: 'allowed' | 'pending' | 'denied'; user: PortalUser } | { kind: 'invalid' };
const roles = new Set(['landlord', 'manager', 'staff', 'accountant', 'technician', 'security']);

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
  return { kind: user.memberships.some(member => member.status === 'active' && roles.has(member.role)) ? 'allowed' : 'denied', user };
}

export function authWebUrl(action: 'truy-cap' | 'dang-xuat'): string {
  const origin = new URL(process.env.NEXT_PUBLIC_AUTH_WEB_ORIGIN || 'http://localhost:3000');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Địa chỉ đăng nhập chưa được cấu hình đúng. Vui lòng liên hệ quản trị viên.');
  }
  return `${origin.origin}/${action}?portal=admin`;
}
