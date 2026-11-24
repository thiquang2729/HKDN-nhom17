import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { permissions, Problem, type PortalContextHelpers } from '../../portal/context.js';
import { createPaymentsRouter } from '../payments/payments.routes.js';
import { createBillingRouter } from './billing.routes.js';

const TENANT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PERIOD_ID = '22222222-2222-4222-8222-222222222221';
const ROOM_1_ID = '11111111-1111-4111-8111-111111111111';
const ROOM_2_ID = '11111111-1111-4111-8111-111111111112';
const CONTRACT_1_ID = '33333333-3333-4333-8333-333333333331';
const CONTRACT_2_ID = '33333333-3333-4333-8333-333333333332';
const RESIDENT_1_ID = '44444444-4444-4444-8444-444444444441';
const RESIDENT_2_ID = '44444444-4444-4444-8444-444444444442';
const USER_RESIDENT_1 = '99999999-9999-4999-8999-999999999901';
const USER_ADMIN = '99999999-9999-4999-8999-999999999999';

function createBillingTestHarness() {
  const period = {
    id: PERIOD_ID,
    tenantId: TENANT_ID,
    code: '2026-11',
    label: 'Tháng 11/2026',
    startsOn: new Date('2026-11-01T00:00:00Z'),
    endsOn: new Date('2026-11-30T00:00:00Z'),
    dueOn: new Date('2026-12-05T00:00:00Z'),
    status: 'open',
  };

  const rooms = [
    { id: ROOM_1_ID, tenantId: TENANT_ID, code: 'P.101', floor: 1, operationalStatus: 'available' },
    { id: ROOM_2_ID, tenantId: TENANT_ID, code: 'P.102', floor: 1, operationalStatus: 'available' },
  ];

  const residents = [
    { id: RESIDENT_1_ID, tenantId: TENANT_ID, userId: USER_RESIDENT_1, user: { displayName: 'Nguyễn Văn A' } },
    { id: RESIDENT_2_ID, tenantId: TENANT_ID, userId: 'other-user', user: { displayName: 'Trần Thị B' } },
  ];

  const contracts = [
    {
      id: CONTRACT_1_ID,
      tenantId: TENANT_ID,
      roomId: ROOM_1_ID,
      residentId: RESIDENT_1_ID,
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2026-12-31T00:00:00Z'),
      rentAmountVnd: new Prisma.Decimal(4_000_000),
      status: 'active',
      room: rooms[0]!,
      resident: residents[0]!,
    },
    {
      id: CONTRACT_2_ID,
      tenantId: TENANT_ID,
      roomId: ROOM_2_ID,
      residentId: RESIDENT_2_ID,
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2026-12-31T00:00:00Z'),
      rentAmountVnd: new Prisma.Decimal(3_500_000),
      status: 'active',
      room: rooms[1]!,
      resident: residents[1]!,
    },
  ];

  const readings = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      tenantId: TENANT_ID,
      roomId: ROOM_1_ID,
      billingPeriodId: PERIOD_ID,
      utility: 'electricity',
      previousValue: new Prisma.Decimal(100),
      currentValue: new Prisma.Decimal(200),
      consumption: new Prisma.Decimal(100),
      unit: 'kWh',
      readAt: new Date('2026-11-30T08:00:00Z'),
      evidenceCode: 'IMG_P101_E',
      evidenceDataUrl: 'data:image/png;base64,AA==',
      lockedForBilling: false,
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      tenantId: TENANT_ID,
      roomId: ROOM_1_ID,
      billingPeriodId: PERIOD_ID,
      utility: 'water',
      previousValue: new Prisma.Decimal(10),
      currentValue: new Prisma.Decimal(15),
      consumption: new Prisma.Decimal(5),
      unit: 'm³',
      readAt: new Date('2026-11-30T08:05:00Z'),
      evidenceCode: 'IMG_P101_W',
      evidenceDataUrl: 'data:image/png;base64,AA==',
      lockedForBilling: false,
    },
  ];

  const tariffs = [
    {
      id: 'tar-elec',
      tenantId: TENANT_ID,
      utility: 'electricity',
      pricingMethod: 'fixed',
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validTo: null,
      usedOnIssuedInvoice: false,
      tiers: [{ position: 1, fromQuantity: new Prisma.Decimal(0), toQuantity: null, unitPriceVnd: new Prisma.Decimal(3500) }],
    },
    {
      id: 'tar-water',
      tenantId: TENANT_ID,
      utility: 'water',
      pricingMethod: 'fixed',
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validTo: null,
      usedOnIssuedInvoice: false,
      tiers: [{ position: 1, fromQuantity: new Prisma.Decimal(0), toQuantity: null, unitPriceVnd: new Prisma.Decimal(20000) }],
    },
  ];

  const services = [
    {
      id: 'svc-wifi',
      tenantId: TENANT_ID,
      name: 'Internet & Rác',
      billingBasis: 'per_room',
      active: true,
      rates: [{ id: 'rate-1', amountVnd: new Prisma.Decimal(150_000), usedOnIssuedInvoice: false }],
    },
  ];

  const invoices: Array<Record<string, unknown>> = [];
  const payments: Array<Record<string, unknown>> = [];
  const cashLedger: Array<Record<string, unknown>> = [];
  const auditLogs: Array<{ action: string; targetId: string }> = [];
  let seq = 1;

  const hydrateInvoice = (inv: Record<string, unknown>) => ({
    ...inv,
    room: rooms.find((r) => r.id === inv.roomId)!,
    billingPeriod: period,
    contract: contracts.find((c) => c.id === inv.contractId)!,
    lines: (inv.lines as Array<Record<string, unknown>>).map((l) => ({
      ...l,
      meterReading: readings.find((r) => r.id === l.meterReadingId) ?? null,
    })),
    payments: payments.filter((p) => p.invoiceId === inv.id),
  });

  const fakeDb = {
    billingPeriod: {
      findFirst: async ({ where }: { where: { id: string; tenantId: string } }) =>
        where.id === period.id && where.tenantId === period.tenantId ? period : null,
    },
    contract: {
      findMany: async ({ where }: { where?: { id?: { in: string[] } } }) =>
        contracts.filter((c) => (!where?.id?.in ? true : where.id.in.includes(c.id))),
    },
    resident: {
      findFirst: async ({ where }: { where: { userId: string } }) =>
        residents.find((r) => r.userId === where.userId) ?? null,
    },
    tariffPlan: {
      findFirst: async ({ where }: { where: { utility: string } }) =>
        tariffs.find((t) => t.utility === where.utility) ?? null,
      updateMany: async () => ({ count: 2 }),
    },
    serviceItem: {
      findMany: async () => services,
    },
    serviceRate: {
      updateMany: async () => ({ count: 1 }),
    },
    meterReading: {
      findMany: async () => readings,
      findFirst: async ({ where }: { where: { roomId: string; utility: string } }) =>
        readings.find((r) => r.roomId === where.roomId && r.utility === where.utility) ?? null,
      updateMany: async ({ where, data }: { where: { id: string | { in: string[] } }; data: { lockedForBilling: boolean } }) => {
        const ids = typeof where.id === 'string' ? [where.id] : where.id.in;
        for (const r of readings) {
          if (ids.includes(r.id)) r.lockedForBilling = data.lockedForBilling;
        }
        return { count: ids.length };
      },
    },
    invoiceLine: {
      count: async ({ where }: { where: { meterReadingId: string; invoiceId?: { not: string } } }) => {
        let count = 0;
        for (const inv of invoices) {
          if (inv.status === 'void') continue;
          if (where.invoiceId?.not && inv.id === where.invoiceId.not) continue;
          const lines = inv.lines as Array<{ meterReadingId?: string }>;
          if (lines.some((l) => l.meterReadingId === where.meterReadingId)) count += 1;
        }
        return count;
      },
    },
    invoice: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) =>
        invoices
          .filter((inv) => {
            if (where?.residentId && inv.residentId !== where.residentId) return false;
            if (where?.billingPeriodId && inv.billingPeriodId !== where.billingPeriodId) return false;
            return true;
          })
          .map(hydrateInvoice),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const found = invoices.find((inv) => {
          if (where.id && inv.id !== where.id) return false;
          if (where.contractId && inv.contractId !== where.contractId) return false;
          if (where.billingPeriodId && inv.billingPeriodId !== where.billingPeriodId) return false;
          return true;
        });
        return found ? hydrateInvoice(found) : null;
      },
      aggregate: async () => ({ _sum: { outstandingVnd: null } }),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const createdLines = ((data.lines as { create: Array<Record<string, unknown>> }).create).map(
          (l, idx) => ({ id: `line-${seq}-${idx}`, ...l }),
        );
        const created = {
          id: `66666666-6666-4666-8666-00000000000${seq++}`,
          issuedAt: new Date('2026-11-30T10:00:00Z'),
          version: 1,
          ...data,
          lines: createdLines,
        };
        invoices.push(created);
        return hydrateInvoice(created);
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const inv = invoices.find((i) => i.id === where.id)!;
        if (data.status !== undefined) inv.status = data.status;
        if (data.paidVnd !== undefined) inv.paidVnd = data.paidVnd;
        if (data.outstandingVnd !== undefined) inv.outstandingVnd = data.outstandingVnd;
        if (data.version && typeof data.version === 'object' && 'increment' in data.version) {
          inv.version = (inv.version as number) + 1;
        }
        return hydrateInvoice(inv);
      },
    },
    payment: {
      findUnique: async ({ where }: { where: { tenantId_idempotencyKey: { idempotencyKey: string } } }) =>
        payments.find((p) => p.idempotencyKey === where.tenantId_idempotencyKey.idempotencyKey) ?? null,
      findFirst: async ({ where }: { where: { id: string } }) =>
        payments.find((p) => p.id === where.id) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `77777777-7777-4777-8777-00000000000${seq++}`,
          excessResolved: false,
          excessResolutionNote: null,
          ...data,
        };
        payments.push(created);
        return created;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const p = payments.find((item) => item.id === where.id)!;
        Object.assign(p, data);
        return p;
      },
    },
    cashLedgerEntry: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        cashLedger.push(data);
        return data;
      },
    },
    outboxJob: {
      upsert: async () => ({ id: 'job-1' }),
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
  app.use('/api/v1', createBillingRouter(portal));
  app.use('/api/v1', createPaymentsRouter(portal));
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

  return { app, readings, invoices, payments, cashLedger, auditLogs };
}

describe('billing & manual payments routes (FR.02.1.1 + FR.02.4.1)', () => {
  it('preflights, issues batch, separates pending rooms, locks readings, and enforces manager RBAC on summary', async () => {
    const { app, readings } = createBillingTestHarness();

    // 1. Preflight separates P.101 (ready) and P.102 (missing meter)
    const pre = await request(app)
      .get(`/api/v1/me/invoices/preflight?billingPeriodId=${PERIOD_ID}`)
      .set('x-test-role', 'manager');
    expect(pre.status).toBe(200);
    expect(pre.body.data.tariffsReady).toBe(true);
    expect(pre.body.data.ready).toHaveLength(1);
    expect(pre.body.data.ready[0].roomCode).toBe('P.101');
    // 4,000,000 rent + 100*3,500 elec + 5*20,000 water + 150,000 service = 4,600,000
    expect(pre.body.data.ready[0].estimatedTotalVnd).toBe(4_600_000);
    expect(pre.body.data.pendingMeter).toHaveLength(1);
    expect(pre.body.data.pendingMeter[0].roomCode).toBe('P.102');

    // 2. Batch issuance creates 1 invoice and locks its readings
    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'manager')
      .send({ billingPeriodId: PERIOD_ID });
    expect(batch.status).toBe(201);
    expect(batch.body.data.issued).toHaveLength(1);
    expect(batch.body.data.issued[0].currentTotalVnd).toBe(4_600_000);
    expect(batch.body.data.skippedPendingMeter).toHaveLength(1);
    expect(readings.every((r) => r.lockedForBilling)).toBe(true);

    // 3. Retry batch does not duplicate invoice
    const retry = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'manager')
      .send({ billingPeriodId: PERIOD_ID });
    expect(retry.status).toBe(201);
    expect(retry.body.data.issued).toHaveLength(0);
    expect(retry.body.data.skippedAlreadyIssued).toHaveLength(1);

    // 4. Summary RBAC: manager gets counts ONLY (no revenue/reconciliation totals)
    const managerSummary = await request(app)
      .get('/api/v1/me/invoices/summary')
      .set('x-test-role', 'manager');
    expect(managerSummary.status).toBe(200);
    expect(managerSummary.body.data.counts.total).toBe(1);
    expect(managerSummary.body.data.reconciliationSeries).toBeUndefined();
    expect(managerSummary.body.data.totalIssuedVnd).toBeUndefined();

    // Admin (landlord) gets reconciliationSeries and totals
    const adminSummary = await request(app)
      .get('/api/v1/me/invoices/summary')
      .set('x-test-role', 'landlord');
    expect(adminSummary.status).toBe(200);
    expect(adminSummary.body.data.totalIssuedVnd).toBe(4_600_000);
    expect(adminSummary.body.data.reconciliationSeries).toHaveLength(1);
  });

  it('voids unpaid invoice with ETag check, unlocks readings, and blocks payments on voided invoice', async () => {
    const { app, readings } = createBillingTestHarness();

    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({ billingPeriodId: PERIOD_ID });
    const invoiceId = batch.body.data.issued[0].id as string;

    const detail = await request(app)
      .get(`/api/v1/me/invoices/${invoiceId}`)
      .set('x-test-role', 'landlord');
    expect(detail.status).toBe(200);
    const etag = detail.headers.etag as string;
    expect(etag).toMatch(/^W\/"inv-/);

    // Stale If-Match -> 412
    const staleVoid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'landlord')
      .set('If-Match', 'W/"inv-stale-v99"')
      .send({ reason: 'Sai chỉ số nước' });
    expect(staleVoid.status).toBe(412);

    // Valid void -> 200, status void, readings unlocked
    const voidRes = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'landlord')
      .set('If-Match', etag)
      .send({ reason: 'Sai chỉ số nước cần chốt lại' });
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.status).toBe('void');
    expect(readings.every((r) => !r.lockedForBilling)).toBe(true);

    // Payment on voided invoice -> 409
    const payVoid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .send({
        idempotencyKey: 'pay-void-test-1',
        expectedVersion: 2,
        channel: 'cash',
        amountVnd: 1_000_000,
        reason: 'Thu thử hóa đơn đã hủy',
        evidenceCode: 'BL_VOID_1',
      });
    expect(payVoid.status).toBe(409);
  });

  it('enforces payment idempotency replay vs payload conflict, If-Match, and blocks voiding paid invoice', async () => {
    const { app, cashLedger } = createBillingTestHarness();

    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({ billingPeriodId: PERIOD_ID });
    const invoiceId = batch.body.data.issued[0].id as string;

    // Partial payment with valid idempotencyKey
    const pay1 = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 1,
        channel: 'bank_manual',
        amountVnd: 2_000_000,
        reason: 'Thu đợt 1',
        evidenceCode: 'UNC_001',
      });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.invoice.outstandingVnd).toBe(2_600_000);
    expect(cashLedger).toHaveLength(1);

    // Exact replay returns 200 without duplicating cashLedger
    const replay = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 1,
        channel: 'bank_manual',
        amountVnd: 2_000_000,
        reason: 'Thu đợt 1',
        evidenceCode: 'UNC_001',
      });
    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(cashLedger).toHaveLength(1);

    // Same idempotencyKey with different amount -> 409
    const conflict = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 2,
        channel: 'bank_manual',
        amountVnd: 2_500_000,
        reason: 'Đổi số tiền nhưng trùng key',
        evidenceCode: 'UNC_001',
      });
    expect(conflict.status).toBe(409);

    // Cannot void invoice that already has a payment -> 409
    const voidPaid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'landlord')
      .send({ reason: 'Thử hủy hóa đơn đã thu tiền' });
    expect(voidPaid.status).toBe(409);

    // Resident can view own invoice and PDF, blocked from operator list
    const resListBlocked = await request(app)
      .get('/api/v1/me/invoices')
      .set('x-test-role', 'resident');
    expect(resListBlocked.status).toBe(403);

    const resOwn = await request(app)
      .get('/api/v1/me/resident/invoices')
      .set('x-test-role', 'resident');
    expect(resOwn.status).toBe(200);
    expect(resOwn.body.data).toHaveLength(1);
    expect(resOwn.body.data[0].lines[1].meterEvidence.evidenceCode).toBe('IMG_P101_E');
  });
});
