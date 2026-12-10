import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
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
      evidenceFileId: '77777777-7777-4777-8777-777777777701',
      evidenceFile: {
        id: '77777777-7777-4777-8777-777777777701',
        objectKey: `hkdn/${TENANT_ID}/meter_evidence/2026/11/elec.png`,
        status: 'available',
      },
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
      evidenceFileId: '77777777-7777-4777-8777-777777777702',
      evidenceFile: {
        id: '77777777-7777-4777-8777-777777777702',
        objectKey: `hkdn/${TENANT_ID}/meter_evidence/2026/11/water.png`,
        status: 'available',
      },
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
      code: 'hkdn-deposit-wifi',
      tenantId: TENANT_ID,
      name: 'Internet & Rác',
      billingBasis: 'per_room',
      active: true,
      rates: [{ id: 'rate-1', amountVnd: new Prisma.Decimal(150_000), usedOnIssuedInvoice: false }],
    },
  ];

  const contractServices: Array<{ contractId: string; serviceId: string; quantity: number }> = [
    { contractId: CONTRACT_1_ID, serviceId: 'svc-wifi', quantity: 1 },
  ];

  const tickets: Array<{
    id: string;
    tenantId: string;
    ticketNumber: string;
    roomId: string;
    contractId: string | null;
    title: string;
    status: string;
    costAllocation: string;
    surchargeStatus: string;
    surchargeInvoiceId: string | null;
    costVnd: Prisma.Decimal;
    createdAt: Date;
  }> = [];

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

  const paymentRequests: Array<Record<string, unknown>> = [];
  const generatedNotices: Array<Record<string,unknown>> = [];
  const fakeDb = {
    notice: {create: async ({data}:{data:Record<string,unknown>})=>{generatedNotices.push(data);return data;},updateMany:async()=>({count:1})},
    paymentRequest: {
      findFirst: async ({where}:{where:Record<string,unknown>}) => paymentRequests.find(item=>Object.entries(where).every(([key,value])=>item[key]===value))??null,
      create: async ({data}:{data:Record<string,unknown>}) => {const item={id:"88888888-8888-4888-8888-888888888888",status:"pending",createdAt:new Date(),...data};paymentRequests.push(item);return item;},
      update: async ({where,data}:{where:{id:string};data:Record<string,unknown>})=>{const item=paymentRequests.find(x=>x.id===where.id)!;Object.assign(item,data);return item;},
    },
    billingPeriod: {
      findFirst: async ({ where }: { where: { id?: string; code?: string; tenantId: string } }) =>
        (where.id === period.id || where.code === period.code) && where.tenantId === period.tenantId ? period : null,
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
    contractService: {
      findMany: async () => contractServices,
    },
    serviceRate: {
      updateMany: async () => ({ count: 1 }),
    },
    ticket: {
      findMany: async ({
        where,
      }: {
        where?: {
          contractId?: string;
          costAllocation?: string;
          surchargeStatus?: string;
        };
      }) =>
        tickets.filter((t) => {
          if (where?.contractId && t.contractId !== where.contractId) return false;
          if (where?.costAllocation && t.costAllocation !== where.costAllocation) return false;
          if (where?.surchargeStatus && t.surchargeStatus !== where.surchargeStatus) return false;
          if (t.status === 'cancelled') return false;
          return Number(t.costVnd) > 0;
        }),
      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: { in: string[] }; surchargeInvoiceId?: string };
        data: { surchargeStatus: string; surchargeInvoiceId: string | null };
      }) => {
        let count = 0;
        for (const t of tickets) {
          const matchId = where.id?.in ? where.id.in.includes(t.id) : false;
          const matchInv = where.surchargeInvoiceId
            ? t.surchargeInvoiceId === where.surchargeInvoiceId
            : false;
          if (matchId || matchInv) {
            t.surchargeStatus = data.surchargeStatus;
            t.surchargeInvoiceId = data.surchargeInvoiceId;
            count += 1;
          }
        }
        return { count };
      },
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
            const st = where?.status as { not?: string; notIn?: string[] } | string | undefined;
            if (typeof st === 'string' && inv.status !== st) return false;
            if (typeof st === 'object' && st?.not && inv.status === st.not) return false;
            if (typeof st === 'object' && st?.notIn && st.notIn.includes(String(inv.status))) return false;
            return true;
          })
          .map(hydrateInvoice),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const found = invoices.find((inv) => {
          if (where.residentId && inv.residentId !== where.residentId) return false;
          if (where.id && inv.id !== where.id) return false;
          if (where.invoiceNumber && inv.invoiceNumber !== where.invoiceNumber) return false;
          if (where.contractId && inv.contractId !== where.contractId) return false;
          if (where.billingPeriodId && inv.billingPeriodId !== where.billingPeriodId) return false;
          const st = where.status as { not?: string } | string | undefined;
          if (typeof st === 'string' && inv.status !== st) return false;
          if (typeof st === 'object' && st?.not && inv.status === st.not) return false;
          return true;
        });
        return found ? hydrateInvoice(found) : null;
      },
      aggregate: async () => ({ _sum: { outstandingVnd: null } }),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (invoices.some((i) => i.invoiceNumber === data.invoiceNumber)) {
          throw new Error(`Duplicate invoiceNumber: ${String(data.invoiceNumber)}`);
        }
        if (
          data.activeSlotKey &&
          invoices.some((i) => i.activeSlotKey === data.activeSlotKey)
        ) {
          throw new Error(`Duplicate activeSlotKey: ${String(data.activeSlotKey)}`);
        }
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
        if (data.activeSlotKey !== undefined) inv.activeSlotKey = data.activeSlotKey;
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
      findFirst: async ({ where }: { where: { id?: string; externalReference?: string } }) =>
        payments.find((p) => {
          if (where.id && p.id !== where.id) return false;
          if (where.externalReference && p.externalReference !== where.externalReference) return false;
          return Boolean(where.id || where.externalReference);
        }) ?? null,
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
        const created = { id: `ledger-${seq++}`, ...data };
        cashLedger.push(created);
        return created;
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

  return { app, contracts, contractServices, tariffs, tickets, readings, invoices, payments, cashLedger, auditLogs, paymentRequests, generatedNotices };
}

describe('billing & manual payments routes (FR.02.1.1 + FR.02.4.1)', () => {
  it('preflights, issues batch, separates pending rooms, locks readings, and enforces manager RBAC on preflight & summary', async () => {
    const { app, readings } = createBillingTestHarness();

    // 1. Preflight separates P.101 (ready) and P.102 (missing meter); hides estimatedTotalVnd from manager (H2)
    const pre = await request(app)
      .get(`/api/v1/me/invoices/preflight?billingPeriodId=${PERIOD_ID}`)
      .set('x-test-role', 'manager');
    expect(pre.status).toBe(200);
    expect(pre.body.data.tariffsReady).toBe(true);
    expect(pre.body.data.ready).toHaveLength(1);
    expect(pre.body.data.ready[0].roomCode).toBe('P.101');
    expect(pre.body.data.ready[0].estimatedTotalVnd).toBeUndefined();
    expect(pre.body.data.pendingMeter).toHaveLength(1);
    expect(pre.body.data.pendingMeter[0].roomCode).toBe('P.102');

    // Admin (landlord) preflight receives estimatedTotalVnd = 4,000,000 + 350,000 + 100,000 + 150,000 = 4,600,000
    const preAdmin = await request(app)
      .get(`/api/v1/me/invoices/preflight?billingPeriodId=${PERIOD_ID}`)
      .set('x-test-role', 'landlord');
    expect(preAdmin.status).toBe(200);
    expect(preAdmin.body.data.ready[0].estimatedTotalVnd).toBe(4_600_000);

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

    // Manager is forbidden from voiding invoices (H1 -> 403)
    const managerVoid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'manager')
      .set('If-Match', etag)
      .send({ reason: 'Manager thử hủy hóa đơn' });
    expect(managerVoid.status).toBe(403);

    // Missing If-Match -> 412 (H1)
    const noIfMatchVoid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'landlord')
      .send({ reason: 'Thiếu If-Match' });
    expect(noIfMatchVoid.status).toBe(412);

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
      .set('If-Match', `W/"inv-${invoiceId}-v2"`)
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

  it('enforces payment idempotency replay vs payload conflict, mandatory If-Match, externalReference uniqueness, and blocks voiding paid invoice (H10)', async () => {
    const { app, cashLedger } = createBillingTestHarness();

    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({ billingPeriodId: PERIOD_ID });
    const invoiceId = batch.body.data.issued[0].id as string;
    const v1Etag = `W/"inv-${invoiceId}-v1"`;
    const v2Etag = `W/"inv-${invoiceId}-v2"`;

    // Missing If-Match or wildcard If-Match -> 412 (H10)
    const missingIfMatch = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .send({
        idempotencyKey: 'pay-no-etag',
        expectedVersion: 1,
        channel: 'cash',
        amountVnd: 500_000,
        reason: 'Thiếu If-Match',
        evidenceCode: 'BL_001',
      });
    expect(missingIfMatch.status).toBe(412);

    const wildcardIfMatch = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', '*')
      .send({
        idempotencyKey: 'pay-wildcard-etag',
        expectedVersion: 1,
        channel: 'cash',
        amountVnd: 500_000,
        reason: 'Wildcard If-Match',
        evidenceCode: 'BL_001',
      });
    expect(wildcardIfMatch.status).toBe(412);

    // Partial payment with valid If-Match and externalReference
    const pay1 = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', v1Etag)
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 1,
        channel: 'bank_manual',
        amountVnd: 2_000_000,
        externalReference: 'FT26330999888',
        reason: 'Thu đợt 1',
        evidenceCode: 'UNC_001',
      });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.invoice.outstandingVnd).toBe(2_600_000);
    expect(cashLedger).toHaveLength(1);

    // Exact replay returns 200 without duplicating cashLedger (even before If-Match check)
    const replay = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', v1Etag)
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 1,
        channel: 'bank_manual',
        amountVnd: 2_000_000,
        externalReference: 'FT26330999888',
        reason: 'Thu đợt 1',
        evidenceCode: 'UNC_001',
      });
    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(cashLedger).toHaveLength(1);

    // Same idempotencyKey with different amount or channel -> 409
    const conflict = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', v2Etag)
      .send({
        idempotencyKey: 'pay-key-0001',
        expectedVersion: 2,
        channel: 'bank_manual',
        amountVnd: 2_500_000,
        externalReference: 'FT26330999888',
        reason: 'Đổi số tiền nhưng trùng key',
        evidenceCode: 'UNC_001',
      });
    expect(conflict.status).toBe(409);

    // Different idempotencyKey with duplicate externalReference -> 409 (H10)
    const dupRef = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', v2Etag)
      .send({
        idempotencyKey: 'pay-key-0002',
        expectedVersion: 2,
        channel: 'bank_manual',
        amountVnd: 600_000,
        externalReference: 'FT26330999888',
        reason: 'Nhập lại cùng mã giao dịch ngân hàng',
        evidenceCode: 'UNC_002',
      });
    expect(dupRef.status).toBe(409);

    // Cannot void invoice that already has a payment -> 409
    const voidPaid = await request(app)
      .post(`/api/v1/me/invoices/${invoiceId}/void`)
      .set('x-test-role', 'landlord')
      .set('If-Match', v2Etag)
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

  it('excludes old repair surcharges on issue and reissue while splitting shared room costs', async () => {
    const { app, contracts, contractServices, tickets } = createBillingTestHarness();

    // Add a second co-tenant contract on ROOM_1_ID (P.101)
    const CONTRACT_1B_ID = '33333333-3333-4333-8333-333333333339';
    contracts.push({
      id: CONTRACT_1B_ID,
      tenantId: TENANT_ID,
      roomId: ROOM_1_ID,
      residentId: RESIDENT_2_ID,
      startsOn: new Date('2026-06-01T00:00:00Z'),
      endsOn: new Date('2026-12-31T00:00:00Z'),
      rentAmountVnd: new Prisma.Decimal(4_000_000),
      status: 'active',
      room: contracts[0]!.room,
      resident: contracts[1]!.resident,
    });
    contractServices.push({ contractId: CONTRACT_1B_ID, serviceId: 'svc-wifi', quantity: 1 });

    // Add an unbilled surcharge ticket of 200,000 VND on CONTRACT_1_ID
    tickets.push({
      id: '88888888-8888-4888-8888-888888888801',
      tenantId: TENANT_ID,
      ticketNumber: 'TK-0001',
      roomId: ROOM_1_ID,
      contractId: CONTRACT_1_ID,
      title: 'Thay khóa cửa hỏng do làm gãy chìa',
      status: 'completed',
      costAllocation: 'surcharge',
      surchargeStatus: 'unbilled',
      surchargeInvoiceId: null,
      costVnd: new Prisma.Decimal(200_000),
      createdAt: new Date('2026-11-15T00:00:00Z'),
    });

    // Issue batch for both co-tenants in P.101 -> shared costs (elec 350k + water 100k + wifi 150k = 600k) split 50/50 = 300k each!
    const batch1 = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({
        billingPeriodId: PERIOD_ID,
        contractIds: [CONTRACT_1_ID, CONTRACT_1B_ID],
      });
    expect(batch1.status).toBe(201);
    expect(batch1.body.data.issued).toHaveLength(2);

    const invA = batch1.body.data.issued.find(
      (i: { contractId: string }) => i.contractId === CONTRACT_1_ID,
    );
    const invB = batch1.body.data.issued.find(
      (i: { contractId: string }) => i.contractId === CONTRACT_1B_ID,
    );
    expect(invA.invoiceNumber).toBe('INV-202611-P101-S1');
    expect(invB.invoiceNumber).toBe('INV-202611-P101-S2');
    // Contract 1: rent 4,000,000 + shared 300,000 = 4,300,000
    expect(invA.currentTotalVnd).toBe(4_300_000);
    // Contract 1B: rent 4,000,000 + shared 300,000 = 4,300,000
    expect(invB.currentTotalVnd).toBe(4_300_000);
    expect(tickets[0]!.surchargeStatus).toBe('unbilled');
    expect(tickets[0]!.surchargeInvoiceId).toBeNull();

    // Void invA -> clears activeSlotKey
    const voidRes = await request(app)
      .post(`/api/v1/me/invoices/${invA.id}/void`)
      .set('x-test-role', 'landlord')
      .set('If-Match', `W/"inv-${invA.id}-v1"`)
      .send({ reason: 'Nhập sai chỉ số nước' });
    expect(voidRes.status).toBe(200);
    expect(tickets[0]!.surchargeStatus).toBe('unbilled');
    expect(tickets[0]!.surchargeInvoiceId).toBeNull();

    // Re-issue replacement invoice for CONTRACT_1_ID -> succeeds with -R2 suffix without a repair charge
    const batch2 = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({
        billingPeriodId: PERIOD_ID,
        contractIds: [CONTRACT_1_ID],
      });
    expect(batch2.status).toBe(201);
    expect(batch2.body.data.issued).toHaveLength(1);
    const reissued = batch2.body.data.issued[0];
    expect(reissued.invoiceNumber).toBe('INV-202611-P101-S1-R2');
    expect(reissued.currentTotalVnd).toBe(4_300_000);
    expect(tickets[0]!.surchargeStatus).toBe('unbilled');
    expect(tickets[0]!.surchargeInvoiceId).toBeNull();
  });

  it('records cash outflow when refunding excess payment and locks resolved excess against re-mutation (C5)', async () => {
    const { app, cashLedger } = createBillingTestHarness();

    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({ billingPeriodId: PERIOD_ID, contractIds: [CONTRACT_1_ID] });
    const inv = batch.body.data.issued[0];
    expect(inv.currentTotalVnd).toBe(4_600_000);

    // Overpay 5,000,000 -> excess 400,000
    const overpay = await request(app)
      .post(`/api/v1/me/invoices/${inv.id}/payments`)
      .set('x-test-role', 'manager')
      .set('If-Match', `W/"inv-${inv.id}-v1"`)
      .send({
        idempotencyKey: 'pay-excess-01',
        expectedVersion: 1,
        channel: 'cash',
        amountVnd: 5_000_000,
        reason: 'Khách đưa chẵn 5 triệu',
        evidenceCode: 'PT_CASH_01',
      });
    expect(overpay.status).toBe(201);
    expect(overpay.body.data.payment.excessVnd).toBe(400_000);
    expect(cashLedger).toHaveLength(1);

    const paymentId = overpay.body.data.payment.id as string;

    // Resolve excess as refund -> writes -400,000 outflow entry to CashLedgerEntry
    const resolve1 = await request(app)
      .patch(`/api/v1/me/payments/${paymentId}/resolve-excess`)
      .set('x-test-role', 'landlord')
      .send({ note: 'Đã hoàn 400k tiền mặt cho cư dân' });
    expect(resolve1.status).toBe(200);
    expect(resolve1.body.data.excessResolved).toBe(true);
    expect(resolve1.body.data.refundLedgerEntryId).toBeTruthy();
    expect(cashLedger).toHaveLength(2);
    expect(cashLedger[1]?.direction).toBe('out');
    expect(Number(cashLedger[1]?.amountVnd)).toBe(400_000);

    // Attempting to overwrite already-resolved excess -> 409
    const resolve2 = await request(app)
      .patch(`/api/v1/me/payments/${paymentId}/resolve-excess`)
      .set('x-test-role', 'landlord')
      .send({ note: 'Cố sửa đè ghi chú đã khóa' });
    expect(resolve2.status).toBe(409);
  });

  it('only bills subscribed ContractService items (H6), emits per-tier prorated lines (H7), and exports binary PDF (H8)', async () => {
    const { app, contracts, contractServices, tariffs } = createBillingTestHarness();

    // Remove svc-wifi subscription -> contract should NOT be charged 150,000 VND
    contractServices.length = 0;

    // Mid-month move-in: Nov 16..Nov 30 = 15/30 days (50% proration)
    contracts[0]!.startsOn = new Date('2026-11-16T00:00:00Z');

    // Switch electricity to tiered tariff: 0..50 @ 2000, >50 @ 3500
    // With 15/30 proration, Tier 1 scales to 0..25 kWh!
    // Consumption = 100 kWh -> Tier 1: 25 * 2000 = 50,000; Tier 2: 75 * 3500 = 262,500 -> Total elec = 312,500
    tariffs[0]!.pricingMethod = 'tiered';
    tariffs[0]!.tiers = [
      { position: 1, fromQuantity: new Prisma.Decimal(0), toQuantity: new Prisma.Decimal(50), unitPriceVnd: new Prisma.Decimal(2000) },
      { position: 2, fromQuantity: new Prisma.Decimal(50), toQuantity: null, unitPriceVnd: new Prisma.Decimal(3500) },
    ];

    const preflight = await request(app).get('/api/v1/me/invoices/preflight?billingPeriodId=' + PERIOD_ID).set('x-test-role', 'landlord');
    expect(preflight.status).toBe(200);
    expect(preflight.body.data.ready[0].estimatedTotalVnd).toBe(4_412_500);

    const batch = await request(app)
      .post('/api/v1/me/invoices/batch')
      .set('x-test-role', 'landlord')
      .send({ billingPeriodId: PERIOD_ID, contractIds: [CONTRACT_1_ID] });
    expect(batch.status).toBe(201);
    const inv = batch.body.data.issued[0];

    // Full monthly rent even when the utility tiers are prorated.
    // Tiered prorated elec: 50,000 + 262,500 = 312,500 (2 separate lines!)
    // Water: 5 * 20,000 = 100,000
    // Service: 0 (not subscribed in ContractService)
    expect(inv.currentTotalVnd).toBe(4_412_500);
    expect(inv.lines.find((l: {kind:string})=>l.kind==='rent')).toMatchObject({amountVnd:4_000_000,unitLabel:'tháng'});
    const elecLines = inv.lines.filter((l: { kind: string }) => l.kind === 'electricity');
    expect(elecLines).toHaveLength(2);
    expect(inv.lines.some((l: { kind: string }) => l.kind === 'service')).toBe(false);

    // Binary PDF download (?format=pdf -> %PDF-1.4)
    const pdfRes = await request(app)
      .get(`/api/v1/me/invoices/${inv.id}/pdf?format=pdf`)
      .set('x-test-role', 'landlord')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    const pdfBuffer = pdfRes.body as Buffer;
    expect(pdfBuffer.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    // M6: GET /me/invoices strips base64 evidencePreviewUrl while GET /me/invoices/:id returns full evidencePreviewUrl
    const listRes = await request(app)
      .get('/api/v1/me/invoices?page=1&pageSize=10')
      .set('x-test-role', 'landlord');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].lines[1].meterEvidence.evidenceCode).toBe('IMG_P101_E');
    expect(listRes.body.data[0].lines[1].meterEvidence.evidencePreviewUrl).toBeNull();

    const detailRes = await request(app)
      .get(`/api/v1/me/invoices/${inv.id}`)
      .set('x-test-role', 'landlord');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.lines[1].meterEvidence.evidenceFileId).toBe(
      '77777777-7777-4777-8777-777777777701',
    );
    expect(detailRes.body.data.lines[1].meterEvidence.evidencePreviewUrl).toMatch(/^https:\/\//);
  });
});

it('charges a full month of rent and subscribed WiFi for a mid-month move-in', async () => {
  const { app, contracts } = createBillingTestHarness();
  contracts[0]!.startsOn = new Date('2026-11-16T00:00:00Z');
  const preflight = await request(app).get('/api/v1/me/invoices/preflight?billingPeriodId=' + PERIOD_ID)
    .set('x-test-role', 'landlord');
  expect(preflight.status).toBe(200);

  const batch = await request(app).post('/api/v1/me/invoices/batch').set('x-test-role', 'landlord')
    .send({ billingPeriodId: PERIOD_ID, contractIds: [CONTRACT_1_ID] });
  expect(batch.status).toBe(201);
  const invoice = batch.body.data.issued[0];
  expect(invoice.lines).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'rent', amountVnd: 4_000_000, unitLabel: 'tháng' }),
    expect.objectContaining({ kind: 'service', amountVnd: 150_000 }),
  ]));
  expect(preflight.body.data.ready[0].estimatedTotalVnd).toBe(invoice.currentTotalVnd);
});

describe('resident monthly payment requests',()=>{
 it('submits once, forbids resident self-approval, then settles exactly once on owner confirmation',async()=>{
  const {app,cashLedger,paymentRequests}=createBillingTestHarness();
  const batch=await request(app).post('/api/v1/me/invoices/batch').set('x-test-role','landlord').send({billingPeriodId:PERIOD_ID,contractIds:[CONTRACT_1_ID]});
  expect(batch.status).toBe(201);
  const invoice=batch.body.data.issued[0];
  const url='/api/v1/me/resident/invoices/'+invoice.id+'/payment-requests';
  const submitted=await request(app).post(url).set('x-test-role','resident').send({channel:'cash',amountVnd:invoice.currentTotalVnd});
  expect(submitted.status).toBe(201);
  expect(cashLedger).toHaveLength(0);
  const dup=await request(app).post(url).set('x-test-role','resident').send({channel:'cash',amountVnd:invoice.currentTotalVnd});
  expect(dup.status).toBe(409);
  const id=submitted.body.data.id;
  const paymentUrl='/api/v1/me/invoices/'+invoice.id+'/payments';
  const payload={idempotencyKey:'payment-request:'+id,paymentRequestId:id,expectedVersion:1,channel:'cash',amountVnd:invoice.currentTotalVnd,reason:'confirmed',evidenceCode:'REQ-'+id};
  const etag='W/"inv-'+invoice.id+'-v1"';
  const unauthorized=await request(app).post(paymentUrl).set('x-test-role','resident').set('If-Match',etag).send(payload);
  expect(unauthorized.status).toBe(403);
  const received=await request(app).post(paymentUrl).set('x-test-role','landlord').set('If-Match',etag).send(payload);
  expect(received.status).toBe(201);
  expect(received.body.data.invoice.outstandingVnd).toBe(0);
  expect(paymentRequests[0]?.status).toBe('approved');
  const paidAgain=await request(app).post(url).set('x-test-role','resident').send({channel:'cash',amountVnd:invoice.currentTotalVnd});
  expect(paidAgain.status).toBe(409);
  const replay=await request(app).post(paymentUrl).set('x-test-role','landlord').set('If-Match',etag).send(payload);
  expect(replay.status).toBe(200);
  expect(cashLedger).toHaveLength(1);
 });
});

describe('current month self-service billing', () => {
  it('does not issue an invoice until both meter readings exist', async () => {
    const {app, readings, invoices}=createBillingTestHarness();
    readings.splice(readings.findIndex(r=>r.utility==='water'),1);
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'));
    try {
      const result=await request(app).post('/api/v1/me/resident/invoices/current').set('x-test-role','resident');
      expect(result.status).toBe(409);
      expect(invoices).toHaveLength(0);
    } finally { vi.useRealTimers(); }
  });
  it('blocks resident self-issuance until operator issues, then returns own invoice and rejects future-period payment', async () => {
    const { app, invoices, generatedNotices } = createBillingTestHarness();
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'));
    try {
      const url = '/api/v1/me/resident/invoices/current';
      const beforeIssue = await request(app).post(url).set('x-test-role', 'resident');
      expect(beforeIssue.status).toBe(409);
      expect(invoices).toHaveLength(0);

      const batch = await request(app)
        .post('/api/v1/me/invoices/batch')
        .set('x-test-role', 'landlord')
        .send({ billingPeriodId: PERIOD_ID, contractIds: [CONTRACT_1_ID] });
      expect(batch.status).toBe(201);
      expect(invoices).toHaveLength(1);
      expect(generatedNotices).toHaveLength(1);
      expect(String(generatedNotices[0]?.body)).toContain('Tiền điện:');

      const first = await request(app).post(url).set('x-test-role', 'resident');
      expect(first.status).toBe(200);
      expect(first.body.data.issued).toHaveLength(1);
      expect(first.body.data.issued[0].contractId).toBe(CONTRACT_1_ID);

      vi.setSystemTime(new Date('2026-10-30T12:00:00Z'));
      const premature = await request(app)
        .post('/api/v1/me/resident/invoices/' + first.body.data.issued[0].id + '/payment-requests')
        .set('x-test-role', 'resident')
        .send({ channel: 'cash', amountVnd: 1 });
      expect(premature.status).toBe(409);
    } finally { vi.useRealTimers(); }
  });
});
