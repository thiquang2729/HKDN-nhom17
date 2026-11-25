import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createReportsRouter } from './reports.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const ROOM_101_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROOM_201_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ROOM_OTHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function createReportsTestHarness() {
  const auditLogs: Array<{ action: string; targetId: string | null }> = [];

  const mockDb = {
    organization: {
      findUnique: async () => ({
        id: TENANT_ID,
        name: 'Cơ sở HKDN Minh Khai',
        address: '123 Minh Khai, Hà Nội',
      }),
    },
    room: {
      findMany: async () => [
        {
          id: ROOM_101_ID,
          code: 'P101',
          floor: 1,
          capacity: 2,
          operationalStatus: 'available',
          contracts: [{ id: 'c1' }],
        },
        {
          id: ROOM_201_ID,
          code: 'P201',
          floor: 2,
          capacity: 2,
          operationalStatus: 'available',
          contracts: [],
        },
      ],
    },
    invoice: {
      findMany: async () => [
        {
          id: 'inv-1',
          roomId: ROOM_101_ID,
          billingPeriod: { code: '2026-11' },
          room: { id: ROOM_101_ID, code: 'P101', floor: 1 },
          issuedAt: new Date('2026-11-02T00:00:00Z'),
          dueOn: new Date('2026-11-10T00:00:00Z'),
          status: 'paid',
          currentTotalVnd: 5_000_000,
          paidVnd: 5_000_000,
          outstandingVnd: 0,
          lines: [
            { kind: 'rent', amountVnd: 4_200_000 },
            { kind: 'electricity', amountVnd: 600_000 },
            { kind: 'water', amountVnd: 200_000 },
          ],
        },
        {
          id: 'inv-2',
          roomId: ROOM_201_ID,
          billingPeriod: { code: '2026-10' },
          room: { id: ROOM_201_ID, code: 'P201', floor: 2 },
          issuedAt: new Date('2026-10-02T00:00:00Z'),
          dueOn: new Date('2026-10-10T00:00:00Z'),
          status: 'issued',
          currentTotalVnd: 3_500_000,
          paidVnd: 0,
          outstandingVnd: 3_500_000,
          lines: [{ kind: 'rent', amountVnd: 3_500_000 }],
        },
      ],
    },
    payment: {
      findMany: async () => [
        {
          id: 'pay-1',
          invoiceId: 'inv-1',
          amountVnd: 5_200_000,
          allocatedVnd: 5_000_000,
          excessVnd: 200_000,
          excessResolved: false,
          receivedAt: new Date('2026-11-05T00:00:00Z'),
          invoice: { id: 'inv-1', roomId: ROOM_101_ID, status: 'paid' },
        },
      ],
    },
    cashLedgerEntry: {
      findMany: async () => [
        {
          id: 'l1',
          occurredAt: new Date('2026-11-05T00:00:00Z'),
          direction: 'in',
          category: 'Thu tiền hóa đơn',
          description: 'Thu INV-1',
          amountVnd: 5_200_000,
          sourceInvoiceId: 'inv-1',
          sourcePaymentId: 'pay-1',
          sourceTicketId: null,
        },
        {
          id: 'l2',
          occurredAt: new Date('2026-11-07T00:00:00Z'),
          direction: 'out',
          category: 'Chi phí sửa chữa',
          description: 'Sửa điện P101',
          amountVnd: 350_000,
          sourceInvoiceId: null,
          sourcePaymentId: null,
          sourceTicketId: 'tkt-1',
        },
      ],
    },
    meterReading: {
      findMany: async () => [
        {
          id: 'mr-1',
          roomId: ROOM_101_ID,
          utility: 'electricity',
          consumption: 180,
          readAt: new Date('2026-11-01T00:00:00Z'),
          billingPeriod: { code: '2026-11' },
        },
        {
          id: 'mr-2',
          roomId: ROOM_101_ID,
          utility: 'water',
          consumption: 10,
          readAt: new Date('2026-11-01T00:00:00Z'),
          billingPeriod: { code: '2026-11' },
        },
      ],
    },
    auditEvent: {
      create: async (args: { data: { action: string; targetId?: string | null } }) => {
        auditLogs.push({ action: args.data.action, targetId: args.data.targetId ?? null });
        return { id: `audit-${auditLogs.length}` };
      },
    },
  };

  const portal: PortalContextHelpers = {
    db: mockDb as unknown as PortalContextHelpers['db'],
    actor: async () => fail(401, 'Unauthorized'),
    context: async (req, permission = 'organization.read') => {
      const role = String(req.header('x-test-role') || 'landlord');
      if (!permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: {
          id: `usr-${role}`,
          displayName: role === 'landlord' ? 'Chủ nhà Admin' : 'Quản lý',
        } as never,
        member: { id: `mem-${role}`, role, tenantId: TENANT_ID, status: 'active' } as never,
      };
    },
    mutate: async () => fail(500, 'Not used'),
    audit: async () => {},
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createReportsRouter(portal));

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(422).json({ detail: error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' });
      return;
    }
    if (error instanceof Problem) {
      res.status(error.status).json({ detail: error.message });
      return;
    }
    res.status(500).json({ detail: 'Internal error' });
  };
  app.use(errorHandler);

  return { app, auditLogs };
}

describe('reports.routes (FR.07.1.1 & docs/ROLES.md)', () => {
  it('chặn tuyệt đối manager và resident ở tất cả endpoint báo cáo và export (403)', async () => {
    const { app } = createReportsTestHarness();

    for (const role of ['manager', 'resident']) {
      const r1 = await request(app).get('/api/v1/me/reports/monthly').set('x-test-role', role);
      expect(r1.status).toBe(403);

      const r2 = await request(app).get('/api/v1/me/reports/occupancy').set('x-test-role', role);
      expect(r2.status).toBe(403);

      const r3 = await request(app)
        .get('/api/v1/me/reports/export?format=csv')
        .set('x-test-role', role);
      expect(r3.status).toBe(403);

      const r4 = await request(app)
        .get('/api/v1/me/reports/export?format=pdf')
        .set('x-test-role', role);
      expect(r4.status).toBe(403);
    }
  });

  it('admin xem được báo cáo tổng hợp và lọc theo tầng/thời gian chính xác', async () => {
    const { app } = createReportsTestHarness();

    const fullRes = await request(app)
      .get('/api/v1/me/reports/monthly')
      .set('x-test-role', 'landlord');
    expect(fullRes.status).toBe(200);
    expect(fullRes.body.data.occupancy.totalRooms).toBe(2);
    expect(fullRes.body.data.occupancy.occupiedRooms).toBe(1);
    expect(fullRes.body.data.financials.invoicedVnd).toBe(8_500_000);
    expect(fullRes.body.data.financials.allocatedCollectionsVnd).toBe(5_000_000);
    expect(fullRes.body.data.financials.receivedVnd).toBe(5_200_000);
    expect(fullRes.body.data.financials.pendingExcessVnd).toBe(200_000);
    expect(fullRes.body.data.utilityConsumption.totalElectricityKwh).toBe(180);

    // Lọc theo tầng 1
    const floorRes = await request(app)
      .get('/api/v1/me/reports/monthly?floor=1')
      .set('x-test-role', 'landlord');
    expect(floorRes.status).toBe(200);
    expect(floorRes.body.data.occupancy.totalRooms).toBe(1);
    expect(floorRes.body.data.financials.invoicedVnd).toBe(5_000_000);

    // Lọc khoảng ngày không hợp lệ (from > to) -> 422
    const invalidDateRes = await request(app)
      .get('/api/v1/me/reports/monthly?from=2026-12-01&to=2026-11-01')
      .set('x-test-role', 'landlord');
    expect(invalidDateRes.status).toBe(422);

    // Lọc phòng không tồn tại -> 404
    const notFoundRoomRes = await request(app)
      .get(`/api/v1/me/reports/monthly?roomId=${ROOM_OTHER_ID}`)
      .set('x-test-role', 'landlord');
    expect(notFoundRoomRes.status).toBe(404);
  });

  it('admin xem được /me/reports/occupancy và xuất CSV/PDF có ghi audit', async () => {
    const { app, auditLogs } = createReportsTestHarness();

    const occRes = await request(app)
      .get('/api/v1/me/reports/occupancy')
      .set('x-test-role', 'landlord');
    expect(occRes.status).toBe(200);
    expect(occRes.body.data.occupancyRate).toBe(0.5);

    const csvRes = await request(app)
      .get('/api/v1/me/reports/export?format=csv')
      .set('x-test-role', 'landlord');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.headers['content-disposition']).toContain('attachment; filename=');
    expect(csvRes.text).toContain('BÁO CÁO QUẢN TRỊ');

    const pdfRes = await request(app)
      .get('/api/v1/me/reports/export?format=pdf')
      .set('x-test-role', 'landlord');
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.body.data.format).toBe('pdf');
    expect(pdfRes.body.data.report.facility.name).toBe('Cơ sở HKDN Minh Khai');

    expect(auditLogs.map((a) => a.action)).toEqual([
      'reports.exported.csv',
      'reports.exported.pdf',
    ]);
  });
});
