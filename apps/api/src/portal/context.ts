import type { Request } from 'express';
import { Prisma, PrismaClient } from '@prisma/client';
import { digest } from './security.js';
import { uuid } from './validation.js';

export type Tx = Prisma.TransactionClient;

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const fail = (status: number, message: string): never => {
  throw new Problem(status, message);
};

export const userInclude = {
  memberships: { include: { tenant: true } },
  avatarFile: true,
} as const;

export const day = () =>
  new Date(
    new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()) + 'T00:00:00Z',
  );

export const currentLease = () => ({
  status: 'active',
  startsOn: { lte: day() },
});

export const iso = (d: Date | null | undefined) => d?.toISOString().slice(0, 10) ?? null;

export const toVietnamDateIso = (d: Date = new Date()): string =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

export const toVietnamMonthKey = (d: Date = new Date()): string =>
  toVietnamDateIso(d).slice(0, 7);

export const isAdminRole = (role: string | null | undefined): boolean =>
  role === 'admin' || role === 'landlord';

export const normalizeProductRole = (
  role: string | null | undefined,
): 'admin' | 'manager' | 'resident' | null => {
  if (role === 'admin' || role === 'landlord') return 'admin';
  if (role === 'manager') return 'manager';
  if (role === 'resident') return 'resident';
  return null;
};

export function permissions(role: string): string[] {
  const normalized = normalizeProductRole(role);
  if (!normalized) return [];
  return [
    'organization.read',
    ...(normalized === 'admin' || normalized === 'manager'
      ? [
          'room.manage',
          'resident.read',
          'resident.manage',
          'membership.read',
          'contract.read',
          'contract.create',
          // Person B — shared Admin & Manager permissions
          'utilities.read',
          'utilities.write',
          'pricing.read',
          'billing.read',
          'billing.manage',
          'payments.manage',
          'debts.read',
          'debts.remind',
          'tickets.read',
          'tickets.manage',
          'notices.read',
          'notices.manage',
          'jobs.read',
          'settings.read',
        ]
      : []),
    ...(normalized === 'admin'
      ? [
          'membership.manage',
          'contract.manage',
          'settings.manage',
          // Person B — Admin-only permissions (docs/ROLES.md)
          'pricing.manage',
          'billing.void',
          'billing.periods.manage',
          'payments.excess.resolve',
          'ledger.manage',
          'reports.read',
          'compliance.manage',
        ]
      : []),
    ...(normalized === 'resident'
      ? [
          'resident.invoices.read',
          'resident.tickets.manage',
          'resident.notices.read',
        ]
      : []),
  ];
}

export interface PortalActorContext {
  user: Prisma.UserGetPayload<{ include: typeof userInclude }>;
  member: Prisma.UserGetPayload<{ include: typeof userInclude }>['memberships'][number];
  tenantId: string;
}

export interface PortalContextHelpers {
  db: PrismaClient;
  actor: (req: Request) => Promise<{
    session: Prisma.SessionGetPayload<{ include: { user: { include: typeof userInclude } } }>;
    user: Prisma.UserGetPayload<{ include: typeof userInclude }>;
  }>;
  context: (req: Request, permission?: string) => Promise<PortalActorContext>;
  mutate: <T>(
    req: Request,
    permission: string,
    fn: (tx: Tx, ctx: PortalActorContext) => Promise<T>,
  ) => Promise<T>;
  audit: (
    tx: Tx,
    ctx: { tenantId: string; user: { id: string } },
    action: string,
    targetId: string,
  ) => Promise<void>;
}

export function createPortalContext(db: PrismaClient): PortalContextHelpers {
  async function actor(req: Request) {
    const hash = digest(String(req.cookies.hkdn_access || ''));
    const session = await db.session.findUnique({
      where: { tokenHash: hash },
      include: { user: { include: userInclude } },
    });
    if (
      !session ||
      session.accessExpiresAt < new Date() ||
      session.expiresAt < new Date() ||
      session.user.status !== 'active'
    ) {
      return fail(401, 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
    }
    return { session, user: session.user };
  }

  async function context(req: Request, permission = 'organization.read'): Promise<PortalActorContext> {
    const { user } = await actor(req);
    const tenantId = uuid.parse(req.get('X-Tenant-Id'));
    const member = user.memberships.find((m) => m.tenantId === tenantId && m.status === 'active');
    if (!member || !permissions(member.role).includes(permission)) {
      return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
    }
    return { user, member, tenantId };
  }

  async function mutate<T>(
    req: Request,
    permission: string,
    fn: (tx: Tx, ctx: PortalActorContext) => Promise<T>,
  ): Promise<T> {
    const ctx = await context(req, permission);
    return db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM Organization WHERE id=${ctx.tenantId} FOR UPDATE`;
        const member = await tx.membership.findUnique({ where: { id: ctx.member.id } });
        if (!member || member.status !== 'active' || !permissions(member.role).includes(permission)) {
          return fail(403, 'Quyền truy cập đã thay đổi.');
        }
        return fn(tx, ctx);
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
  }

  async function audit(
    tx: Tx,
    ctx: { tenantId: string; user: { id: string } },
    action: string,
    targetId: string,
  ) {
    await tx.auditEvent.create({
      data: { tenantId: ctx.tenantId, actorId: ctx.user.id, action, targetId },
    });
  }

  return { db, actor, context, mutate, audit };
}
