import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createCashLedgerRouter } from './cash-ledger.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const ENTRY_PAYMENT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ENTRY_TICKET_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ENTRY_MANUAL_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

interface LedgerMockRow {
  id: string;
  tenantId: string;
  occurredAt: Date;
  direction: string;
  category: string;
  description: string;
  detail: string | null;
  amountVnd: number;
  actorId: string;
  actorName: string;
  channelLabel: string;
  evidenceCode: string;
  evidenceFileName: string | null;
  evidenceDataUrl: string | null;
  sourceInvoiceId: string | null;
  sourcePaymentId: string | null;
  sourceTicketId: string | null;
  adjustedFromId: string | null;
  idempotencyKey: string | null;
  createdAt: Date;
}

function createCashLedgerTestHarness() {
  const entries: LedgerMockRow[] = [
    {
      id: ENTRY_PAYMENT_ID,
      tenantId: TENANT_ID,
      occurredAt: new Date('2026-11-10T09:00:00Z'),
      direction: 'in',
      category: 'Thu tiền hóa đơn',
      description: 'Thu INV-202611-P101 — Phòng P101',
      detail: 'Chuyển khoản tiền phòng tháng 11',
      amountVnd: 5_200_000,
      actorId: 'usr-admin',
      actorName: 'Chủ nhà Admin',
      channelLabel: 'Chuyển khoản thủ công',
      evidenceCode: 'FT26111001',
      evidenceFileName: null,
      evidenceDataUrl: null,
      sourceInvoiceId: 'inv-1',
      sourcePaymentId: 'pay-1',
      sourceTicketId: null,
      adjustedFromId: null,
      idempotencyKey: null,
      createdAt: new Date('2026-11-10T09:00:00Z'),
    },
    {
      id: ENTRY_TICKET_ID,
      tenantId: TENANT_ID,
      occurredAt: new Date('2026-11-12T14:30:00Z'),
      direction: 'out',
      category: 'Chi phí sửa chữa',
      description: 'Chi sửa chữa TK-001 — Phòng P102',
      detail: 'Thay van khóa nước nhà vệ sinh',
      amountVnd: 650_000,
      actorId: 'usr-manager',
      actorName: 'Quản lý Vận hành',
      channelLabel: 'Chi vận hành',
      evidenceCode: 'TK-001',
      evidenceFileName: null,
      evidenceDataUrl: null,
      sourceInvoiceId: null,
      sourcePaymentId: null,
      sourceTicketId: 'tkt-1',
      adjustedFromId: null,
      idempotencyKey: null,
      createdAt: new Date('2026-11-12T14:30:00Z'),
    },
    {
      id: ENTRY_MANUAL_ID,
      tenantId: TENANT_ID,
      occurredAt: new Date('2026-10-25T10:00:00Z'),
      direction: 'out',
      category: 'Chi vận hành & vệ sinh',
      description: 'Thanh toán phí thu gom rác tháng 10',
      detail: 'Biên lai tổ vệ sinh khu phố',
      amountVnd: 400_000,
      actorId: 'usr-admin',
      actorName: 'Chủ nhà Admin',
      channelLabel: 'Tiền mặt',
      evidenceCode: 'PC_QUY_1025',
      evidenceFileName: null,
      evidenceDataUrl: null,
      sourceInvoiceId: null,
      sourcePaymentId: null,
      sourceTicketId: null,
      adjustedFromId: null,
      idempotencyKey: null,
      createdAt: new Date('2026-10-25T10:00:00Z'),
    },
  ];

  const auditLogs: Array<{ action: string; targetId: string }> = [];
  let seq = 1;

  const mockDb = {
    invoice: { findMany: async () => [{ id: 'inv-1', room: { code: 'P.101' } }] },
    ticket: { findMany: async () => [{ id: 'ticket-1', room: { code: 'P.102' } }] },
    cashLedgerEntry: {
      async findMany(args: { where: { tenantId: string; adjustedFromId?: string } }) {
        return entries
          .filter((e) => {
            if (e.tenantId !== args.where.tenantId) return false;
            if (
              args.where.adjustedFromId !== undefined &&
              e.adjustedFromId !== args.where.adjustedFromId
            ) {
              return false;
            }
            return true;
          })
          .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
      },
      async findFirst(args: {
        where: { id?: string; tenantId: string; idempotencyKey?: string };
      }) {
        return (
          entries.find((e) => {
            if (e.tenantId !== args.where.tenantId) return false;
            if (args.where.id !== undefined && e.id !== args.where.id) return false;
            if (
              args.where.idempotencyKey !== undefined &&
              e.idempotencyKey !== args.where.idempotencyKey
            ) {
              return false;
            }
            return true;
          }) ?? null
        );
      },
      async create(args: { data: Record<string, unknown> }) {
        const now = new Date();
        const created: LedgerMockRow = {
          id: `dddddddd-dddd-4ddd-8ddd-${String(seq++).padStart(12, '0')}`,
          tenantId: String(args.data.tenantId),
          occurredAt: (args.data.occurredAt as Date | undefined) ?? now,
          direction: String(args.data.direction),
          category: String(args.data.category),
          description: String(args.data.description),
          detail: (args.data.detail as string | null) ?? null,
          amountVnd: Number(args.data.amountVnd),
          actorId: String(args.data.actorId),
          actorName: String(args.data.actorName),
          channelLabel: String(args.data.channelLabel),
          evidenceCode: String(args.data.evidenceCode),
          evidenceFileName: (args.data.evidenceFileName as string | null) ?? null,
          evidenceDataUrl: (args.data.evidenceDataUrl as string | null) ?? null,
          sourceInvoiceId: (args.data.sourceInvoiceId as string | null) ?? null,
          sourcePaymentId: (args.data.sourcePaymentId as string | null) ?? null,
          sourceTicketId: (args.data.sourceTicketId as string | null) ?? null,
          adjustedFromId: (args.data.adjustedFromId as string | null) ?? null,
          idempotencyKey: (args.data.idempotencyKey as string | null) ?? null,
          createdAt: now,
        };
        entries.push(created);
        return created;
      },
    },
  };

  const portal: PortalContextHelpers = {
    db: mockDb as unknown as PortalContextHelpers['db'],
    actor: async () => {
      throw new Error('not used');
    },
    context: async (req, permission = 'organization.read') => {
      const role = req.get('x-test-role') || 'landlord';
      if (!permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: {
          id: role === 'landlord' ? 'usr-admin' : 'usr-other',
          displayName: role === 'landlord' ? 'Chủ nhà Admin' : 'Người dùng khác',
        } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['user'],
        member: {
          id: 'mem-1',
          role,
          status: 'active',
        } as unknown as Awaited<ReturnType<PortalContextHelpers['context']>>['member'],
      };
    },
    mutate: async (req, permission, fn) => {
      const ctx = await portal.context(req, permission);
      return fn(mockDb as unknown as Parameters<typeof fn>[0], ctx);
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createCashLedgerRouter(portal));
  const errHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.detail });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({ detail: 'Dữ liệu đầu vào không hợp lệ.' });
      return;
    }
    res.status(500).json({ detail: 'Internal error' });
  };
  app.use(errHandler);

  return { app, entries, auditLogs };
}

describe('cash-ledger.routes', () => {
  it('blocks manager and resident with 403 on all cash-ledger endpoints (docs/ROLES.md)', async () => {
    const { app } = createCashLedgerTestHarness();

    for (const role of ['manager', 'resident']) {
      const getRes = await request(app)
        .get('/api/v1/me/cash-ledger')
        .set('x-test-role', role);
      expect(getRes.status).toBe(403);

      const postRes = await request(app)
        .post('/api/v1/me/cash-ledger')
        .set('x-test-role', role)
        .send({
          direction: 'out',
          category: 'Chi vận hành',
          description: 'Test',
          amountVnd: 100_000,
          evidenceCode: 'PC_01',
        });
      expect(postRes.status).toBe(403);

      const adjRes = await request(app)
        .post(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}/adjust`)
        .set('x-test-role', role)
        .send({ reason: 'Thử bù trừ' });
      expect(adjRes.status).toBe(403);
    }
  });

  it('lists cash ledger for admin with summary, monthlySeries, and filters', async () => {
    const { app } = createCashLedgerTestHarness();

    const allRes = await request(app)
      .get('/api/v1/me/cash-ledger')
      .set('x-test-role', 'landlord');
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.summary).toEqual({
      totalInVnd: 5_200_000,
      totalOutVnd: 1_050_000,
      netCashVnd: 4_150_000,
      inCount: 1,
      outCount: 2,
      totalCount: 3,
    });
    expect(allRes.body.data.monthlySeries.length).toBeGreaterThanOrEqual(6);
    expect(allRes.body.data.entries.find((entry: LedgerMockRow) => entry.id === ENTRY_PAYMENT_ID).roomCode).toBe('P.101');
    expect(allRes.body.data.entries.find((entry: LedgerMockRow) => entry.id === ENTRY_MANUAL_ID).roomCode).toBeNull();
    expect(allRes.body.data.entries.map((e: { sourceKind: string }) => e.sourceKind)).toEqual([
      'ticket',
      'payment',
      'manual',
    ]);

    const onlyOut = await request(app)
      .get('/api/v1/me/cash-ledger?direction=expense&from=2026-11-01&to=2026-11-30')
      .set('x-test-role', 'landlord');
    expect(onlyOut.status).toBe(200);
    expect(onlyOut.body.data.entries).toHaveLength(1);
    expect(onlyOut.body.data.entries[0].id).toBe(ENTRY_TICKET_ID);

    const searchRes = await request(app)
      .get('/api/v1/me/cash-ledger?search=rác')
      .set('x-test-role', 'landlord');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.entries).toHaveLength(1);
    expect(searchRes.body.data.entries[0].id).toBe(ENTRY_MANUAL_ID);
  });

  it('creates manual cash ledger entry with Idempotency-Key replay and conflict protection', async () => {
    const { app, entries, auditLogs } = createCashLedgerTestHarness();
    const payload = {
      direction: 'expense',
      category: 'Chi điện / nước tòa nhà',
      description: 'Thanh toán hóa đơn điện tổng EVN tháng 11',
      detail: 'Công tơ tổng tòa nhà',
      amountVnd: 3_400_000,
      channelLabel: 'Chuyển khoản',
      evidenceCode: 'PC_EVN_202611',
    };

    const first = await request(app)
      .post('/api/v1/me/cash-ledger')
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'cash-idem-001')
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.direction).toBe('out');
    expect(first.body.data.idempotentReplay).toBe(false);
    expect(entries).toHaveLength(4);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]?.action).toBe('ledger.entry.created');

    // Exact replay returns 200 without duplicating entry
    const replay = await request(app)
      .post('/api/v1/me/cash-ledger')
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'cash-idem-001')
      .send(payload);
    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(replay.body.data.id).toBe(first.body.data.id);
    expect(entries).toHaveLength(4);

    // Same key with different amount returns 409
    const conflict = await request(app)
      .post('/api/v1/me/cash-ledger')
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'cash-idem-001')
      .send({ ...payload, amountVnd: 3_500_000 });
    expect(conflict.status).toBe(409);
  });

  it('creates append-only offsetting entry via POST /me/cash-ledger/:id/adjust without mutating original', async () => {
    const { app, entries, auditLogs } = createCashLedgerTestHarness();

    // Reject amount > original amount
    const invalid = await request(app)
      .post(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}/adjust`)
      .set('x-test-role', 'landlord')
      .send({ amountVnd: 999_000, reason: 'Bù trừ vượt mức' });
    expect(invalid.status).toBe(422);

    // Valid offsetting entry
    const adjustRes = await request(app)
      .post(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}/adjust`)
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'adj-idem-001')
      .send({ amountVnd: 400_000, reason: 'Hủy phiếu chi nhập trùng' });
    expect(adjustRes.status).toBe(201);
    expect(adjustRes.body.data.direction).toBe('in');
    expect(adjustRes.body.data.sourceKind).toBe('adjustment');
    expect(adjustRes.body.data.adjustedFromId).toBe(ENTRY_MANUAL_ID);
    expect(adjustRes.body.data.amountVnd).toBe(400_000);
    expect(entries).toHaveLength(4);
    expect(entries.find((e) => e.id === ENTRY_MANUAL_ID)?.amountVnd).toBe(400_000);
    expect(auditLogs[0]?.action).toBe('ledger.entry.adjusted');

    // Replay returns 200
    const replay = await request(app)
      .post(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}/adjust`)
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'adj-idem-001')
      .send({ amountVnd: 400_000, reason: 'Hủy phiếu chi nhập trùng' });
    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(entries).toHaveLength(4);

    // C6: Second distinct adjustment on already-100%-adjusted entry -> 409
    const doubleAdjust = await request(app)
      .post(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}/adjust`)
      .set('x-test-role', 'landlord')
      .set('Idempotency-Key', 'adj-idem-002')
      .send({ amountVnd: 100_000, reason: 'Cố bù trừ lần 2 vượt trần' });
    expect(doubleAdjust.status).toBe(409);

    // C6: Recursive adjustment on an adjustment entry -> 409
    const recursiveAdjust = await request(app)
      .post(`/api/v1/me/cash-ledger/${adjustRes.body.data.id}/adjust`)
      .set('x-test-role', 'landlord')
      .send({ reason: 'Cố bù trừ đệ quy' });
    expect(recursiveAdjust.status).toBe(409);

    // C6: Adjusting automated invoice payment or ticket ledger entry -> 409
    const autoPayAdjust = await request(app)
      .post(`/api/v1/me/cash-ledger/${ENTRY_PAYMENT_ID}/adjust`)
      .set('x-test-role', 'landlord')
      .send({ reason: 'Cố đảo thu hóa đơn từ sổ quỹ' });
    expect(autoPayAdjust.status).toBe(409);
  });

  it('rejects PUT, PATCH, DELETE on /me/cash-ledger/:id with 405 (append-only)', async () => {
    const { app } = createCashLedgerTestHarness();

    const putRes = await request(app)
      .put(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}`)
      .set('x-test-role', 'landlord')
      .send({});
    expect(putRes.status).toBe(405);

    const patchRes = await request(app)
      .patch(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}`)
      .set('x-test-role', 'landlord')
      .send({});
    expect(patchRes.status).toBe(405);

    const delRes = await request(app)
      .delete(`/api/v1/me/cash-ledger/${ENTRY_MANUAL_ID}`)
      .set('x-test-role', 'landlord');
    expect(delRes.status).toBe(405);
  });
});
