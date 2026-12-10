import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { permissions, Problem, type PortalContextHelpers } from '../../portal/context.js';
import { createDebtsRouter } from './debts.routes.js';

const TENANT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROOM_1_ID = '11111111-1111-4111-8111-111111111111';
const ROOM_2_ID = '11111111-1111-4111-8111-111111111112';
const INV_OVERDUE_ID = '66666666-6666-4666-8666-000000000001';
const INV_PARTIAL_ID = '66666666-6666-4666-8666-000000000002';
const INV_VOID_ID = '66666666-6666-4666-8666-000000000003';
const INV_PAID_ID = '66666666-6666-4666-8666-000000000004';
const RESIDENT_1_ID = '44444444-4444-4444-8444-444444444441';
const RESIDENT_2_ID = '44444444-4444-4444-8444-444444444442';
const USER_RESIDENT_1 = '99999999-9999-4999-8999-999999999901';
const USER_ADMIN = '99999999-9999-4999-8999-999999999999';

function createDebtsTestHarness() {
  const period = {
    id: '22222222-2222-4222-8222-222222222221',
    code: '2026-10',
    label: 'Tháng 10/2026',
  };

  const rooms = [
    { id: ROOM_1_ID, code: 'P.101' },
    { id: ROOM_2_ID, code: 'P.102' },
  ];

  const residents = [
    { id: RESIDENT_1_ID, tenantId: TENANT_ID, userId: USER_RESIDENT_1 },
    { id: RESIDENT_2_ID, tenantId: TENANT_ID, userId: 'other-user' },
  ];

  const payments: Array<Record<string, unknown>> = [
    {
      id: '77777777-7777-4777-8777-000000000001',
      tenantId: TENANT_ID,
      invoiceId: INV_PARTIAL_ID,
      channel: 'bank_manual',
      amountVnd: new Prisma.Decimal(2_500_000),
      allocatedVnd: new Prisma.Decimal(2_000_000),
      excessVnd: new Prisma.Decimal(500_000),
      receivedAt: new Date('2026-11-10T10:00:00Z'),
      evidenceCode: 'UNC_EX_001',
      actorName: 'Quản lý',
      excessResolved: false,
      excessResolutionNote: null,
    },
  ];

  const reminders: Array<Record<string, unknown>> = [];
  const notices: Array<Record<string, unknown>> = [];
  const outboxJobs: Array<Record<string, unknown>> = [];
  const auditLogs: Array<{ action: string; targetId: string }> = [];
  let seq = 1;

  // Use dates well in the past/future relative to 2026-11-24
  const invoices: Array<Record<string, unknown>> = [
    {
      id: INV_OVERDUE_ID,
      tenantId: TENANT_ID,
      invoiceNumber: 'INV-202610-P101',
      roomId: ROOM_1_ID,
      contractId: '33333333-3333-4333-8333-333333333331',
      residentId: RESIDENT_1_ID,
      primaryPayerName: 'Nguyễn Văn A',
      billingPeriodId: period.id,
      issuedAt: new Date('2026-10-31T08:00:00Z'),
      dueOn: new Date('2026-11-05T00:00:00Z'),
      currentTotalVnd: new Prisma.Decimal(4_500_000),
      priorDebtDisplayVnd: new Prisma.Decimal(0),
      paidVnd: new Prisma.Decimal(0),
      outstandingVnd: new Prisma.Decimal(4_500_000),
      status: 'issued',
      version: 1,
    },
    {
      id: INV_PARTIAL_ID,
      tenantId: TENANT_ID,
      invoiceNumber: 'INV-202610-P102',
      roomId: ROOM_2_ID,
      contractId: '33333333-3333-4333-8333-333333333332',
      residentId: RESIDENT_2_ID,
      primaryPayerName: 'Trần Thị B',
      billingPeriodId: period.id,
      issuedAt: new Date('2026-11-20T08:00:00Z'),
      dueOn: new Date('2099-12-15T00:00:00Z'),
      currentTotalVnd: new Prisma.Decimal(3_500_000),
      priorDebtDisplayVnd: new Prisma.Decimal(0),
      paidVnd: new Prisma.Decimal(2_000_000),
      outstandingVnd: new Prisma.Decimal(1_500_000),
      status: 'partially_paid',
      version: 2,
    },
    {
      id: INV_VOID_ID,
      tenantId: TENANT_ID,
      invoiceNumber: 'INV-202610-VOID',
      roomId: ROOM_2_ID,
      contractId: '33333333-3333-4333-8333-333333333332',
      residentId: RESIDENT_2_ID,
      primaryPayerName: 'Trần Thị B',
      billingPeriodId: period.id,
      issuedAt: new Date('2026-10-31T08:00:00Z'),
      dueOn: new Date('2026-11-05T00:00:00Z'),
      currentTotalVnd: new Prisma.Decimal(3_500_000),
      priorDebtDisplayVnd: new Prisma.Decimal(0),
      paidVnd: new Prisma.Decimal(0),
      outstandingVnd: new Prisma.Decimal(3_500_000),
      status: 'void',
      version: 2,
    },
    {
      id: INV_PAID_ID,
      tenantId: TENANT_ID,
      invoiceNumber: 'INV-202609-P101',
      roomId: ROOM_1_ID,
      contractId: '33333333-3333-4333-8333-333333333331',
      residentId: RESIDENT_1_ID,
      primaryPayerName: 'Nguyễn Văn A',
      billingPeriodId: period.id,
      issuedAt: new Date('2026-09-30T08:00:00Z'),
      dueOn: new Date('2026-10-05T00:00:00Z'),
      currentTotalVnd: new Prisma.Decimal(4_000_000),
      priorDebtDisplayVnd: new Prisma.Decimal(0),
      paidVnd: new Prisma.Decimal(4_000_000),
      outstandingVnd: new Prisma.Decimal(0),
      status: 'paid',
      version: 2,
    },
  ];

  const hydrateInvoice = (inv: Record<string, unknown>) => ({
    ...inv,
    room: rooms.find((r) => r.id === inv.roomId)!,
    billingPeriod: period,
    payments: payments.filter(
      (p) => p.invoiceId === inv.id && Number(p.excessVnd) > 0 && !p.excessResolved,
    ),
    reminders: reminders.filter((r) => r.invoiceId === inv.id),
  });

  const fakeDb = {
    notice: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        notices.push(data);
        return data;
      },
    },
    resident: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        residents.filter(resident => where.id.in.includes(resident.id))
          .map(resident => ({ ...resident, user: { displayName: 'Cư dân' } })),
      findFirst: async ({ where }: { where: { userId: string } }) =>
        residents.find((r) => r.userId === where.userId) ?? null,
    },
    invoice: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) =>
        invoices
          .filter((inv) => {
            if (where?.residentId && inv.residentId !== where.residentId) return false;
            if (where?.id && typeof where.id === 'object' && 'in' in where.id) {
              if (!(where.id as { in: string[] }).in.includes(inv.id as string)) return false;
            }
            if (where?.status && typeof where.status === 'object' && 'notIn' in where.status) {
              if ((where.status as { notIn: string[] }).notIn.includes(inv.status as string)) {
                return false;
              }
            }
            if (where?.outstandingVnd && typeof where.outstandingVnd === 'object' && 'gt' in where.outstandingVnd) {
              if (Number(inv.outstandingVnd) <= (where.outstandingVnd as { gt: number }).gt) {
                return false;
              }
            }
            return true;
          })
          .map(hydrateInvoice),
      findFirst: async ({ where }: { where: { id: string } }) => {
        const found = invoices.find((inv) => inv.id === where.id);
        return found ? hydrateInvoice(found) : null;
      },
    },
    payment: {
      count: async ({ where }: { where?: { excessResolved?: boolean } }) =>
        payments.filter(
          (p) =>
            Number(p.excessVnd) > 0 &&
            (where?.excessResolved === undefined || p.excessResolved === where.excessResolved),
        ).length,
      findMany: async ({ where }: { where?: { excessResolved?: boolean } }) =>
        payments
          .filter(
            (p) =>
              Number(p.excessVnd) > 0 &&
              (where?.excessResolved === undefined || p.excessResolved === where.excessResolved),
          )
          .map((p) => {
            const inv = invoices.find((i) => i.id === p.invoiceId)!;
            return {
              ...p,
              invoice: hydrateInvoice(inv),
            };
          }),
    },
    debtReminder: {
      findMany: async ({ where }: { where?: { invoiceId?: string | { in: string[] }; sentAt?: { gt: Date } } }) =>
        reminders
          .filter((r) => {
            if (typeof where?.invoiceId === 'string' && r.invoiceId !== where.invoiceId) return false;
            if (typeof where?.invoiceId === 'object' && !where.invoiceId.in.includes(String(r.invoiceId))) return false;
            return !where?.sentAt || (r.sentAt as Date) > where.sentAt.gt;
          })
          .map((r) => {
            const inv = invoices.find((i) => i.id === r.invoiceId)!;
            return {
              ...r,
              invoice: hydrateInvoice(inv),
            };
          }),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `88888888-8888-4888-8888-00000000000${seq++}`,
          sentAt: new Date(),
          ...data,
        };
        reminders.push(created);
        return created;
      },
    },
    outboxJob: {
      findUnique: async ({
        where,
      }: {
        where: { tenantId_idempotencyKey: { idempotencyKey: string } };
      }) =>
        outboxJobs.find((j) => j.idempotencyKey === where.tenantId_idempotencyKey.idempotencyKey) ??
        null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = { id: `job-${seq++}`, ...data };
        outboxJobs.push(created);
        return created;
      },
    },
  };

  const portal: PortalContextHelpers = {
    db: fakeDb as unknown as PortalContextHelpers['db'],
    actor: async () => {
      throw new Error('not used');
    },
    context: async (req, permission = 'organization.read') => {
      const role = req.get('x-test-role') ?? 'landlord';
      if (!permissions(role).includes(permission)) {
        throw new Problem(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: {
          id: role === 'resident' ? USER_RESIDENT_1 : USER_ADMIN,
          displayName: role === 'manager' ? 'Quản lý' : 'Chủ cơ sở',
        } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['user'],
        member: {
          role,
          tenant: { name: 'Nhà trọ HKDN', address: '123 Đường ABC' },
        } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['member'],
      };
    },
    mutate: async (req, permission, fn) => {
      const ctx = await portal.context(req, permission);
      return fn(fakeDb as unknown as Parameters<typeof fn>[0], ctx);
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/v1', createDebtsRouter(portal));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    if (err instanceof ZodError) {
      res.status(422).json({ detail: err.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' });
      return;
    }
    res.status(500).json({ detail: 'Internal error' });
  };
  app.use(errorHandler);

  return { app, reminders, outboxJobs, auditLogs, notices };
}

describe('debts routes (FR.02.3.1)', () => {
  it('excludes void/paid invoices, sorts overdue first, and enforces strict RBAC on summary totals', async () => {
    const { app } = createDebtsTestHarness();

    // Admin gets totals + pendingExcessCount
    const adminRes = await request(app).get('/api/v1/me/debts').set('x-test-role', 'landlord');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.items).toHaveLength(2);
    expect(adminRes.body.data.items[0].invoiceId).toBe(INV_OVERDUE_ID);
    expect(adminRes.body.data.items[0].status).toBe('overdue');
    expect(adminRes.body.data.items[1].invoiceId).toBe(INV_PARTIAL_ID);
    expect(adminRes.body.data.items[1].status).toBe('partially_paid');
    expect(adminRes.body.data.summary).toMatchObject({
      unpaidCount: 2,
      overdueCount: 1,
      partialCount: 1,
      totalOutstandingVnd: 6_000_000,
      totalOverdueVnd: 4_500_000,
      partialRemainingVnd: 1_500_000,
      pendingExcessCount: 1,
    });

    // Manager gets counts ONLY (no building-wide VND totals)
    const managerRes = await request(app)
      .get('/api/v1/me/debts?overdueOnly=true')
      .set('x-test-role', 'manager');
    expect(managerRes.status).toBe(200);
    expect(managerRes.body.data.items).toHaveLength(1);
    expect(managerRes.body.data.summary.unpaidCount).toBe(2);
    expect(managerRes.body.data.summary.totalOutstandingVnd).toBeUndefined();
    expect(managerRes.body.data.summary.totalOverdueVnd).toBeUndefined();
    expect(managerRes.body.data.summary.pendingExcessCount).toBeUndefined();

    // Resident is blocked from operator /me/debts, sees only own debt via /me/resident/debts
    const residentBlocked = await request(app)
      .get('/api/v1/me/debts')
      .set('x-test-role', 'resident');
    expect(residentBlocked.status).toBe(403);

    const residentOwn = await request(app)
      .get('/api/v1/me/resident/debts')
      .set('x-test-role', 'resident');
    expect(residentOwn.status).toBe(200);
    expect(residentOwn.body.data.items).toHaveLength(1);
    expect(residentOwn.body.data.items[0].invoiceId).toBe(INV_OVERDUE_ID);
    expect(residentOwn.body.data.summary.totalOutstandingVnd).toBe(4_500_000);
  });

  it('sends single and batch reminders, blocks void/paid invoices, and supports Idempotency-Key replay', async () => {
    const { app, reminders, outboxJobs, auditLogs } = createDebtsTestHarness();

    // Reject void invoice -> 409
    const voidRes = await request(app)
      .post('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager')
      .send({ invoiceId: INV_VOID_ID, reason: 'Thử nhắc hóa đơn đã hủy' });
    expect(voidRes.status).toBe(409);

    // Reject fully paid invoice -> 409
    const paidRes = await request(app)
      .post('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager')
      .send({ invoiceId: INV_PAID_ID, reason: 'Thử nhắc hóa đơn đã thu đủ' });
    expect(paidRes.status).toBe(409);

    // Scoped overdue batch reminder with Idempotency-Key
    const batch1 = await request(app)
      .post('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager')
      .set('Idempotency-Key', 'remind-batch-001')
      .send({
        scope: 'overdue',
        channel: 'in_app',
        reason: 'Nhắc thanh toán hóa đơn quá hạn kỳ 10/2026',
      });
    expect(batch1.status).toBe(201);
    expect(batch1.body.data.sentCount).toBe(1);
    expect(batch1.body.data.reminders[0].invoiceId).toBe(INV_OVERDUE_ID);
    expect(reminders).toHaveLength(1);
    expect(outboxJobs.some((j) => j.jobType === 'debt_reminder')).toBe(true);
    expect(auditLogs.some((a) => a.action === 'debts.reminder.sent')).toBe(true);

    // Exact replay with same Idempotency-Key returns 200 without creating duplicate reminder
    const batchReplay = await request(app)
      .post('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager')
      .set('Idempotency-Key', 'remind-batch-001')
      .send({
        scope: 'overdue',
        channel: 'in_app',
        reason: 'Nhắc thanh toán hóa đơn quá hạn kỳ 10/2026',
      });
    expect(batchReplay.status).toBe(200);
    expect(batchReplay.body.data.idempotentReplay).toBe(true);
    expect(reminders).toHaveLength(1);

    // Reminder history endpoint
    const history = await request(app)
      .get('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager');
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].invoiceNumber).toBe('INV-202610-P101');
  });

  it('publishes a private resident notice and blocks retries for 72 hours', async () => {
    const { app, reminders, notices } = createDebtsTestHarness();
    const send = () => request(app).post('/api/v1/me/debts/reminders')
      .set('x-test-role', 'manager')
      .send({ invoiceId: INV_OVERDUE_ID, channel: 'in_app', reason: 'Nhắc cư dân thanh toán hóa đơn' });

    expect((await send()).status).toBe(201);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      status: 'published',
      targetScope: 'selected_residents',
      recipients: { create: { residentId: RESIDENT_1_ID, userId: USER_RESIDENT_1 } },
    });
    expect((await send()).status).toBe(429);
    expect(notices).toHaveLength(1);
    reminders[0]!.sentAt = new Date(Date.now() - 72 * 60 * 60 * 1000);
    expect((await send()).status).toBe(201);
    expect(notices).toHaveLength(2);
  });

  it('restricts GET /me/payment-exceptions strictly to Admin (landlord)', async () => {
    const { app } = createDebtsTestHarness();

    const managerBlocked = await request(app)
      .get('/api/v1/me/payment-exceptions')
      .set('x-test-role', 'manager');
    expect(managerBlocked.status).toBe(403);

    const residentBlocked = await request(app)
      .get('/api/v1/me/payment-exceptions')
      .set('x-test-role', 'resident');
    expect(residentBlocked.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/v1/me/payment-exceptions')
      .set('x-test-role', 'landlord');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.pendingCount).toBe(1);
    expect(adminRes.body.data.totalPendingExcessVnd).toBe(500_000);
    expect(adminRes.body.data.items[0].invoiceNumber).toBe('INV-202610-P102');
  });
});
