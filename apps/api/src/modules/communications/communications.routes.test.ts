import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { sweepExpiredPublishedNotices } from '../outbox/outbox.worker.js';
import { createCommunicationsRouter } from './communications.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const RES_1_ID = '22222222-2222-4222-8222-222222222221';
const RES_2_ID = '22222222-2222-4222-8222-222222222222';
const USER_RES_1 = '33333333-3333-4333-8333-333333333331';
const USER_RES_2 = '33333333-3333-4333-8333-333333333332';

interface NoticeRowMock {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  importance: string;
  targetScope: string;
  targetFilter: string | null;
  status: string;
  revision: number;
  lockVersion: number;
  recipientSnapshotted: boolean;
  publishedById: string;
  publishedByName: string;
  createdAt: Date;
  publishedAt: Date | null;
  visibleFrom: Date | null;
  expiresAt: Date | null;
  updatedAt: Date;
  withdrawnAt: Date | null;
  withdrawnById: string | null;
  withdrawnByName: string | null;
  withdrawalReason: string | null;
}

function createCommunicationsTestHarness() {
  let seq = 1;
  const nextUuid = () =>
    `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

  const residents = [
    {
      id: RES_1_ID,
      tenantId: TENANT_ID,
      userId: USER_RES_1,
      status: 'active',
      user: { displayName: 'Nguyễn Minh Anh' },
      contracts: [{ room: { code: 'P101', floor: 1 } }],
    },
    {
      id: RES_2_ID,
      tenantId: TENANT_ID,
      userId: USER_RES_2,
      status: 'active',
      user: { displayName: 'Trần Quốc Bảo' },
      contracts: [{ room: { code: 'P201', floor: 2 } }],
    },
  ];

  const notices: NoticeRowMock[] = [];
  const noticeRecipients: {
    id: string;
    noticeId: string;
    residentId: string;
    userId?: string | null;
    residentName?: string | null;
    roomCode?: string | null;
    floor?: number | null;
  }[] = [];
  const noticeAttachments: {
    id: string;
    noticeId: string;
    evidenceCode: string;
    fileName: string;
    dataUrl: string | null;
    byteSize: number | null;
    createdAt: Date;
  }[] = [];
  const noticeRevisions: {
    id: string;
    noticeId: string;
    version: number;
    title: string;
    body: string;
    importance: string;
    targetScope: string;
    changeNote: string;
    actorId: string;
    actorName: string;
    occurredAt: Date;
  }[] = [];
  const noticeReads: {
    id: string;
    noticeId: string;
    userId: string;
    readAt: Date;
    readRevision: number;
  }[] = [];
  const outboxJobs: { id: string; tenantId: string; jobType: string; idempotencyKey: string }[] = [];
  const auditLogs: { action: string; targetId: string }[] = [];

  const hydrate = (n: NoticeRowMock, readUserFilter?: string) => ({
    ...n,
    reads: noticeReads
      .filter((r) => r.noticeId === n.id && (!readUserFilter || r.userId === readUserFilter))
      .map((r) => ({ userId: r.userId, readAt: r.readAt, readRevision: r.readRevision })),
    recipients: noticeRecipients
      .filter((r) => r.noticeId === n.id)
      .map((r) => ({
        residentId: r.residentId,
        userId: r.userId ?? null,
        residentName: r.residentName ?? null,
        roomCode: r.roomCode ?? null,
        floor: r.floor ?? null,
      })),
    attachments: noticeAttachments
      .filter((a) => a.noticeId === n.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((a) => ({
        ...a,
        file: a.fileId ? (mockFiles.get(a.fileId) ?? null) : null,
      })),
    revisions: noticeRevisions
      .filter((rev) => rev.noticeId === n.id)
      .sort((a, b) => b.version - a.version),
    _count: {
      revisions: noticeRevisions.filter((rev) => rev.noticeId === n.id).length,
      reads: noticeReads.filter((r) => r.noticeId === n.id).length,
    },
  });

  const mockFiles = new Map([
    [
      '77777777-7777-4777-8777-777777777721',
      {
        id: '77777777-7777-4777-8777-777777777721',
        tenantId: TENANT_ID,
        uploadedById: '99999999-9999-4999-8999-999999999999',
        purpose: 'notice_attachment',
        storageProvider: 'memory',
        bucket: 'hkdn-test-memory',
        objectKey: `hkdn/${TENANT_ID}/notice_attachment/2026/11/noi-quy-pccc.pdf`,
        fileName: 'noi-quy-pccc.pdf',
        mimeType: 'application/pdf',
        mediaKind: 'pdf',
        byteSize: 1024,
        checksumSha256: 'a'.repeat(64),
        status: 'available',
        createdAt: new Date(),
      },
    ],
    [
      '77777777-7777-4777-8777-777777777722',
      {
        id: '77777777-7777-4777-8777-777777777722',
        tenantId: TENANT_ID,
        uploadedById: '99999999-9999-4999-8999-999999999999',
        purpose: 'notice_attachment',
        storageProvider: 'memory',
        bucket: 'hkdn-test-memory',
        objectKey: `hkdn/${TENANT_ID}/notice_attachment/2026/11/so-do.png`,
        fileName: 'so-do-thoat-hiem.png',
        mimeType: 'image/png',
        mediaKind: 'image',
        byteSize: 512,
        checksumSha256: 'b'.repeat(64),
        status: 'available',
        createdAt: new Date(),
      },
    ],
  ]);

  const dbMock = {
    fileObject: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        mockFiles.get(where.id) ?? null,
    },
    resident: {
      findMany: async () => residents,
      findFirst: async ({ where }: { where: { tenantId: string; userId: string } }) =>
        residents.find((r) => r.tenantId === where.tenantId && r.userId === where.userId) ?? null,
      count: async ({
        where,
      }: {
        where: { tenantId: string; status?: string; id?: { in: string[] } };
      }) =>
        residents.filter(
          (r) =>
            r.tenantId === where.tenantId &&
            (!where.status || r.status === where.status) &&
            (!where.id?.in || where.id.in.includes(r.id)),
        ).length,
    },
    notice: {
      findMany: async ({
        where,
        include,
      }: {
        where: { tenantId: string; status?: string; expiresAt?: { lte?: Date } };
        include?: { reads?: { where?: { userId?: string } } };
      }) =>
        notices
          .filter(
            (n) =>
              n.tenantId === where.tenantId &&
              (!where.status || n.status === where.status) &&
              (!where.expiresAt?.lte ||
                (n.expiresAt !== null && n.expiresAt.getTime() <= where.expiresAt.lte.getTime())),
          )
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
          .map((n) => hydrate(n, include?.reads?.where?.userId)),
      findFirst: async ({
        where,
        include,
      }: {
        where: { id: string; tenantId: string; status?: string };
        include?: { reads?: { where?: { userId?: string } } };
      }) => {
        const found = notices.find(
          (n) =>
            n.id === where.id &&
            n.tenantId === where.tenantId &&
            (!where.status || n.status === where.status),
        );
        return found ? hydrate(found, include?.reads?.where?.userId) : null;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const id = nextUuid();
        const row: NoticeRowMock = {
          id,
          tenantId: String(data.tenantId),
          title: String(data.title),
          body: String(data.body),
          importance: String(data.importance ?? 'normal'),
          targetScope: String(data.targetScope ?? 'all_residents'),
          targetFilter: (data.targetFilter as string | null) ?? null,
          status: String(data.status ?? 'draft'),
          revision: Number(data.revision ?? 1),
          lockVersion: Number(data.lockVersion ?? 1),
          recipientSnapshotted: Boolean(data.recipientSnapshotted ?? false),
          publishedById: String(data.publishedById),
          publishedByName: String(data.publishedByName),
          createdAt: now,
          publishedAt: (data.publishedAt as Date | null) ?? null,
          visibleFrom: (data.visibleFrom as Date | null) ?? null,
          expiresAt: (data.expiresAt as Date | null) ?? null,
          updatedAt: now,
          withdrawnAt: null,
          withdrawnById: null,
          withdrawnByName: null,
          withdrawalReason: null,
        };
        notices.push(row);

        const recCreate = (
          data.recipients as
            | {
                create?: {
                  residentId: string;
                  userId?: string | null;
                  residentName?: string | null;
                  roomCode?: string | null;
                  floor?: number | null;
                }[];
              }
            | undefined
        )?.create;
        if (recCreate) {
          for (const rec of recCreate) {
            noticeRecipients.push({ id: nextUuid(), noticeId: id, ...rec });
          }
        }
        const attCreate = (
          data.attachments as
            | {
                create?: {
                  fileId?: string | null;
                  evidenceCode: string;
                  fileName: string;
                  byteSize?: number | null;
                }[];
              }
            | undefined
        )?.create;
        if (attCreate) {
          for (const att of attCreate) {
            noticeAttachments.push({
              id: nextUuid(),
              noticeId: id,
              fileId: att.fileId ?? null,
              evidenceCode: att.evidenceCode,
              fileName: att.fileName,
              byteSize: att.byteSize ?? null,
              createdAt: now,
            });
          }
        }
        const revCreate = (
          data.revisions as
            | {
                create?: {
                  version: number;
                  title: string;
                  body: string;
                  importance: string;
                  targetScope: string;
                  changeNote: string;
                  actorId: string;
                  actorName: string;
                  occurredAt: Date;
                };
              }
            | undefined
        )?.create;
        if (revCreate) {
          noticeRevisions.push({ id: nextUuid(), noticeId: id, ...revCreate });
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
        const row = notices.find((n) => n.id === where.id);
        if (!row) throw new Error('Notice not found');
        if (data.title !== undefined) row.title = String(data.title);
        if (data.body !== undefined) row.body = String(data.body);
        if (data.importance !== undefined) row.importance = String(data.importance);
        if (data.targetScope !== undefined) row.targetScope = String(data.targetScope);
        if (data.targetFilter !== undefined) row.targetFilter = data.targetFilter as string | null;
        if (data.status !== undefined) row.status = String(data.status);
        if (data.revision !== undefined) row.revision = Number(data.revision);
        const lockOp = data.lockVersion as { increment?: number } | number | undefined;
        if (typeof lockOp === 'number') row.lockVersion = lockOp;
        else if (lockOp?.increment) row.lockVersion += lockOp.increment;
        if (data.recipientSnapshotted !== undefined) {
          row.recipientSnapshotted = Boolean(data.recipientSnapshotted);
        }
        if (data.publishedAt !== undefined) row.publishedAt = data.publishedAt as Date | null;
        if (data.visibleFrom !== undefined) row.visibleFrom = data.visibleFrom as Date | null;
        if (data.expiresAt !== undefined) row.expiresAt = data.expiresAt as Date | null;
        if (data.publishedById !== undefined) row.publishedById = String(data.publishedById);
        if (data.publishedByName !== undefined) row.publishedByName = String(data.publishedByName);
        if (data.withdrawnAt !== undefined) row.withdrawnAt = data.withdrawnAt as Date | null;
        if (data.withdrawnById !== undefined) row.withdrawnById = data.withdrawnById as string | null;
        if (data.withdrawnByName !== undefined) row.withdrawnByName = data.withdrawnByName as string | null;
        if (data.withdrawalReason !== undefined) row.withdrawalReason = data.withdrawalReason as string | null;
        row.updatedAt = new Date();

        const revCreate = (
          data.revisions as
            | {
                create?: {
                  version: number;
                  title: string;
                  body: string;
                  importance: string;
                  targetScope: string;
                  changeNote: string;
                  actorId: string;
                  actorName: string;
                  occurredAt: Date;
                };
              }
            | undefined
        )?.create;
        if (revCreate) {
          noticeRevisions.push({ id: nextUuid(), noticeId: row.id, ...revCreate });
        }

        return hydrate(row);
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = notices.findIndex((n) => n.id === where.id);
        if (idx >= 0) notices.splice(idx, 1);
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status?: string };
        data: Record<string, unknown>;
      }) => {
        const row = notices.find(
          (n) => n.id === where.id && (!where.status || n.status === where.status),
        );
        if (!row) return { count: 0 };
        if (data.status !== undefined) row.status = String(data.status);
        if (data.withdrawnAt !== undefined) row.withdrawnAt = data.withdrawnAt as Date | null;
        if (data.withdrawnByName !== undefined) {
          row.withdrawnByName = data.withdrawnByName as string | null;
        }
        if (data.withdrawalReason !== undefined) {
          row.withdrawalReason = data.withdrawalReason as string | null;
        }
        const lockOp = data.lockVersion as { increment?: number } | undefined;
        if (lockOp?.increment) row.lockVersion += lockOp.increment;
        row.updatedAt = new Date();
        return { count: 1 };
      },
    },
    noticeRecipient: {
      deleteMany: async ({ where }: { where: { noticeId: string } }) => {
        for (let i = noticeRecipients.length - 1; i >= 0; i -= 1) {
          if (noticeRecipients[i]?.noticeId === where.noticeId) {
            noticeRecipients.splice(i, 1);
          }
        }
      },
      createMany: async ({
        data,
      }: {
        data: {
          noticeId: string;
          residentId: string;
          userId?: string | null;
          residentName?: string | null;
          roomCode?: string | null;
          floor?: number | null;
        }[];
      }) => {
        for (const item of data) {
          noticeRecipients.push({ id: nextUuid(), ...item });
        }
      },
    },
    noticeAttachment: {
      deleteMany: async ({ where }: { where: { noticeId: string } }) => {
        for (let i = noticeAttachments.length - 1; i >= 0; i -= 1) {
          if (noticeAttachments[i]?.noticeId === where.noticeId) {
            noticeAttachments.splice(i, 1);
          }
        }
      },
      createMany: async ({
        data,
      }: {
        data: {
          noticeId: string;
          evidenceCode: string;
          fileName: string;
          dataUrl: string | null;
          byteSize: number | null;
        }[];
      }) => {
        const now = new Date();
        for (const item of data) {
          noticeAttachments.push({ id: nextUuid(), createdAt: now, ...item });
        }
      },
    },
    noticeRead: {
      findUnique: async ({
        where,
      }: {
        where: { noticeId_userId: { noticeId: string; userId: string } };
      }) =>
        noticeReads.find(
          (r) =>
            r.noticeId === where.noticeId_userId.noticeId &&
            r.userId === where.noticeId_userId.userId,
        ) ?? null,
      create: async ({
        data,
      }: {
        data: { noticeId: string; userId: string; readAt?: Date; readRevision?: number };
      }) => {
        const row = {
          id: nextUuid(),
          noticeId: data.noticeId,
          userId: data.userId,
          readAt: data.readAt ?? new Date(),
          readRevision: data.readRevision ?? 1,
        };
        noticeReads.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { readAt?: Date; readRevision?: number };
      }) => {
        const row = noticeReads.find((r) => r.id === where.id)!;
        if (data.readAt !== undefined) row.readAt = data.readAt;
        if (data.readRevision !== undefined) row.readRevision = data.readRevision;
        return row;
      },
    },
    outboxJob: {
      create: async ({
        data,
      }: {
        data: { tenantId: string; jobType: string; idempotencyKey: string };
      }) => {
        const job = { id: nextUuid(), ...data };
        outboxJobs.push(job);
        return job;
      },
      findMany: async () => [],
    },
    auditEvent: {
      create: async ({ data }: { data: { action: string; targetId: string } }) => {
        auditLogs.push({ action: data.action, targetId: data.targetId });
      },
    },
  };

  const resolveRoleActor = (req: express.Request) => {
    const role = String(req.get('X-Test-Role') || 'landlord');
    const userId =
      req.get('X-Test-User-Id') ||
      (role === 'resident'
        ? USER_RES_1
        : role === 'manager'
          ? 'usr-manager'
          : 'usr-admin');
    const displayName =
      role === 'resident'
        ? 'Nguyễn Minh Anh'
        : role === 'manager'
          ? 'Quản lý Vận hành'
          : 'Chủ nhà Admin';
    return {
      user: { id: userId, displayName } as never,
      member: { id: 'mem-1', role, status: 'active', tenantId: TENANT_ID } as never,
      tenantId: TENANT_ID,
      role,
    };
  };

  const portal: PortalContextHelpers = {
    db: dbMock as never,
    actor: async () => ({ session: {} as never, user: {} as never }),
    context: async (req, permission = 'organization.read') => {
      const ctx = resolveRoleActor(req);
      if (!permissions(ctx.role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return ctx;
    },
    mutate: async (req, permission, fn) => {
      const ctx = await portal.context(req, permission);
      return fn(dbMock as never, ctx);
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createCommunicationsRouter(portal));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    if (err instanceof ZodError) {
      res.status(422).json({ detail: err.issues[0]?.message ?? 'Dữ liệu không hợp lệ.' });
      return;
    }
    res.status(500).json({ detail: err instanceof Error ? err.message : 'Internal error' });
  };
  app.use(errorHandler);

  return { app, dbMock, residents, notices, outboxJobs, auditLogs };
}

describe('communications.routes (FR.06.1.1 + FR.06.2.1)', () => {
  it('supports draft -> edit -> publish -> revise -> withdraw lifecycle and blocks editing withdrawn or deleting published', async () => {
    const { app, outboxJobs, auditLogs } = createCommunicationsTestHarness();

    // 1. Manager creates a draft notice with attachment
    const createRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'manager')
      .send({
        title: 'Lịch bảo trì nước tầng 1',
        body: 'Ngắt nước từ 08:00 đến 10:00 ngày mai để kiểm tra van tổng.',
        importance: 'emergency',
        targetScope: 'selected_residents',
        residentIds: [RES_1_ID],
        attachments: [
          {
            fileId: '77777777-7777-4777-8777-777777777721',
            evidenceCode: 'TB-202611-01',
            fileName: 'thong-bao-bao-tri.pdf',
          },
        ],
        publishImmediately: false,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('draft');
    expect(createRes.body.data.publishedAt).toBeNull();
    expect(createRes.body.data.revisions).toHaveLength(0);
    expect(createRes.body.data.attachments).toHaveLength(1);
    expect(outboxJobs).toHaveLength(0);

    const noticeId = createRes.body.data.id as string;

    // 2. Edit draft without bumping version
    const editDraftRes = await request(app)
      .patch(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'manager')
      .send({ title: 'Lịch bảo trì nước tầng 1 (cập nhật nháp)' });

    expect(editDraftRes.status).toBe(200);
    expect(editDraftRes.body.data.revision).toBe(1);
    expect(editDraftRes.body.data.revisions).toHaveLength(0);

    // 3. Publish draft
    const publishRes = await request(app)
      .post(`/api/v1/me/notices/${noticeId}/publish`)
      .set('X-Test-Role', 'manager')
      .send({});

    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.status).toBe('published');
    expect(publishRes.body.data.publishedAt).not.toBeNull();
    expect(publishRes.body.data.revisions).toHaveLength(1);
    expect(publishRes.body.data.revisions[0].version).toBe(1);
    expect(outboxJobs).toHaveLength(1);

    // 4. Attempting to delete published notice fails with 409
    const deletePubRes = await request(app)
      .delete(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord');
    expect(deletePubRes.status).toBe(409);

    // 5. Revise published notice -> v2 + revision history + outbox job
    const reviseRes = await request(app)
      .patch(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord')
      .send({
        body: 'Cập nhật lại khung giờ ngắt nước: 09:00 đến 11:00 ngày mai.',
        changeNote: 'Điều chỉnh giờ bảo trì trễ 1 tiếng.',
      });

    expect(reviseRes.status).toBe(200);
    expect(reviseRes.body.data.revision).toBe(2);
    expect(reviseRes.body.data.revisions).toHaveLength(2);
    expect(reviseRes.body.data.revisions[0].version).toBe(2);
    expect(reviseRes.body.data.revisions[0].changeNote).toBe(
      'Điều chỉnh giờ bảo trì trễ 1 tiếng.',
    );
    expect(outboxJobs).toHaveLength(2);

    // 6. Withdraw without reason fails 422, with reason succeeds
    const badWithdraw = await request(app)
      .post(`/api/v1/me/notices/${noticeId}/withdraw`)
      .set('X-Test-Role', 'manager')
      .send({ reason: '' });
    expect(badWithdraw.status).toBe(422);

    const withdrawRes = await request(app)
      .post(`/api/v1/me/notices/${noticeId}/withdraw`)
      .set('X-Test-Role', 'manager')
      .send({ reason: 'Hoãn lịch bảo trì sang tuần sau.' });
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.data.status).toBe('withdrawn');
    expect(withdrawRes.body.data.withdrawalReason).toBe('Hoãn lịch bảo trì sang tuần sau.');

    // 7. Editing withdrawn notice fails with 409
    const editWithdrawn = await request(app)
      .patch(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord')
      .send({ title: 'Không thể sửa' });
    expect(editWithdrawn.status).toBe(409);

    expect(auditLogs.map((a) => a.action)).toEqual([
      'notices.draft_created',
      'notices.draft_updated',
      'notices.published',
      'notices.revised',
      'notices.withdrawn',
    ]);
  });

  it('allows deleting a clean draft and blocks resident from admin endpoints', async () => {
    const { app } = createCommunicationsTestHarness();

    const residentBlocked = await request(app)
      .get('/api/v1/me/notices')
      .set('X-Test-Role', 'resident');
    expect(residentBlocked.status).toBe(403);

    const draftRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'manager')
      .send({
        title: 'Bản nháp thử nghiệm',
        body: 'Nội dung bản nháp chưa phát hành.',
        publishImmediately: false,
      });
    expect(draftRes.status).toBe(201);

    const delRes = await request(app)
      .delete(`/api/v1/me/notices/${draftRes.body.data.id}`)
      .set('X-Test-Role', 'manager');
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });

  it('enforces FR.06.2.1 resident feed scoping, hides drafts/withdrawn, and tracks read receipts securely', async () => {
    const { app } = createCommunicationsTestHarness();

    // Draft notice (must not appear to resident)
    const draft = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Nháp nội bộ',
        body: 'Chưa phát hành cho cư dân.',
        publishImmediately: false,
      });

    // Published notice for RES_2 only (must not appear to RES_1)
    const res2Only = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Thông báo riêng phòng P201',
        body: 'Kỹ thuật sẽ kiểm tra điều hòa phòng P201 chiều nay.',
        targetScope: 'selected_residents',
        residentIds: [RES_2_ID],
        publishImmediately: true,
      });

    // Published notice for all residents
    const forAll = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Lịch thu gom rác mới',
        body: 'Thu gom rác sinh hoạt lúc 18:30 mỗi ngày.',
        importance: 'normal',
        targetScope: 'all_residents',
        publishImmediately: true,
      });

    // Resident 1 fetches feed -> only sees `forAll`
    const feedRes1 = await request(app)
      .get('/api/v1/me/resident/notices')
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);

    expect(feedRes1.status).toBe(200);
    expect(feedRes1.body.data).toHaveLength(1);
    expect(feedRes1.body.data[0].id).toBe(forAll.body.data.id);
    expect(feedRes1.body.unreadCount).toBe(1);

    // Resident 1 cannot read or view draft or RES_2-only notice
    const probeDraft = await request(app)
      .get(`/api/v1/me/resident/notices/${draft.body.data.id}`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(probeDraft.status).toBe(404);

    const probeOther = await request(app)
      .post(`/api/v1/me/resident/notices/${res2Only.body.data.id}/read`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(probeOther.status).toBe(404);

    // Resident 1 marks `forAll` as read
    const readRes = await request(app)
      .post(`/api/v1/me/resident/notices/${forAll.body.data.id}/read`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.readAt).toBeTruthy();

    // Admin sees 1/2 read on `forAll`
    const adminList = await request(app)
      .get('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord');
    expect(adminList.status).toBe(200);
    const adminForAll = adminList.body.data.find(
      (n: { id: string }) => n.id === forAll.body.data.id,
    );
    expect(adminForAll.readCount).toBe(1);
    expect(adminForAll.recipients).toHaveLength(2);
    expect(adminList.body.residentDirectory).toHaveLength(2);
  });

  it('hides future-scheduled notices from residents, keeps GET idempotent, and auto-withdraws via background worker (M10)', async () => {
    const { app, dbMock, notices, auditLogs } = createCommunicationsTestHarness();

    const futureStart = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

    // Reject expiresAt <= visibleFrom
    const badSchedule = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Lịch sai thứ tự',
        body: 'Ngày kết thúc trước ngày bắt đầu.',
        visibleFrom: futureEnd,
        expiresAt: futureStart,
        publishImmediately: true,
      });
    expect(badSchedule.status).toBe(422);

    // Create future-scheduled published notice
    const scheduled = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Thông báo hẹn lịch tương lai',
        body: 'Chỉ hiển thị với cư dân từ 2 ngày tới.',
        visibleFrom: futureStart,
        expiresAt: futureEnd,
        publishImmediately: true,
      });
    expect(scheduled.status).toBe(201);
    expect(scheduled.body.data.visibleFrom).toBe(futureStart);
    expect(scheduled.body.data.expiresAt).toBe(futureEnd);

    // Resident does NOT see future-scheduled notice yet
    const feedBefore = await request(app)
      .get('/api/v1/me/resident/notices')
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(feedBefore.status).toBe(200);
    expect(feedBefore.body.data).toHaveLength(0);

    // Simulate time passing past expiresAt -> GET shows effective 'withdrawn' without mutating DB or writing duplicate audit events
    const row = notices.find((n) => n.id === scheduled.body.data.id);
    if (row) {
      row.visibleFrom = new Date(Date.now() - 48 * 60 * 60 * 1000);
      row.expiresAt = new Date(Date.now() - 60 * 1000);
    }

    const adminAfter = await request(app)
      .get('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord');
    await request(app).get('/api/v1/me/notices').set('X-Test-Role', 'manager');
    expect(adminAfter.status).toBe(200);
    const expiredNotice = adminAfter.body.data.find(
      (n: { id: string }) => n.id === scheduled.body.data.id,
    );
    expect(expiredNotice.status).toBe('withdrawn');
    expect(expiredNotice.withdrawnByName).toBe('Hệ thống (tự động hết hạn)');
    expect(expiredNotice.withdrawalReason).toContain('Tự động thu hồi');
    expect(auditLogs.filter((a) => a.action === 'notices.auto_withdrawn')).toHaveLength(0);

    // Worker sweep transitions DB state atomically & writes notices.auto_withdrawn exactly once
    const firstSweep = await sweepExpiredPublishedNotices(dbMock as never, new Date(), TENANT_ID);
    const secondSweep = await sweepExpiredPublishedNotices(dbMock as never, new Date(), TENANT_ID);
    expect(firstSweep).toBe(1);
    expect(secondSweep).toBe(0);
    expect(auditLogs.filter((a) => a.action === 'notices.auto_withdrawn')).toHaveLength(1);
  });

  it('rejects malicious or external attachment dataUrl while accepting valid PDF/image base64 up to 5 MB (C9)', async () => {
    const { app } = createCommunicationsTestHarness();

    const xssRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Thông báo kiểm tra tệp',
        body: 'Nội dung kiểm tra bảo mật đính kèm.',
        targetScope: 'all_residents',
        attachments: [
          {
            evidenceCode: 'TB-XSS',
            fileName: 'payload.html',
            dataUrl: 'javascript:alert(1)',
          },
        ],
      });
    expect(xssRes.status).toBe(422);

    const externalTrackingRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'manager')
      .send({
        title: 'Thông báo tracking pixel',
        body: 'Nội dung kiểm tra URL ngoài.',
        targetScope: 'all_residents',
        attachments: [
          {
            evidenceCode: 'TB-EXT',
            fileName: 'pixel.png',
            dataUrl: 'https://attacker.example/pixel.png',
          },
        ],
      });
    expect(externalTrackingRes.status).toBe(422);

    const validPdfRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Nội quy PCCC 2026',
        body: 'Đính kèm văn bản PDF hướng dẫn an toàn phòng cháy chữa cháy.',
        targetScope: 'all_residents',
        attachments: [
          {
            fileId: '77777777-7777-4777-8777-777777777721',
            evidenceCode: 'TB-PDF-01',
            fileName: 'noi-quy-pccc.pdf',
          },
          {
            fileId: '77777777-7777-4777-8777-777777777722',
            evidenceCode: 'TB-IMG-02',
            fileName: 'so-do-thoat-hiem.png',
          },
        ],
      });
    expect(validPdfRes.status).toBe(201);
    expect(validPdfRes.body.data.attachments).toHaveLength(2);
    expect(validPdfRes.body.data.attachments[0].fileId).toBe(
      '77777777-7777-4777-8777-777777777721',
    );
    expect(validPdfRes.body.data.attachments[0].url).toMatch(/^https:\/\//);
  });

  it('enforces ETag/If-Match (M3), blocks moved-out residents, resets read status on new revision, and freezes recipient snapshot (M11)', async () => {
    const { app, residents } = createCommunicationsTestHarness();

    // Add a moved-out resident without an active room contract
    const USER_FORMER = '33333333-3333-4333-8333-333333333399';
    residents.push({
      id: '22222222-2222-4222-8222-222222222299',
      tenantId: TENANT_ID,
      userId: USER_FORMER,
      status: 'active',
      user: { displayName: 'Cư dân Đã Trả Phòng' },
      contracts: [],
    });

    // 1. Publish notice to all_residents -> snapshot captures only the 2 currently residing tenants
    const pubRes = await request(app)
      .post('/api/v1/me/notices')
      .set('X-Test-Role', 'landlord')
      .send({
        title: 'Bảo trì thang máy định kỳ',
        body: 'Thang máy tạm ngưng từ 09:00 đến 11:00 thứ Năm.',
        importance: 'normal',
        targetScope: 'all_residents',
        publishImmediately: true,
      });
    expect(pubRes.status).toBe(201);
    const noticeId = pubRes.body.data.id as string;
    const v1Etag = pubRes.headers.etag as string;
    expect(v1Etag).toMatch(/^W\/"ntc-/);
    expect(pubRes.body.data.recipients).toHaveLength(2);

    // 2. Former resident without room CANNOT see or mark read all_residents notice
    const formerFeed = await request(app)
      .get('/api/v1/me/resident/notices')
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_FORMER);
    expect(formerFeed.status).toBe(200);
    expect(formerFeed.body.data).toHaveLength(0);

    const formerRead = await request(app)
      .post(`/api/v1/me/resident/notices/${noticeId}/read`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_FORMER);
    expect(formerRead.status).toBe(404);

    // 3. Resident 1 reads v1 -> readCount = 1, unreadCount = 0
    const readV1 = await request(app)
      .post(`/api/v1/me/resident/notices/${noticeId}/read`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(readV1.status).toBe(200);
    expect(readV1.body.data.readRevision).toBe(1);

    // 4. Stale If-Match rejected with 412 (M3)
    const stalePatch = await request(app)
      .patch(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord')
      .set('If-Match', 'W/"ntc-stale"')
      .send({
        body: 'Đổi lịch sang 14:00 đến 16:00 thứ Năm.',
        changeNote: 'Đổi giờ bảo trì.',
      });
    expect(stalePatch.status).toBe(412);

    // 5. Revising notice to v2 with valid If-Match resets read status for v2 (M11)
    const reviseV2 = await request(app)
      .patch(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord')
      .set('If-Match', v1Etag)
      .send({
        body: 'Đổi lịch sang 14:00 đến 16:00 thứ Năm.',
        changeNote: 'Đổi giờ bảo trì.',
      });
    expect(reviseV2.status).toBe(200);
    expect(reviseV2.body.data.revision).toBe(2);
    expect(reviseV2.body.data.readCount).toBe(0);

    const res1FeedAfterV2 = await request(app)
      .get('/api/v1/me/resident/notices')
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(res1FeedAfterV2.body.unreadCount).toBe(1);
    expect(res1FeedAfterV2.body.data[0].readAt).toBeNull();

    // Resident 1 reads v2 -> readRevision advances to 2
    const readV2 = await request(app)
      .post(`/api/v1/me/resident/notices/${noticeId}/read`)
      .set('X-Test-Role', 'resident')
      .set('X-Test-User-Id', USER_RES_1);
    expect(readV2.status).toBe(200);
    expect(readV2.body.data.readRevision).toBe(2);

    // 6. Simulate Resident 2 moving out AND a brand-new Resident 3 moving in later -> historical snapshot stays at 2 recipients!
    residents[1]!.contracts = [];
    residents.push({
      id: '22222222-2222-4222-8222-222222222233',
      tenantId: TENANT_ID,
      userId: '33333333-3333-4333-8333-333333333333',
      status: 'active',
      user: { displayName: 'Lê Hoàng Nam' },
      contracts: [{ room: { code: 'P301', floor: 3 } }],
    });

    const adminDetail = await request(app)
      .get(`/api/v1/me/notices/${noticeId}`)
      .set('X-Test-Role', 'landlord');
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.data.recipients).toHaveLength(2);
    expect(adminDetail.body.data.readCount).toBe(1);
    expect(
      adminDetail.body.data.recipients.map((r: { roomCode: string }) => r.roomCode),
    ).toEqual(['P101', 'P201']);
  });
});

describe('resident chat unread count', () => {
  it('counts only incoming messages after the read timestamp and denies other rooms', async () => {
    const {app,dbMock}=createCommunicationsTestHarness();
    const roomId='chat-room-1';
    const messages=[{senderUserId:USER_RES_2,createdAt:new Date('2026-12-05T10:00:00Z')},{senderUserId:USER_RES_2,createdAt:new Date('2026-12-05T11:00:00Z')},{senderUserId:USER_RES_1,createdAt:new Date('2026-12-05T11:30:00Z')}];
    Object.assign(dbMock,{
      membership:{findFirst:async()=>({role:'resident'})},
      room:{findFirst:async({where}:{where:{id:string;tenantId:string}})=>where.id===roomId&&where.tenantId===TENANT_ID?{id:roomId,code:'P101',floor:1}:null},
      roomChatMessage:{count:async({where}:{where:{roomId:string;tenantId:string;senderUserId:{not:string};createdAt?:{gt:Date}}})=>{
        expect(where.roomId).toBe(roomId);expect(where.tenantId).toBe(TENANT_ID);expect(where.senderUserId.not).toBe(USER_RES_1);
        return messages.filter(m=>m.senderUserId!==where.senderUserId.not&&(!where.createdAt||m.createdAt>where.createdAt.gt)).length;
      }},
    });
    const url='/api/v1/mc/chat/rooms/'+roomId+'/unread';
    const all=await request(app).get(url).set('X-Test-Role','resident');
    expect(all.status).toBe(200);expect(all.body.unreadCount).toBe(2);
    const unread=await request(app).get(url).query({after:'2026-12-05T10:00:00Z'}).set('X-Test-Role','resident');
    expect(unread.body.unreadCount).toBe(1);
    const read=await request(app).get(url).query({after:'2026-12-05T11:30:00Z'}).set('X-Test-Role','resident');
    expect(read.body.unreadCount).toBe(0);
    const denied=await request(app).get('/api/v1/mc/chat/rooms/other-room/unread').set('X-Test-Role','resident');
    expect(denied.status).toBe(403);
  });
});
