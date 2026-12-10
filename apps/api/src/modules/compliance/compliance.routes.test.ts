import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { InMemoryObjectStorageAdapter } from '../../infrastructure/storage/r2-storage.js';
import {
  Problem,
  fail,
  permissions,
  type PortalContextHelpers,
} from '../../portal/context.js';
import { sealIdentity } from '../../portal/security.js';
import { createComplianceRouter } from './compliance.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const RESIDENT_ID = '22222222-2222-4222-8222-222222222222';
const ROOM_ID = '33333333-3333-4333-8333-333333333333';
const CONTRACT_ID = '44444444-4444-4444-8444-444444444444';
const SECRET = 'x'.repeat(64);

function createComplianceTestHarness() {
  const sealed = sealIdentity('079203009999', SECRET);
  const storage = new InMemoryObjectStorageAdapter();
  const auditLogs: Array<{ action: string; targetId: string | null }> = [];

  let registration: Record<string, unknown> | null = null;
  const outboxJobs: Array<Record<string, unknown>> = [];
  const exportJobs: Array<Record<string, unknown>> = [];
  const files: Array<Record<string, unknown>> = [];

  const mockDb = {
    resident: {
      findMany: async () => [
        {
          id: RESIDENT_ID,
          tenantId: TENANT_ID,
          userId: 'user-res-1',
          nationalIdEncrypted: sealed.nationalIdEncrypted,
          nationalIdHash: sealed.nationalIdHash,
          status: 'active',
          user: {
            displayName: 'Trần Thị Bình',
            email: 'binh@example.com',
            phone: '0912345678',
          },
          residenceRegistration: registration,
          contracts: [
            {
              id: CONTRACT_ID,
              roomId: ROOM_ID,
              status: 'active',
              startsOn: new Date('2026-10-01T00:00:00Z'),
              endsOn: new Date('2027-10-01T00:00:00Z'),
              room: { id: ROOM_ID, code: 'P102', floor: 1 },
            },
          ],
          contractParticipants: [],
        },
      ],
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === RESIDENT_ID ? { id: RESIDENT_ID } : null,
    },
    room: {
      findMany: async () => [{ id: ROOM_ID, code: 'P102', floor: 1 }],
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === ROOM_ID ? { id: ROOM_ID } : null,
    },
    membership: {
      findFirst: async () => ({
        user: { displayName: 'Chủ Nhà HKDN', phone: '0909000111' },
      }),
    },
    residenceRegistration: {
      upsert: async ({ create }: { create: Record<string, unknown> }) => {
        registration = {
          id: 'reg-1',
          ...create,
          updatedAt: new Date('2026-12-10T08:00:00Z'),
        };
        return registration;
      },
    },
    notice: {
      findMany: async () => [],
    },
    outboxJob: {
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `outbox-${outboxJobs.length + 1}`,
          attempts: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        outboxJobs.push(row);
        return row;
      },
      findMany: async () => outboxJobs.filter((j) => j.status === 'queued'),
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string };
        data: { status: string };
      }) => {
        const job = outboxJobs.find((j) => j.id === where.id && j.status === where.status);
        if (!job) return { count: 0 };
        job.status = data.status;
        job.attempts = Number(job.attempts || 0) + 1;
        return { count: 1 };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const job = outboxJobs.find((j) => j.id === where.id);
        if (job) Object.assign(job, data);
        return job;
      },
    },
    residenceExportJob: {
      findMany: async () =>
        exportJobs.map((j) => ({
          ...j,
          file: files.find((f) => f.id === j.fileId) ?? null,
        })),
      findFirst: async ({ where }: { where: { id?: string; outboxJobId?: string } }) => {
        const found = exportJobs.find(
          (j) =>
            (where.id && j.id === where.id) ||
            (where.outboxJobId && j.outboxJobId === where.outboxJobId),
        );
        if (!found) return null;
        return {
          ...found,
          tenant: { name: 'Nhà trọ HKDN', address: '123 Lê Văn Việt, TP.HCM' },
          file: files.find((f) => f.id === found.fileId) ?? null,
        };
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = exportJobs.find((j) => j.id === where.id);
        if (!found) return null;
        return {
          ...found,
          file: files.find((f) => f.id === found.fileId) ?? null,
        };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          rowCount: 0,
          fileId: null,
          errorMessage: null,
          completedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        exportJobs.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const found = exportJobs.find((j) => j.id === where.id);
        if (found) Object.assign(found, data);
        return found;
      },
    },
    fileObject: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `file-${files.length + 1}`, ...data };
        files.push(row);
        return row;
      },
    },
    auditEvent: {
      create: async ({ data }: { data: { action: string; targetId?: string | null } }) => {
        auditLogs.push({ action: data.action, targetId: data.targetId ?? null });
        return data;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockDb),
  };

  const helpers: PortalContextHelpers = {
    db: mockDb as unknown as PortalContextHelpers['db'],
    actor: async () => {
      throw new Error('not used directly');
    },
    context: async (req, permission = 'organization.read') => {
      const role = req.get('x-test-role') || 'landlord';
      if (!permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: {
          id: 'actor-1',
          displayName: 'Admin HKDN',
          phone: '0909000111',
        } as never,
        member: {
          id: 'mem-1',
          role,
          status: 'active',
          tenantId: TENANT_ID,
          tenant: { name: 'Nhà trọ HKDN', address: '123 Lê Văn Việt, TP.HCM' },
        } as never,
      };
    },
    mutate: async (req, permission, fn) => {
      const ctx = await helpers.context(req, permission);
      return fn(mockDb as never, ctx);
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createComplianceRouter(helpers, { secret: SECRET, storage }));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      res.status(422).json({ detail: err.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' });
      return;
    }
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    res.status(500).json({ detail: err instanceof Error ? err.message : 'Internal error' });
  };
  app.use(errorHandler);

  return { app, storage, files, auditLogs };
}

describe('compliance.routes', () => {
  it('blocks manager and resident with 403 on all compliance endpoints', async () => {
    const { app } = createComplianceTestHarness();

    for (const role of ['manager', 'resident']) {
      const listRes = await request(app)
        .get('/api/v1/me/compliance/residents')
        .set('x-test-role', role);
      expect(listRes.status).toBe(403);

      const exportRes = await request(app)
        .post('/api/v1/me/compliance/exports')
        .set('x-test-role', role)
        .send({ templateVersion: 'asm_v1' });
      expect(exportRes.status).toBe(403);
    }
  });

  it('lists residents with masked CCCD, updates registration, returns CT01 and runs Outbox Excel export', async () => {
    const { app, storage, files } = createComplianceTestHarness();

    // 1. List residents — CCCD must be masked
    const listRes = await request(app)
      .get('/api/v1/me/compliance/residents')
      .set('x-test-role', 'landlord');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].maskedNationalId).toBe('••••••••9999');
    expect(listRes.body.data.items[0].nationalId).toBeUndefined();

    // 2. Update registration status
    const putRes = await request(app)
      .put(`/api/v1/me/compliance/residents/${RESIDENT_ID}`)
      .set('x-test-role', 'landlord')
      .send({
        registrationType: 'temporary_residence',
        status: 'registered',
        registeredOn: '2026-10-05',
        expiresOn: '2027-10-05',
        policeAuthority: 'Công an Phường Tăng Nhơn Phú A',
        declarationCode: 'CT01-2026-88',
        reason: 'Thuê trọ',
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.status).toBe('registered');

    // 3. Fetch CT01 print payload (decrypted CCCD + null blank personal fields)
    const ct01Res = await request(app)
      .get(`/api/v1/me/compliance/residents/${RESIDENT_ID}/ct01`)
      .set('x-test-role', 'landlord');
    expect(ct01Res.status).toBe(200);
    expect(ct01Res.body.data.nationalId).toBe('079203009999');
    expect(ct01Res.body.data.dateOfBirth).toBeNull();
    expect(ct01Res.body.data.permanentAddress).toBeNull();
    expect(ct01Res.body.data.policeAuthority).toBe('Công an Phường Tăng Nhơn Phú A');

    // 4. Request restricted Excel export via OutboxJob -> FileObject -> Signed download URL
    const expRes = await request(app)
      .post('/api/v1/me/compliance/exports')
      .set('x-test-role', 'landlord')
      .send({ templateVersion: 'asm_v1' });
    expect(expRes.status).toBe(202);
    expect(expRes.body.data.status).toBe('completed');
    expect(expRes.body.data.rowCount).toBe(1);
    expect(expRes.body.data.fileId).toBeTruthy();
    expect(files).toHaveLength(1);
    expect(storage.hasObject(String(files[0]!.objectKey))).toBe(true);

    // 5. Fetch short-lived signed download URL
    const dlRes = await request(app)
      .get(`/api/v1/me/compliance/exports/${expRes.body.data.id}/download-url`)
      .set('x-test-role', 'landlord');
    expect(dlRes.status).toBe(200);
    expect(dlRes.body.data.url).toContain('https://r2-test.local/');
    expect(dlRes.body.data.fileName).toMatch(/\.xlsx$/);
    expect(dlRes.body.data.expiresInSeconds).toBe(300);
  });
});
