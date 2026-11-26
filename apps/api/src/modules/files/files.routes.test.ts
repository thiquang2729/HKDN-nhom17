import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { InMemoryObjectStorageAdapter } from '../../infrastructure/storage/r2-storage.js';
import { Problem, type PortalContextHelpers } from '../../portal/context.js';
import { createFilesRouter } from './files.routes.js';

const TENANT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_ADMIN = '11111111-1111-4111-8111-111111111111';
const USER_MANAGER = '11111111-1111-4111-8111-111111111112';
const USER_RESIDENT = '11111111-1111-4111-8111-111111111113';
const RESIDENT_ID = '22222222-2222-4222-8222-222222222221';

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n', 'ascii');

interface MockFileRow {
  id: string;
  tenantId: string | null;
  uploadedById: string;
  purpose: string;
  storageProvider: string;
  bucket: string;
  objectKey: string;
  fileName: string;
  mimeType: string;
  mediaKind: string;
  byteSize: number;
  checksumSha256: string;
  status: string;
  createdAt: Date;
}

function createFilesTestHarness() {
  const storage = new InMemoryObjectStorageAdapter();
  const files: MockFileRow[] = [];
  const auditLogs: Array<{ action: string; targetId: string | null }> = [];
  let seq = 1;

  const users = new Map([
    [
      USER_ADMIN,
      {
        id: USER_ADMIN,
        displayName: 'Admin',
        memberships: [{ tenantId: TENANT_ID, role: 'landlord', status: 'active' }],
      },
    ],
    [
      USER_MANAGER,
      {
        id: USER_MANAGER,
        displayName: 'Manager',
        memberships: [{ tenantId: TENANT_ID, role: 'manager', status: 'active' }],
      },
    ],
    [
      USER_RESIDENT,
      {
        id: USER_RESIDENT,
        displayName: 'Resident',
        memberships: [{ tenantId: TENANT_ID, role: 'resident', status: 'active' }],
      },
    ],
  ]);

  const fakeDb = {
    fileObject: {
      create: async ({ data }: { data: Omit<MockFileRow, 'id' | 'createdAt'> }) => {
        const row: MockFileRow = {
          ...data,
          id: `77777777-7777-4777-8777-00000000000${seq++}`,
          createdAt: new Date(),
        };
        files.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        files.find((f) => f.id === where.id) ?? null,
    },
    auditEvent: {
      create: async ({ data }: { data: { action: string; targetId?: string | null } }) => {
        auditLogs.push({ action: data.action, targetId: data.targetId ?? null });
        return data;
      },
    },
    resident: {
      findFirst: async ({ where }: { where: { userId: string } }) =>
        where.userId === USER_RESIDENT ? { id: RESIDENT_ID } : null,
    },
    membership: { findMany: async () => [] },
    invoiceLine: { findFirst: async () => null },
    payment: { findFirst: async () => null },
    ticket: { findFirst: async () => null },
    notice: { findFirst: async () => null },
    $transaction: async <T>(fn: (tx: typeof fakeDb) => Promise<T>) => fn(fakeDb),
  };

  const portal: PortalContextHelpers = {
    db: fakeDb as unknown as PortalContextHelpers['db'],
    actor: async (req) => {
      const uid = req.get('x-test-user-id') ?? USER_ADMIN;
      const user = users.get(uid)!;
      return {
        session: {} as Awaited<ReturnType<PortalContextHelpers['actor']>>['session'],
        user: user as unknown as Awaited<ReturnType<PortalContextHelpers['actor']>>['user'],
      };
    },
    context: async () => {
      throw new Error('unused');
    },
    mutate: async () => {
      throw new Error('unused');
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use('/api/v1', createFilesRouter(portal, storage));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    if (err instanceof ZodError) {
      res.status(422).json({ detail: err.issues[0]?.message ?? 'Invalid' });
      return;
    }
    res.status(500).json({ detail: String(err) });
  };
  app.use(errorHandler);

  return { app, storage, files, auditLogs };
}

describe('files.routes (Cloudflare R2 / FR.09.5.1)', () => {
  it('uploads PNG to R2, validates magic bytes, stores FileObject metadata, and returns presigned URL', async () => {
    const { app, storage, files, auditLogs } = createFilesTestHarness();

    const uploadRes = await request(app)
      .post('/api/v1/me/files/upload')
      .set('x-test-user-id', USER_MANAGER)
      .set('X-Tenant-Id', TENANT_ID)
      .field('purpose', 'meter_evidence')
      .attach('file', PNG_BYTES, { filename: 'meter-101.png', contentType: 'image/png' });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.mimeType).toBe('image/png');
    expect(uploadRes.body.checksumSha256).toHaveLength(64);
    expect(uploadRes.body.url).toMatch(/^https:\/\/r2-test\.local\//);
    expect(files).toHaveLength(1);
    expect(storage.hasObject(files[0]!.objectKey)).toBe(true);
    expect(auditLogs.some((a) => a.action === 'files.uploaded')).toBe(true);

    // Manager can refresh presigned URL for meter_evidence
    const urlRes = await request(app)
      .get(`/api/v1/me/files/${uploadRes.body.id}/url`)
      .set('x-test-user-id', USER_MANAGER);
    expect(urlRes.status).toBe(200);
    expect(urlRes.body.url).toMatch(/^https:\/\/r2-test\.local\//);

    // Unrelated resident cannot access meter_evidence -> 403 + denial audit
    const deniedRes = await request(app)
      .get(`/api/v1/me/files/${uploadRes.body.id}/url`)
      .set('x-test-user-id', USER_RESIDENT);
    expect(deniedRes.status).toBe(403);
    expect(auditLogs.some((a) => a.action === 'files.access.denied')).toBe(true);
  });

  it('blocks manager from uploading or reading admin-only ledger_evidence', async () => {
    const { app, auditLogs } = createFilesTestHarness();

    const managerUpload = await request(app)
      .post('/api/v1/me/files/upload')
      .set('x-test-user-id', USER_MANAGER)
      .set('X-Tenant-Id', TENANT_ID)
      .field('purpose', 'ledger_evidence')
      .attach('file', PDF_BYTES, { filename: 'phieu-chi.pdf', contentType: 'application/pdf' });
    expect(managerUpload.status).toBe(403);

    const adminUpload = await request(app)
      .post('/api/v1/me/files/upload')
      .set('x-test-user-id', USER_ADMIN)
      .set('X-Tenant-Id', TENANT_ID)
      .field('purpose', 'ledger_evidence')
      .attach('file', PDF_BYTES, { filename: 'phieu-chi.pdf', contentType: 'application/pdf' });
    expect(adminUpload.status).toBe(201);

    const managerRead = await request(app)
      .get(`/api/v1/me/files/${adminUpload.body.id}/url`)
      .set('x-test-user-id', USER_MANAGER);
    expect(managerRead.status).toBe(403);
    expect(auditLogs.some((a) => a.action === 'files.access.denied')).toBe(true);
  });

  it('rejects spoofed extension / invalid magic bytes', async () => {
    const { app } = createFilesTestHarness();
    const res = await request(app)
      .post('/api/v1/me/files/upload')
      .set('x-test-user-id', USER_ADMIN)
      .set('X-Tenant-Id', TENANT_ID)
      .field('purpose', 'meter_evidence')
      .attach('file', Buffer.from('<svg></svg>'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
  });
});
