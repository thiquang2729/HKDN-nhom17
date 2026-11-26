import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createTicketsRouter, getContractUnbilledTicketSurcharges } from './tickets.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const ROOM_101_ID = '22222222-2222-4222-8222-222222222101';
const ROOM_102_ID = '22222222-2222-4222-8222-222222222102';
const CONTRACT_101_ID = '33333333-3333-4333-8333-333333333101';
const RES_1_ID = '44444444-4444-4444-8444-444444444441';
const RES_2_ID = '44444444-4444-4444-8444-444444444442';
const USER_ADMIN = '55555555-5555-4555-8555-555555555550';
const USER_MANAGER = '55555555-5555-4555-8555-555555555551';
const USER_RES_1 = '55555555-5555-4555-8555-555555555552';
const USER_RES_2 = '55555555-5555-4555-8555-555555555553';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

interface TicketRowMock {
  id: string;
  tenantId: string;
  ticketNumber: string;
  roomId: string;
  residentId: string | null;
  contractId: string | null;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  version: number;
  assigneeId: string | null;
  assigneeName: string | null;
  externalContractorNote: string | null;
  evidenceDataUrl: string | null;
  costVnd: number;
  costAllocation: string;
  surchargeStatus: string;
  surchargeInvoiceId: string | null;
  reportedById: string | null;
  reportedByName: string | null;
  reportedByRole: string | null;
  rating: number | null;
  acceptanceNote: string | null;
  cancelledReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function createTicketsTestHarness() {
  let seq = 1;
  const nextUuid = () =>
    `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

  const memberships = [
    {
      id: 'm-admin',
      tenantId: TENANT_ID,
      userId: USER_ADMIN,
      role: 'landlord',
      status: 'active',
      user: { id: USER_ADMIN, displayName: 'Chủ cơ sở' },
    },
    {
      id: 'm-manager',
      tenantId: TENANT_ID,
      userId: USER_MANAGER,
      role: 'manager',
      status: 'active',
      user: { id: USER_MANAGER, displayName: 'Quản lý vận hành' },
    },
  ];

  const residents = [
    {
      id: RES_1_ID,
      tenantId: TENANT_ID,
      userId: USER_RES_1,
      status: 'active',
      user: { displayName: 'Nguyễn Minh Anh' },
      contracts: [
        {
          id: CONTRACT_101_ID,
          roomId: ROOM_101_ID,
          residentId: RES_1_ID,
          status: 'active',
          startsOn: new Date('2026-01-01'),
          room: { id: ROOM_101_ID, code: 'P.101', floor: 1 },
        },
      ],
    },
    {
      id: RES_2_ID,
      tenantId: TENANT_ID,
      userId: USER_RES_2,
      status: 'active',
      user: { displayName: 'Trần Quốc Bảo' },
      contracts: [], // no active contract
    },
  ];

  const rooms = [
    {
      id: ROOM_101_ID,
      tenantId: TENANT_ID,
      code: 'P.101',
      floor: 1,
      contracts: [
        {
          id: CONTRACT_101_ID,
          residentId: RES_1_ID,
          status: 'active',
          startsOn: new Date('2026-01-01'),
          resident: { user: { displayName: 'Nguyễn Minh Anh' } },
        },
      ],
    },
    {
      id: ROOM_102_ID,
      tenantId: TENANT_ID,
      code: 'P.102',
      floor: 1,
      contracts: [], // vacant room
    },
  ];

  const tickets: TicketRowMock[] = [];
  const workLogs: {
    id: string;
    ticketId: string;
    actorId: string;
    actorName: string;
    action: string;
    note: string;
    createdAt: Date;
  }[] = [];
  const attachments: {
    id: string;
    ticketId: string;
    mediaKind: string;
    evidenceCode: string;
    fileName: string;
    mimeType: string;
    dataUrl: string | null;
    byteSize: number | null;
    durationSeconds: number | null;
    createdAt: Date;
  }[] = [];
  const cashLedgerEntries: {
    id: string;
    tenantId: string;
    direction: string;
    amountVnd: number;
    sourceTicketId: string | null;
    sourceTicketSeq: number | null;
    adjustedFromId: string | null;
    evidenceCode: string;
  }[] = [];
  const outboxJobs: { id: string; jobType: string; idempotencyKey: string }[] = [];
  const auditLogs: { action: string; targetId: string }[] = [];

  const hydrate = (t: TicketRowMock) => {
    const room = rooms.find((r) => r.id === t.roomId)!;
    const resident = t.residentId ? residents.find((r) => r.id === t.residentId) ?? null : null;
    return {
      ...t,
      room: { id: room.id, code: room.code, floor: room.floor },
      resident: resident ? { user: { displayName: resident.user.displayName } } : null,
      workLogs: workLogs
        .filter((w) => w.ticketId === t.id)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
      attachments: attachments
        .filter((a) => a.ticketId === t.id)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    };
  };

  const dbMock = {
    membership: {
      findMany: async () => memberships,
      findFirst: async ({ where }: { where: { userId?: string; tenantId?: string } }) =>
        memberships.find((m) => m.userId === where.userId && m.tenantId === where.tenantId) ?? null,
    },
    room: {
      findMany: async () => rooms,
      findFirst: async ({ where }: { where: { id?: string; tenantId?: string } }) =>
        rooms.find((r) => r.id === where.id && r.tenantId === where.tenantId) ?? null,
    },
    resident: {
      findFirst: async ({ where }: { where: { userId?: string; tenantId?: string } }) =>
        residents.find((r) => r.userId === where.userId && r.tenantId === where.tenantId) ?? null,
    },
    cashLedgerEntry: {
      findFirst: async ({ where }: { where: { tenantId?: string; sourceTicketId?: string } }) =>
        cashLedgerEntries.find(
          (e) => e.tenantId === where.tenantId && e.sourceTicketId === where.sourceTicketId,
        ) ?? null,
      findMany: async ({ where }: { where: { tenantId?: string; sourceTicketId?: string } }) =>
        cashLedgerEntries.filter(
          (e) => e.tenantId === where.tenantId && e.sourceTicketId === where.sourceTicketId,
        ),
      create: async ({
        data,
      }: {
        data: {
          tenantId: string;
          direction: string;
          amountVnd: unknown;
          sourceTicketId?: string | null;
          sourceTicketSeq?: number | null;
          adjustedFromId?: string | null;
          evidenceCode: string;
        };
      }) => {
        const entry = {
          id: nextUuid(),
          tenantId: data.tenantId,
          direction: data.direction,
          amountVnd: Number(data.amountVnd),
          sourceTicketId: data.sourceTicketId ?? null,
          sourceTicketSeq: data.sourceTicketSeq ?? null,
          adjustedFromId: data.adjustedFromId ?? null,
          evidenceCode: data.evidenceCode,
        };
        cashLedgerEntries.push(entry);
        return entry;
      },
    },
    fileObject: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === '77777777-7777-4777-8777-777777777711'
          ? {
              id: where.id,
              tenantId: TENANT_ID,
              uploadedById: USER_RES_1,
              purpose: 'ticket_attachment',
              storageProvider: 'memory',
              bucket: 'hkdn-test-memory',
              objectKey: `hkdn/${TENANT_ID}/ticket_attachment/2026/11/ro-nuoc.png`,
              fileName: 'ro-nuoc.png',
              mimeType: 'image/png',
              mediaKind: 'image',
              byteSize: 120,
              checksumSha256: 'a'.repeat(64),
              status: 'available',
              createdAt: new Date(),
            }
          : null,
    },
    outboxJob: {
      create: async ({ data }: { data: { jobType: string; idempotencyKey: string } }) => {
        const job = { id: nextUuid(), jobType: data.jobType, idempotencyKey: data.idempotencyKey };
        outboxJobs.push(job);
        return job;
      },
    },
    ticket: {
      count: async ({ where }: { where: { tenantId: string } }) =>
        tickets.filter((t) => t.tenantId === where.tenantId).length,
      findMany: async ({
        where,
      }: {
        where: {
          tenantId: string;
          status?: string | { not: string };
          priority?: string;
          roomId?: string;
          assigneeId?: string;
          residentId?: string;
          contractId?: string;
          costAllocation?: string;
          surchargeStatus?: string;
        };
      }) =>
        tickets
          .filter((t) => {
            if (t.tenantId !== where.tenantId) return false;
            if (typeof where.status === 'string' && t.status !== where.status) return false;
            if (
              typeof where.status === 'object' &&
              where.status?.not &&
              t.status === where.status.not
            )
              return false;
            if (where.priority && t.priority !== where.priority) return false;
            if (where.roomId && t.roomId !== where.roomId) return false;
            if (where.assigneeId && t.assigneeId !== where.assigneeId) return false;
            if (where.residentId && t.residentId !== where.residentId) return false;
            if (where.contractId && t.contractId !== where.contractId) return false;
            if (where.costAllocation && t.costAllocation !== where.costAllocation) return false;
            if (where.surchargeStatus && t.surchargeStatus !== where.surchargeStatus) return false;
            return true;
          })
          .map(hydrate),
      findFirst: async ({
        where,
      }: {
        where: { id?: string; tenantId?: string; ticketNumber?: string; residentId?: string };
      }) => {
        const found = tickets.find(
          (t) =>
            (!where.id || t.id === where.id) &&
            (!where.tenantId || t.tenantId === where.tenantId) &&
            (!where.ticketNumber || t.ticketNumber === where.ticketNumber) &&
            (!where.residentId || t.residentId === where.residentId),
        );
        if (!found) return null;
        const room = rooms.find((r) => r.id === found.roomId)!;
        return {
          ...hydrate(found),
          room,
        };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const row: TicketRowMock = {
          id: nextUuid(),
          tenantId: String(data.tenantId),
          ticketNumber: String(data.ticketNumber),
          roomId: String(data.roomId),
          residentId: (data.residentId as string | null) ?? null,
          contractId: (data.contractId as string | null) ?? null,
          title: String(data.title),
          description: String(data.description),
          category: String(data.category),
          priority: String(data.priority ?? 'normal'),
          status: String(data.status ?? 'new'),
          version: 1,
          assigneeId: (data.assigneeId as string | null) ?? null,
          assigneeName: (data.assigneeName as string | null) ?? null,
          externalContractorNote: (data.externalContractorNote as string | null) ?? null,
          evidenceDataUrl: (data.evidenceDataUrl as string | null) ?? null,
          costVnd: Number(data.costVnd ?? 0),
          costAllocation: String(data.costAllocation ?? 'none'),
          surchargeStatus: String(data.surchargeStatus ?? 'none'),
          surchargeInvoiceId: null,
          reportedById: (data.reportedById as string | null) ?? null,
          reportedByName: (data.reportedByName as string | null) ?? null,
          reportedByRole: (data.reportedByRole as string | null) ?? null,
          rating: null,
          acceptanceNote: null,
          cancelledReason: null,
          createdAt: now,
          updatedAt: now,
        };
        tickets.push(row);

        const nestedLogs = data.workLogs as
          | { create: { actorId: string; actorName: string; action: string; note: string } }
          | undefined;
        if (nestedLogs?.create) {
          workLogs.push({
            id: nextUuid(),
            ticketId: row.id,
            ...nestedLogs.create,
            createdAt: now,
          });
        }

        const nestedAtts = data.attachments as
          | {
              create: {
                mediaKind: string;
                evidenceCode: string;
                fileName: string;
                mimeType: string;
                dataUrl: string | null;
                byteSize: number | null;
                durationSeconds: number | null;
              }[];
            }
          | undefined;
        if (nestedAtts?.create) {
          for (const a of nestedAtts.create) {
            attachments.push({ id: nextUuid(), ticketId: row.id, ...a, createdAt: now });
          }
        }

        return hydrate(row);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const row = tickets.find((t) => t.id === where.id)!;
        const versionOp = data.version as { increment?: number } | undefined;
        if (versionOp?.increment) row.version += versionOp.increment;
        if (data.status !== undefined) row.status = String(data.status);
        if (data.assigneeId !== undefined) row.assigneeId = data.assigneeId as string | null;
        if (data.assigneeName !== undefined) row.assigneeName = data.assigneeName as string | null;
        if (data.externalContractorNote !== undefined)
          row.externalContractorNote = data.externalContractorNote as string | null;
        if (data.costVnd !== undefined) row.costVnd = Number(data.costVnd);
        if (data.costAllocation !== undefined) row.costAllocation = String(data.costAllocation);
        if (data.surchargeStatus !== undefined) row.surchargeStatus = String(data.surchargeStatus);
        if (data.contractId !== undefined) row.contractId = data.contractId as string | null;
        if (data.rating !== undefined) row.rating = data.rating as number | null;
        if (data.acceptanceNote !== undefined)
          row.acceptanceNote = data.acceptanceNote as string | null;
        if (data.cancelledReason !== undefined)
          row.cancelledReason = data.cancelledReason as string | null;
        row.updatedAt = new Date();

        const nestedLogs = data.workLogs as
          | { create: { actorId: string; actorName: string; action: string; note: string } }
          | undefined;
        if (nestedLogs?.create) {
          workLogs.push({
            id: nextUuid(),
            ticketId: row.id,
            ...nestedLogs.create,
            createdAt: new Date(),
          });
        }

        return hydrate(row);
      },
    },
  };

  const resolveRole = (req: express.Request) => {
    const role = String(req.get('x-test-role') ?? 'landlord');
    const userId =
      req.get('x-test-user-id') ??
      (role === 'resident' ? USER_RES_1 : role === 'manager' ? USER_MANAGER : USER_ADMIN);
    const displayName =
      role === 'resident'
        ? userId === USER_RES_2
          ? 'Trần Quốc Bảo'
          : 'Nguyễn Minh Anh'
        : role === 'manager'
          ? 'Quản lý vận hành'
          : 'Chủ cơ sở';
    return { role, userId, displayName };
  };

  const portal = {
    db: dbMock,
    context: async (req: express.Request, permission = 'organization.read') => {
      const { role, userId, displayName } = resolveRole(req);
      if (!permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: { id: userId, displayName },
        member: { id: `m-${role}`, role, tenantId: TENANT_ID, status: 'active' },
      };
    },
    mutate: async (
      req: express.Request,
      permission: string,
      fn: (tx: unknown, ctx: unknown) => Promise<unknown>,
    ) => {
      const ctx = await portal.context(req, permission);
      return fn(dbMock, ctx);
    },
    audit: async (_tx: unknown, _ctx: unknown, action: string, targetId: string) => {
      auditLogs.push({ action, targetId });
    },
  } as unknown as PortalContextHelpers;

  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/v1', createTicketsRouter(portal));

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    if (err instanceof ZodError) {
      res.status(422).json({ detail: 'Dữ liệu không hợp lệ.', issues: err.issues });
      return;
    }
    res.status(500).json({ detail: String(err) });
  };
  app.use(errorHandler);

  return { app, dbMock, tickets, memberships, rooms, cashLedgerEntries, outboxJobs, auditLogs };
}

describe('tickets.routes', () => {
  it('supports full lifecycle: resident submit -> manager dispatch/worklog/expense -> resident reopen -> complete with rating', async () => {
    const { app, cashLedgerEntries, outboxJobs, auditLogs } = createTicketsTestHarness();

    // 1. Resident with active contract submits ticket with 1 image
    const createRes = await request(app)
      .post('/api/v1/me/resident/tickets')
      .set('x-test-role', 'resident')
      .send({
        title: 'Rò nước dưới bồn rửa',
        description: 'Nước rỉ liên tục dưới chậu rửa phòng tắm từ sáng.',
        category: 'Nước',
        priority: 'urgent',
        attachments: [
          {
            fileId: '77777777-7777-4777-8777-777777777711',
            evidenceCode: 'SC-001',
            fileName: 'ro-nuoc.png',
          },
        ],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.headers.etag).toContain('v1');
    const ticketId = createRes.body.data.id;
    expect(createRes.body.data.status).toBe('new');
    expect(createRes.body.data.contractId).toBe(CONTRACT_101_ID);
    expect(createRes.body.data.attachments).toHaveLength(1);
    expect(outboxJobs).toHaveLength(1);

    // 2. Resident cannot call admin list endpoint (403)
    const forbiddenRes = await request(app)
      .get('/api/v1/me/tickets')
      .set('x-test-role', 'resident');
    expect(forbiddenRes.status).toBe(403);

    // 3. Another resident cannot view this ticket (IDOR -> 404)
    const idorRes = await request(app)
      .get(`/api/v1/me/resident/tickets/${ticketId}`)
      .set('x-test-role', 'resident')
      .set('x-test-user-id', USER_RES_2);
    expect(idorRes.status).toBe(404);

    // 4. Manager lists tickets & sees operational summary + assignees + rooms
    const listRes = await request(app)
      .get('/api/v1/me/tickets')
      .set('x-test-role', 'manager');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.summary.urgentOpenCount).toBe(1);
    expect(listRes.body.assignees).toHaveLength(2);
    expect(listRes.body.rooms).toHaveLength(2);

    // 5. Manager cannot self-complete ticket (422 schema reject)
    const selfCompleteRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'manager')
      .send({ status: 'completed' });
    expect(selfCompleteRes.status).toBe(422);

    // 6. Stale If-Match rejected with 412
    const staleRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'manager')
      .set('If-Match', `W/"ticket-${ticketId}-v99"`)
      .send({ status: 'in_progress' });
    expect(staleRes.status).toBe(412);

    // 7. Manager assigns, records external contractor & expense cost -> posts CashLedgerEntry once
    const patchRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'manager')
      .set('If-Match', createRes.headers.etag)
      .send({
        status: 'in_progress',
        assigneeId: USER_MANAGER,
        externalContractorNote: 'Thợ nước Anh Tuấn — 0901234567',
        costAllocation: 'expense',
        costVnd: 220_000,
        workLogNote: 'Đã thay ống xả mới.',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.version).toBe(2);
    expect(patchRes.body.data.assigneeName).toBe('Quản lý vận hành');
    expect(cashLedgerEntries).toHaveLength(1);
    expect(cashLedgerEntries[0].amountVnd).toBe(220_000);

    // 8. Updating already-posted expense appends offsetting inflow + new outflow (H15)
    const overwriteCostRes = await request(app)
      .post(`/api/v1/me/tickets/${ticketId}/costs`)
      .set('x-test-role', 'manager')
      .send({
        expectedVersion: 2,
        costAllocation: 'expense',
        costVnd: 350_000,
        note: 'Cập nhật lại hóa đơn vật tư thực tế 350k.',
      });
    expect(overwriteCostRes.status).toBe(201);
    expect(overwriteCostRes.body.data.version).toBe(3);
    expect(overwriteCostRes.body.data.costVnd).toBe(350_000);
    expect(cashLedgerEntries).toHaveLength(3);
    expect(cashLedgerEntries[1]).toMatchObject({
      direction: 'in',
      amountVnd: 220_000,
      adjustedFromId: cashLedgerEntries[0]!.id,
    });
    expect(cashLedgerEntries[2]).toMatchObject({
      direction: 'out',
      amountVnd: 350_000,
      adjustedFromId: null,
    });

    // 9. Manager appends quick work log & moves to awaiting_acceptance
    const logRes = await request(app)
      .post(`/api/v1/me/tickets/${ticketId}/work-logs`)
      .set('x-test-role', 'manager')
      .send({ expectedVersion: 3, note: 'Đã kiểm tra không còn rỉ nước.' });
    expect(logRes.status).toBe(201);
    expect(logRes.body.data.version).toBe(4);

    const readyRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'manager')
      .send({ expectedVersion: 4, status: 'awaiting_acceptance' });
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.version).toBe(5);

    // 10. Resident reopens with note (must not include rating)
    const reopenRes = await request(app)
      .post(`/api/v1/me/resident/tickets/${ticketId}/acceptance`)
      .set('x-test-role', 'resident')
      .send({
        expectedVersion: 5,
        decision: 'reopened',
        note: 'Vẫn còn rỉ nhẹ ở khớp nối phía dưới.',
      });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.status).toBe('reopened');
    expect(reopenRes.body.data.version).toBe(6);

    // 11. Manager re-fixes and sends back to awaiting_acceptance
    const refixRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'manager')
      .send({ expectedVersion: 6, status: 'awaiting_acceptance', workLogNote: 'Đã siết lại khớp nối và bọc keo.' });
    expect(refixRes.status).toBe(200);
    expect(refixRes.body.data.version).toBe(7);

    // 12. Resident accepts with 5-star rating -> completed
    const acceptRes = await request(app)
      .post(`/api/v1/me/resident/tickets/${ticketId}/acceptance`)
      .set('x-test-role', 'resident')
      .set('If-Match', refixRes.headers.etag)
      .send({
        decision: 'completed',
        rating: 5,
        note: 'Đã khô ráo hoàn toàn, cảm ơn ban quản lý.',
      });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe('completed');
    expect(acceptRes.body.data.rating).toBe(5);
    expect(acceptRes.body.data.version).toBe(8);

    // 13. Operator cannot mutate completed ticket (409)
    const afterDoneRes = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'landlord')
      .send({ workLogNote: 'Ghi thêm sau khi xong' });
    expect(afterDoneRes.status).toBe(409);

    expect(auditLogs.map((a) => a.action)).toEqual([
      'tickets.created',
      'tickets.updated',
      'tickets.cost.recorded',
      'tickets.work_log.added',
      'tickets.updated',
      'tickets.reopened',
      'tickets.updated',
      'tickets.completed',
    ]);
  });

  it('supports admin operational ticket creation, contract surcharge attribution, cancellation ledger offset (H15), and actor guard (H18)', async () => {
    const { app, dbMock, cashLedgerEntries } = createTicketsTestHarness();

    // Resident without active contract -> 409
    const noLeaseRes = await request(app)
      .post('/api/v1/me/resident/tickets')
      .set('x-test-role', 'resident')
      .set('x-test-user-id', USER_RES_2)
      .send({
        title: 'Hỏng bóng đèn',
        description: 'Bóng đèn không sáng khi bật công tắc.',
        category: 'Điện',
      });
    expect(noLeaseRes.status).toBe(409);

    // Admin creates operational ticket for occupied room P.101 -> auto-binds contract & resident
    const occupiedRes = await request(app)
      .post('/api/v1/me/tickets')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_101_ID,
        title: 'Vỡ kính cửa sổ phòng ngủ',
        description: 'Cần thay tấm kính mới do va đập.',
        category: 'Nội thất',
        priority: 'high',
        assigneeId: USER_MANAGER,
      });
    expect(occupiedRes.status).toBe(201);
    expect(occupiedRes.body.data.status).toBe('assigned');
    expect(occupiedRes.body.data.contractId).toBe(CONTRACT_101_ID);

    // Record surcharge cost -> marks surchargeStatus = 'unbilled' on contract
    const costRes = await request(app)
      .post(`/api/v1/me/tickets/${occupiedRes.body.data.id}/costs`)
      .set('x-test-role', 'manager')
      .send({
        expectedVersion: 1,
        costAllocation: 'surcharge',
        costVnd: 450_000,
        note: 'Cư dân đồng ý phụ thu thay kính vào kỳ hóa đơn tới.',
      });
    expect(costRes.status).toBe(201);
    expect(costRes.body.data.costAllocation).toBe('surcharge');
    expect(costRes.body.data.surchargeStatus).toBe('unbilled');

    // Public interface returns unbilled surcharge for Billing / Settlement (requires operator actor - H18)
    await expect(
      getContractUnbilledTicketSurcharges(
        dbMock as never,
        { role: 'resident', status: 'active' },
        TENANT_ID,
        CONTRACT_101_ID,
      ),
    ).rejects.toMatchObject({ status: 403 });

    const unbilled = await getContractUnbilledTicketSurcharges(
      dbMock as never,
      { role: 'landlord', status: 'active' },
      TENANT_ID,
      CONTRACT_101_ID,
    );
    expect(unbilled.totalUnbilledSurchargeVnd).toBe(450_000);
    expect(unbilled.items).toHaveLength(1);

    // Admin creates operational ticket for vacant room P.102 -> allowed, surcharge blocked (409), cancelling posted expense offsets ledger (H15)
    const vacantRes = await request(app)
      .post('/api/v1/me/tickets')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_102_ID,
        title: 'Sơn dặm lại tường trước khi bàn giao',
        description: 'Tường góc cửa có vết ố nhẹ.',
        category: 'Khác',
      });
    expect(vacantRes.status).toBe(201);
    expect(vacantRes.body.data.contractId).toBeNull();

    const vacantSurchargeRes = await request(app)
      .post(`/api/v1/me/tickets/${vacantRes.body.data.id}/costs`)
      .set('x-test-role', 'landlord')
      .send({
        costAllocation: 'surcharge',
        costVnd: 150_000,
      });
    expect(vacantSurchargeRes.status).toBe(409);

    const vacantExpenseRes = await request(app)
      .post(`/api/v1/me/tickets/${vacantRes.body.data.id}/costs`)
      .set('x-test-role', 'landlord')
      .send({
        expectedVersion: 1,
        costAllocation: 'expense',
        costVnd: 150_000,
      });
    expect(vacantExpenseRes.status).toBe(201);
    expect(cashLedgerEntries).toHaveLength(1);

    const cancelVacantRes = await request(app)
      .patch(`/api/v1/me/tickets/${vacantRes.body.data.id}`)
      .set('x-test-role', 'landlord')
      .send({
        expectedVersion: 2,
        status: 'cancelled',
        cancelledReason: 'Phòng hoãn bàn giao nên chưa sơn.',
      });
    expect(cancelVacantRes.status).toBe(200);
    expect(cancelVacantRes.body.data.costAllocation).toBe('none');
    expect(cancelVacantRes.body.data.costVnd).toBe(0);
    expect(cashLedgerEntries).toHaveLength(2);
    expect(cashLedgerEntries[1]).toMatchObject({
      direction: 'in',
      amountVnd: 150_000,
      adjustedFromId: cashLedgerEntries[0]!.id,
    });
  });

  it('ignores future-dated contracts (M8) and enforces active User.status & handler-status invariants (M9)', async () => {
    const { app, memberships, rooms } = createTicketsTestHarness();

    // Add a future contract starting next year on P.101 -> must NOT steal ticket attribution from current contract
    rooms[0]!.contracts.unshift({
      id: '33333333-3333-4333-8333-333333333999',
      residentId: RES_2_ID,
      status: 'active',
      startsOn: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      resident: { user: { displayName: 'Cư dân tương lai' } },
    });

    // Add a disabled user membership -> excluded from /me/ticket-assignees and rejected on assign
    const USER_DISABLED = '55555555-5555-4555-8555-555555555599';
    memberships.push({
      id: 'm-disabled',
      tenantId: TENANT_ID,
      userId: USER_DISABLED,
      role: 'manager',
      status: 'active',
      user: { id: USER_DISABLED, displayName: 'Quản lý đã khóa', status: 'disabled' } as never,
    });

    const assigneesRes = await request(app)
      .get('/api/v1/me/ticket-assignees')
      .set('x-test-role', 'landlord');
    expect(assigneesRes.status).toBe(200);
    expect(assigneesRes.body.data.some((a: { id: string }) => a.id === USER_DISABLED)).toBe(false);

    const createRes = await request(app)
      .post('/api/v1/me/tickets')
      .set('x-test-role', 'landlord')
      .send({
        roomId: ROOM_101_ID,
        title: 'Kiểm tra aptomat tổng',
        description: 'Aptomat nhảy khi bật bình nóng lạnh.',
        category: 'Điện',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.contractId).toBe(CONTRACT_101_ID);
    expect(createRes.body.data.status).toBe('new');
    const ticketId = createRes.body.data.id as string;

    // Cannot assign disabled user -> 404
    const assignDisabled = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'landlord')
      .send({ assigneeId: USER_DISABLED });
    expect(assignDisabled.status).toBe(404);

    // Cannot move to in_progress without assignee or externalContractorNote -> 422
    const moveWithoutHandler = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'landlord')
      .send({ status: 'in_progress' });
    expect(moveWithoutHandler.status).toBe(422);

    // Assigning active staff on 'new' ticket (even when client sends status: 'new') auto-advances to 'assigned'
    const assignOk = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'landlord')
      .send({ status: 'new', assigneeId: USER_MANAGER });
    expect(assignOk.status).toBe(200);
    expect(assignOk.body.data.status).toBe('assigned');
    expect(assignOk.body.data.assigneeId).toBe(USER_MANAGER);

    // Cannot clear assignee to null while 'assigned' without external contractor -> 422
    const clearHandler = await request(app)
      .patch(`/api/v1/me/tickets/${ticketId}`)
      .set('x-test-role', 'landlord')
      .send({ expectedVersion: 2, assigneeId: null });
    expect(clearHandler.status).toBe(422);
  });
});
