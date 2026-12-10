import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { permissions, Problem, type PortalContextHelpers } from '../../portal/context.js';
import { createUtilitiesRouter } from './utilities.routes.js';

const TENANT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROOM_ID = '11111111-1111-4111-8111-111111111111';
const PERIOD_1_ID = '22222222-2222-4222-8222-222222222221';
const PERIOD_2_ID = '22222222-2222-4222-8222-222222222222';
const CONTRACT_ID = '33333333-3333-4333-8333-333333333333';
const EVIDENCE_FILE_ID = '77777777-7777-4777-8777-777777777701';
const MOCK_EVIDENCE_FILE = {
  id: EVIDENCE_FILE_ID,
  tenantId: TENANT_ID,
  uploadedById: '99999999-9999-4999-8999-999999999999',
  purpose: 'meter_evidence',
  storageProvider: 'memory',
  bucket: 'hkdn-test-memory',
  objectKey: `hkdn/${TENANT_ID}/meter_evidence/2026/11/sample.png`,
  fileName: 'cong-to.png',
  mimeType: 'image/png',
  mediaKind: 'image',
  byteSize: 120,
  checksumSha256: 'a'.repeat(64),
  status: 'available',
  createdAt: new Date(),
};

interface StoredReading {
  id: string;
  tenantId: string;
  roomId: string;
  billingPeriodId: string | null;
  contractId: string | null;
  utility: string;
  purpose: string;
  previousReadingId: string | null;
  previousValue: Prisma.Decimal;
  currentValue: Prisma.Decimal;
  consumption: Prisma.Decimal;
  unit: string;
  readAt: Date;
  evidenceCode: string;
  evidenceFileName: string | null;
  evidenceFileId: string | null;
  lockedForBilling: boolean;
  actorId: string;
  actorName: string;
  auditNote: string | null;
  createdAt: Date;
}

function createTestHarness() {
  const rooms = [
    { id: ROOM_ID, tenantId: TENANT_ID, code: 'P.101', floor: 1, operationalStatus: 'available' },
  ];
  const billingPeriods = [
    {
      id: PERIOD_1_ID,
      tenantId: TENANT_ID,
      code: '2026-10',
      label: 'Tháng 10/2026',
      startsOn: new Date('2026-10-01T00:00:00Z'),
      endsOn: new Date('2026-10-31T00:00:00Z'),
      dueOn: new Date('2026-11-05T00:00:00Z'),
      status: 'open',
      createdAt: new Date('2026-10-01T00:00:00Z'),
    },
    {
      id: PERIOD_2_ID,
      tenantId: TENANT_ID,
      code: '2026-11',
      label: 'Tháng 11/2026',
      startsOn: new Date('2026-11-01T00:00:00Z'),
      endsOn: new Date('2026-11-30T00:00:00Z'),
      dueOn: new Date('2026-12-05T00:00:00Z'),
      status: 'open',
      createdAt: new Date('2026-11-01T00:00:00Z'),
    },
  ];
  const contracts = [
    {
      id: CONTRACT_ID,
      tenantId: TENANT_ID,
      roomId: ROOM_ID,
      residentId: '44444444-4444-4444-8444-444444444444',
      startsOn: new Date('2026-01-01T00:00:00Z'),
      endsOn: new Date('2026-12-31T00:00:00Z'),
      status: 'active',
      room: rooms[0],
      resident: { user: { displayName: 'Nguyễn Văn A' } },
    },
  ];
  const readings: StoredReading[] = [];
  const invoicedReadingIds = new Set<string>();
  const billedLines = new Map<string, Array<{invoice:{id:string;lines:Array<{kind:string;amountVnd:number}>}}>>();
  const auditLogs: Array<{ action: string; targetId: string }> = [];
  let seq = 1;

  const attachRelations = (r: StoredReading) => ({
    ...r,
    room: rooms.find((rm) => rm.id === r.roomId)!,
    billingPeriod: billingPeriods.find((bp) => bp.id === r.billingPeriodId) ?? null,
    contract: contracts.find((c) => c.id === r.contractId) ?? null,
    evidenceFile: r.evidenceFileId === EVIDENCE_FILE_ID ? MOCK_EVIDENCE_FILE : null,
    invoiceLines: billedLines.get(r.id) ?? [],
  });

  const filterReadings = (where: Record<string, unknown> = {}) =>
    readings.filter((r) => {
      if (where.id && r.id !== where.id) return false;
      if (where.tenantId && r.tenantId !== where.tenantId) return false;
      if (where.roomId && r.roomId !== where.roomId) return false;
      if (where.billingPeriodId && r.billingPeriodId !== where.billingPeriodId) return false;
      if (where.contractId && r.contractId !== where.contractId) return false;
      if (where.utility && r.utility !== where.utility) return false;
      if (where.purpose && r.purpose !== where.purpose) return false;
      if (where.previousReadingId && r.previousReadingId !== where.previousReadingId) return false;
      if (where.lockedForBilling !== undefined && r.lockedForBilling !== where.lockedForBilling)
        return false;
      return true;
    });

  const fakeDb = {
    organization: { findUniqueOrThrow: async () => ({ billingCloseDay: 25, dueDays: 5 }) },
    resident:{findFirst:async()=>({id:"44444444-4444-4444-8444-444444444444"})},
    tariffPlan:{findFirst:async ({where}:{where:{utility:string}})=>({pricingMethod:"fixed",tiers:[{position:1,fromQuantity:0,toQuantity:null,unitPriceVnd:where.utility==="electricity"?3500:15000}]})},
    fileObject: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === EVIDENCE_FILE_ID ? MOCK_EVIDENCE_FILE : null,
    },
    room: {
      findMany: async () => rooms,
      findFirst: async ({ where }: { where: { id: string; tenantId: string } }) =>
        rooms.find((r) => r.id === where.id && r.tenantId === where.tenantId) ?? null,
    },
    billingPeriod: {
      findMany: async () => billingPeriods,
      findFirst: async ({ where }: { where: { id?: string; code?: string; tenantId: string; startsOn?: { lte: Date }; endsOn?: { gte: Date } } }) =>
        billingPeriods.find(
          (bp) =>
            bp.tenantId === where.tenantId &&
            (where.id ? bp.id === where.id : true) &&
            (where.code ? bp.code === where.code : true) &&
            (!where.startsOn || bp.startsOn <= where.startsOn.lte) &&
            (!where.endsOn || bp.endsOn >= where.endsOn.gte),
        ) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `22222222-2222-4222-8222-00000000000${seq++}`,
          status: 'open',
          createdAt: new Date(),
          ...(data as Omit<(typeof billingPeriods)[number], 'id' | 'status' | 'createdAt'>),
        };
        billingPeriods.push(created);
        return created;
      },
    },
    contract: {
      findMany: async () => contracts,
      findFirst: async ({ where }: { where: { id?: string; tenantId: string; roomId?: string; residentId?: string } }) =>
        contracts.find(
          (c) =>
            (!where.id || c.id === where.id) && (!where.residentId || c.residentId === where.residentId) &&
            c.tenantId === where.tenantId &&
            (!where.roomId || c.roomId === where.roomId),
        ) ?? null,
    },
    invoiceLine: {
      count: async ({ where }: { where: { meterReadingId: string } }) =>
        invoicedReadingIds.has(where.meterReadingId) ? 1 : 0,
    },
    meterReading: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) =>
        filterReadings(where)
          .sort((a, b) => b.readAt.getTime() - a.readAt.getTime())
          .map(attachRelations),
      findFirst: async ({ where }: { where?: Record<string, unknown> }) => {
        const list = filterReadings(where).sort(
          (a, b) => b.readAt.getTime() - a.readAt.getTime(),
        );
        return list[0] ? attachRelations(list[0]) : null;
      },
      create: async ({ data }: { data: Omit<StoredReading, 'id' | 'lockedForBilling' | 'createdAt'> }) => {
        const created: StoredReading = {
          ...data,
          id: `55555555-5555-4555-8555-00000000000${seq++}`,
          lockedForBilling: false,
          createdAt: new Date(),
        };
        readings.push(created);
        return attachRelations(created);
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<StoredReading> }) => {
        const idx = readings.findIndex((r) => r.id === where.id);
        readings[idx] = { ...readings[idx]!, ...data };
        return attachRelations(readings[idx]!);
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
          id: '99999999-9999-4999-8999-999999999999',
          displayName: role === 'manager' ? 'Quản lý ca' : 'Chủ cơ sở',
        } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['user'],
        member: { role } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['member'],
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
  app.use('/api/v1', createUtilitiesRouter(portal));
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

  return { app, readings, invoicedReadingIds, auditLogs, billedLines };
}

describe('utilities.routes (FR.01.3.1)', () => {
  it('blocks resident from accessing operational meter reading endpoints', async () => {
    const { app } = createTestHarness();
    const res = await request(app)
      .get('/api/v1/me/meter-readings')
      .set('x-test-role', 'resident');
    expect(res.status).toBe(403);
  });

  it('allows manager to record, fetch latest suggestion, and update unused reading with audit & ETag', async () => {
    const { app, auditLogs } = createTestHarness();

    // 1. Create reading for Period 1
    const createRes = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'manager')
      .send({
        roomId: ROOM_ID,
        billingPeriodId: PERIOD_1_ID,
        utility: 'electricity',
        purpose: 'period_close',
        previousValue: 1000,
        currentValue: 1125.5,
        readAt: '2026-10-31T08:00:00.000Z',
        evidenceCode: 'IMG_P101_E10',
        evidenceFileId: EVIDENCE_FILE_ID,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.headers.etag).toMatch(/^W\/"mr-/);
    expect(createRes.body.data.consumption).toBe(125.5);
    expect(createRes.body.data.unit).toBe('kWh');
    const readingId = createRes.body.data.id as string;
    const etag = createRes.headers.etag as string;

    // 2. Latest suggestion returns currentValue of reading 1
    const latestRes = await request(app)
      .get(`/api/v1/me/meter-readings/latest?roomId=${ROOM_ID}&utility=electricity`)
      .set('x-test-role', 'manager');
    expect(latestRes.status).toBe(200);
    expect(latestRes.body.data.previousReadingId).toBe(readingId);
    expect(latestRes.body.data.previousValue).toBe(1125.5);

    // 3. Stale If-Match returns 412
    const staleRes = await request(app)
      .patch(`/api/v1/me/meter-readings/${readingId}`)
      .set('x-test-role', 'manager')
      .set('If-Match', 'W/"mr-stale"')
      .send({
        currentValue: 1130,
        auditNote: 'Điều chỉnh số đọc lại',
      });
    expect(staleRes.status).toBe(412);

    // 4. Valid If-Match updates reading & records audit
    const patchRes = await request(app)
      .patch(`/api/v1/me/meter-readings/${readingId}`)
      .set('x-test-role', 'manager')
      .set('If-Match', etag)
      .send({
        currentValue: 1130,
        auditNote: 'Đọc lại rõ số công tơ trên ảnh',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.consumption).toBe(130);
    expect(auditLogs.map((a) => a.action)).toEqual([
      'utilities.reading.recorded',
      'utilities.reading.updated',
    ]);
  });

  it('prevents editing locked or invoiced reading and prevents breaking linked chain', async () => {
    const { app, readings, invoicedReadingIds } = createTestHarness();

    const r1 = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        billingPeriodId: PERIOD_1_ID,
        utility: 'electricity',
        purpose: 'period_close',
        previousValue: 500,
        currentValue: 600,
        readAt: '2026-10-31T08:00:00.000Z',
        evidenceCode: 'IMG_P101_E10',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(r1.status).toBe(201);
    const id1 = r1.body.data.id as string;

    // Duplicate period_close for same room/period/utility -> 409
    const dup = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        billingPeriodId: PERIOD_1_ID,
        utility: 'electricity',
        purpose: 'period_close',
        previousValue: 600,
        currentValue: 620,
        readAt: '2026-10-31T09:00:00.000Z',
        evidenceCode: 'IMG_P101_E10_DUP',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(dup.status).toBe(409);

    // Next period reading links to r1
    const r2 = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        billingPeriodId: PERIOD_2_ID,
        utility: 'electricity',
        purpose: 'period_close',
        previousReadingId: id1,
        previousValue: 600,
        currentValue: 720,
        readAt: '2026-11-30T08:00:00.000Z',
        evidenceCode: 'IMG_P101_E11',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(r2.status).toBe(201);
    const id2 = r2.body.data.id as string;

    // Cannot edit r1 currentValue because r2 depends on it
    const breakChain = await request(app)
      .patch(`/api/v1/me/meter-readings/${id1}`)
      .set('x-test-role', 'landlord')
      .send({
        currentValue: 605,
        auditNote: 'Thử sửa số đã có kỳ sau',
      });
    expect(breakChain.status).toBe(409);

    // Mark r2 as referenced by invoice line -> immutable (409)
    invoicedReadingIds.add(id2);
    const editInvoiced = await request(app)
      .patch(`/api/v1/me/meter-readings/${id2}`)
      .set('x-test-role', 'landlord')
      .send({
        currentValue: 730,
        auditNote: 'Thử sửa số đã lên hóa đơn',
      });
    expect(editInvoiced.status).toBe(409);

    // Summary aggregates both readings for admin, while hiding facility series from manager (H2)
    const summary = await request(app)
      .get('/api/v1/me/meter-readings/summary')
      .set('x-test-role', 'landlord');
    expect(summary.status).toBe(200);
    expect(summary.body.data.counts.total).toBe(2);
    expect(summary.body.data.series).toHaveLength(2);

    const managerSummary = await request(app)
      .get('/api/v1/me/meter-readings/summary')
      .set('x-test-role', 'manager');
    expect(managerSummary.status).toBe(200);
    expect(managerSummary.body.data.counts.total).toBe(2);
    expect(managerSummary.body.data.series).toBeUndefined();

    // Manager cannot create billing period (H1 -> 403)
    const managerCreatePeriod = await request(app)
      .post('/api/v1/me/billing-periods')
      .set('x-test-role', 'manager')
      .send({ code: '2026-12' });
    expect(managerCreatePeriod.status).toBe(403);

    // Passing stale previousReadingId (id1 instead of latest id2) is rejected with 409 (H9)
    const skipChain = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        contractId: CONTRACT_ID,
        utility: 'electricity',
        purpose: 'move_out',
        previousReadingId: id1,
        previousValue: 600,
        currentValue: 650,
        readAt: '2026-12-01T08:00:00.000Z',
        evidenceCode: 'IMG_SKIP_CHAIN',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(skipChain.status).toBe(409);

    expect(readings).toHaveLength(2);
  });

  it('rejects move_out reading without valid contract and rejects negative consumption', async () => {
    const { app } = createTestHarness();

    const moveOut = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        contractId: CONTRACT_ID,
        utility: 'water',
        purpose: 'move_out',
        previousValue: 50,
        currentValue: 40,
        evidenceCode: 'IMG_P101_W_OUT',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(moveOut.status).toBe(422);

    const moveOutOk = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        contractId: CONTRACT_ID,
        utility: 'water',
        purpose: 'move_out',
        previousValue: 50,
        currentValue: 58.5,
        evidenceCode: 'IMG_P101_W_OUT',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(moveOutOk.status).toBe(201);
    expect(moveOutOk.body.data.consumption).toBe(8.5);
    expect(moveOutOk.body.data.unit).toBe('m³');
    expect(moveOutOk.body.data.etag).toMatch(/^W\/"mr-/);

    // M7: Duplicate move_out for same room + contract + utility -> 409
    const moveOutDup = await request(app)
      .post('/api/v1/me/meter-readings')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_ID,
        contractId: CONTRACT_ID,
        utility: 'water',
        purpose: 'move_out',
        previousValue: 58.5,
        currentValue: 60,
        evidenceCode: 'IMG_P101_W_OUT_DUP',
        evidenceFileId: EVIDENCE_FILE_ID,
      });
    expect(moveOutDup.status).toBe(409);

    // M6: List endpoint omits base64 evidencePreviewUrl & paginates, while detail endpoint returns full image
    const listRes = await request(app)
      .get('/api/v1/me/meter-readings?page=1&pageSize=10')
      .set('x-test-role', 'manager');
    expect(listRes.status).toBe(200);
    expect(listRes.body.pagination).toMatchObject({ page: 1, pageSize: 10, total: 1 });
    expect(listRes.body.data[0].evidencePreviewUrl).toBeNull();
    expect(listRes.body.data[0].etag).toMatch(/^W\/"mr-/);

    const detailRes = await request(app)
      .get(`/api/v1/me/meter-readings/${moveOutOk.body.data.id}`)
      .set('x-test-role', 'manager');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.evidenceFileId).toBe(EVIDENCE_FILE_ID);
    expect(detailRes.body.data.evidencePreviewUrl).toMatch(/^https:\/\//);
  });
});

describe('automatic billing period', () => {
  it('previews the configured price without a period and assigns one when saving', async () => {
    const { app } = createTestHarness();
    const readAt = '2026-12-10T06:02:00.000Z';
    const estimate = await request(app).get('/api/v1/me/meter-readings/estimate')
      .set('x-test-role', 'manager').query({ utility: 'electricity', consumption: 10, readAt });
    expect(estimate.status).toBe(200);
    expect(estimate.body.data).toMatchObject({ amountVnd: 35000, unitPriceVnd: 3500 });

    const reading = await request(app).post('/api/v1/me/meter-readings')
      .set('x-test-role', 'manager')
      .send({ roomId: ROOM_ID, autoBillingPeriod: true, utility: 'electricity',
        previousValue: 1, currentValue: 11, readAt, evidenceCode: 'IMG_REAL', evidenceFileId: EVIDENCE_FILE_ID });
    expect(reading.status).toBe(201);
    expect(reading.body.data).toMatchObject({ periodCode: '2026-12', consumption: 10 });
  });
});

describe('utility price preview',()=>{
 it('uses only the resident room readings and returns configured room cost',async()=>{
  const {app,readings}=createTestHarness();
  const created=await request(app).post('/api/v1/me/meter-readings').set('x-test-role','manager').send({roomId:ROOM_ID,billingPeriodId:PERIOD_1_ID,utility:'electricity',purpose:'period_close',previousValue:1,currentValue:11,readAt:'2026-10-31T08:00:00.000Z',evidenceCode:'IMG_REAL',evidenceFileId:EVIDENCE_FILE_ID});
  expect(created.status).toBe(201);
  readings[0]!.lockedForBilling=true;
  readings.push({...readings[0]!,id:'55555555-5555-4555-8555-000000000009',roomId:'11111111-1111-4111-8111-111111111112'});
  const resident=await request(app).get('/api/v1/me/resident/meter-readings').set('x-test-role','resident');
  expect(resident.status).toBe(200);expect(resident.body.data).toHaveLength(1);expect(resident.body.data[0]).toMatchObject({roomCode:'P.101',consumption:10,amountVnd:35000,billed:false});
 });
 it('sums every electricity tier from the linked invoice, not just the meter-linked tier',async()=>{
  const {app,readings,billedLines}=createTestHarness();
  const created=await request(app).post('/api/v1/me/meter-readings').set('x-test-role','manager').send({roomId:ROOM_ID,billingPeriodId:PERIOD_1_ID,utility:'electricity',purpose:'period_close',previousValue:1,currentValue:111,readAt:'2026-10-31T08:00:00.000Z',evidenceCode:'IMG_REAL',evidenceFileId:EVIDENCE_FILE_ID});
  expect(created.status).toBe(201);
  readings[0]!.lockedForBilling=true;
  const invoice={id:'invoice-1',lines:[{kind:'electricity',amountVnd:76040},{kind:'electricity',amountVnd:34335},{kind:'water',amountVnd:67500},{kind:'rent',amountVnd:1600000}]};
  billedLines.set(readings[0]!.id,[{invoice},{invoice}]);
  const resident=await request(app).get('/api/v1/me/resident/meter-readings').set('x-test-role','resident');
  expect(resident.status).toBe(200);
  expect(resident.body.data[0]).toMatchObject({consumption:110,amountVnd:110375,billed:true});
 });
 it('calculates the real configured tariff and denies resident operator-only access',async()=>{
  const {app}=createTestHarness();
  const electric=await request(app).get('/api/v1/me/meter-readings/estimate').query({utility:'electricity',consumption:10,billingPeriodId:PERIOD_1_ID}).set('x-test-role','landlord');
  expect(electric.status).toBe(200);
  expect(electric.body.data.amountVnd).toBe(35000);
  const water=await request(app).get('/api/v1/me/meter-readings/estimate').query({utility:'water',consumption:3,billingPeriodId:PERIOD_1_ID}).set('x-test-role','manager');
  expect(water.status).toBe(200);
  expect(water.body.data.amountVnd).toBe(45000);
  const unauthorized=await request(app).get('/api/v1/me/meter-readings/estimate').query({utility:'water',consumption:3}).set('x-test-role','resident');
  expect(unauthorized.status).toBe(403);
 });
});
