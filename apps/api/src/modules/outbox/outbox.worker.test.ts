import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createOutboxRouter } from './outbox.routes.js';
import { MAX_OUTBOX_ATTEMPTS, processPendingOutboxJobs } from './outbox.worker.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';

interface MockJobRow {
  id: string;
  tenantId: string;
  jobType: string;
  idempotencyKey: string;
  payloadJson: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function createOutboxTestHarness() {
  const jobs: MockJobRow[] = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenantId: TENANT_ID,
      jobType: 'invoice_pdf',
      idempotencyKey: 'invoice_pdf:inv-1',
      payloadJson: JSON.stringify({ invoiceId: 'inv-1', invoiceNumber: 'INV-202611-P101' }),
      status: 'queued',
      attempts: 0,
      lastError: null,
      createdAt: new Date('2026-11-25T08:00:00Z'),
      updatedAt: new Date('2026-11-25T08:00:00Z'),
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenantId: TENANT_ID,
      jobType: 'notice_delivery',
      idempotencyKey: 'notice:ntc-future',
      payloadJson: JSON.stringify({ noticeId: 'ntc-future' }),
      status: 'queued',
      attempts: 0,
      lastError: null,
      createdAt: new Date('2026-11-25T08:01:00Z'),
      updatedAt: new Date('2026-11-25T08:01:00Z'),
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      tenantId: TENANT_ID,
      jobType: 'ticket_notification',
      idempotencyKey: 'ticket:missing',
      payloadJson: JSON.stringify({ ticketId: 'missing-ticket' }),
      status: 'queued',
      attempts: 0,
      lastError: null,
      createdAt: new Date('2026-11-25T08:02:00Z'),
      updatedAt: new Date('2026-11-25T08:02:00Z'),
    },
  ];

  const notices = [
    {
      id: 'ntc-future',
      tenantId: TENANT_ID,
      status: 'published',
      visibleFrom: new Date('2026-11-26T00:00:00Z'),
      expiresAt: null as Date | null,
    },
    {
      id: 'ntc-expired',
      tenantId: TENANT_ID,
      status: 'published',
      visibleFrom: new Date('2026-11-20T00:00:00Z'),
      expiresAt: new Date('2026-11-24T23:59:59Z'),
    },
  ];

  const auditEvents: Array<{ action: string; targetId: string | null }> = [];

  const mockDb = {
    notice: {
      findMany: async ({ where }: { where: { status?: string; expiresAt?: { lte: Date } } }) =>
        notices.filter(
          (n) =>
            n.status === where.status &&
            n.expiresAt !== null &&
            (!where.expiresAt?.lte || n.expiresAt <= where.expiresAt.lte),
        ),
      findFirst: async ({ where }: { where: { id: string } }) =>
        notices.find((n) => n.id === where.id) ?? null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string };
        data: { status: string };
      }) => {
        const found = notices.find((n) => n.id === where.id && n.status === where.status);
        if (!found) return { count: 0 };
        found.status = data.status;
        return { count: 1 };
      },
    },
    auditEvent: {
      create: async ({ data }: { data: { action: string; targetId: string | null } }) => {
        auditEvents.push({ action: data.action, targetId: data.targetId });
        return data;
      },
    },
    outboxJob: {
      findMany: async ({ where }: { where: { tenantId?: string } }) =>
        jobs.filter((j) => {
          if (where.tenantId && j.tenantId !== where.tenantId) return false;
          return (
            j.status === 'queued' ||
            (j.status === 'failed' && j.attempts < MAX_OUTBOX_ATTEMPTS)
          );
        }),
      findFirst: async ({ where }: { where: { id: string; tenantId: string } }) =>
        jobs.find((j) => j.id === where.id && j.tenantId === where.tenantId) ?? null,
      findUnique: async ({ where }: { where: { id: string } }) =>
        jobs.find((j) => j.id === where.id) ?? null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string; attempts: number };
        data: { status: string; attempts: { increment: number } };
      }) => {
        const found = jobs.find(
          (j) =>
            j.id === where.id &&
            j.status === where.status &&
            j.attempts === where.attempts,
        );
        if (!found) return { count: 0 };
        found.status = data.status;
        found.attempts += data.attempts.increment;
        found.updatedAt = new Date('2026-11-25T09:00:00Z');
        return { count: 1 };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockJobRow>;
      }) => {
        const found = jobs.find((j) => j.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date('2026-11-25T09:00:00Z') });
        return found;
      },
    },
    invoice: {
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === 'inv-1' ? { id: 'inv-1', status: 'issued' } : null,
    },
    ticket: {
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === 'tkt-1' ? { id: 'tkt-1' } : null,
    },
  };

  const portal: PortalContextHelpers = {
    db: mockDb as unknown as PortalContextHelpers['db'],
    actor: async () => {
      throw new Error('not used');
    },
    context: async (req, permission = 'jobs.read') => {
      const role = req.get('x-test-role') ?? 'landlord';
      if (!permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: { id: 'admin-1', displayName: 'Admin' } as unknown as Awaited<
          ReturnType<PortalContextHelpers['context']>
        >['user'],
        member: { role } as unknown as Awaited<
          ReturnType<PortalContextHelpers['context']>
        >['member'],
      };
    },
    mutate: async (req, permission, fn) => {
      const ctx = await portal.context(req, permission);
      return fn(mockDb as unknown as Parameters<typeof fn>[0], ctx);
    },
    audit: async () => {},
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createOutboxRouter(portal));
  const errHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    res.status(500).json({ detail: 'Internal error' });
  };
  app.use(errHandler);

  return {
    app,
    db: mockDb as unknown as PrismaClient,
    jobs,
    notices,
    auditEvents,
  };
}

describe('outbox.worker & routes (C8)', () => {
  it('completes valid jobs, defers future notice_delivery, retries failing jobs up to MAX_OUTBOX_ATTEMPTS, and atomically sweeps expired notices', async () => {
    const { db, jobs, notices, auditEvents } = createOutboxTestHarness();
    const now = new Date('2026-11-25T10:00:00Z');

    const run1 = await processPendingOutboxJobs(db, { now });
    expect(run1).toEqual({
      claimed: 2,
      completed: 1,
      failed: 1,
      deferred: 1,
      autoWithdrawnNotices: 1,
    });
    expect(jobs[0]?.status).toBe('completed');
    expect(jobs[1]?.status).toBe('queued'); // still deferred until 2026-11-26
    expect(jobs[2]?.status).toBe('failed');
    expect(jobs[2]?.attempts).toBe(1);
    expect(notices[1]?.status).toBe('withdrawn');
    expect(auditEvents).toHaveLength(1);

    // Run 2 & Run 3 exhaust retries for jobs[2] -> stops claiming at attempts === 3
    await processPendingOutboxJobs(db, { now });
    await processPendingOutboxJobs(db, { now });
    expect(jobs[2]?.attempts).toBe(MAX_OUTBOX_ATTEMPTS);

    const run4 = await processPendingOutboxJobs(db, { now });
    expect(run4.claimed).toBe(0); // dead-lettered after 3 attempts, notice still deferred

    // Once visibleFrom arrives, deferred notice_delivery completes!
    const runAfterVisible = await processPendingOutboxJobs(db, {
      now: new Date('2026-11-26T01:00:00Z'),
    });
    expect(runAfterVisible.completed).toBe(1);
    expect(jobs[1]?.status).toBe('completed');
  });

  it('blocks resident from /me/jobs/process (403) and allows admin/manager to trigger & retry jobs', async () => {
    const { app } = createOutboxTestHarness();

    const blocked = await request(app)
      .post('/api/v1/me/jobs/process')
      .set('x-test-role', 'resident');
    expect(blocked.status).toBe(403);

    const processed = await request(app)
      .post('/api/v1/me/jobs/process')
      .set('x-test-role', 'landlord');
    expect(processed.status).toBe(200);
    expect(processed.body.data.completed).toBe(1);
  });
});
