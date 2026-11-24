import { Router } from 'express';
import { currentLease, fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { createNoticeSchema, reviseNoticeSchema } from './communications.schemas.js';

function matchesTarget(
  targetScope: string,
  targetFilter: string | null,
  roomCode: string | null,
  floor: number | null,
): boolean {
  if (targetScope === 'all_residents') return true;
  if (!targetFilter) return false;
  const tokens = targetFilter
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (targetScope === 'floor' && floor !== null) {
    return tokens.includes(String(floor));
  }
  if (targetScope === 'rooms' && roomCode) {
    return tokens.includes(roomCode.toLowerCase());
  }
  return false;
}

export function createCommunicationsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Admin / Manager notices management
  router.get('/me/notices', async (req, res) => {
    const ctx = await context(req, 'notices.read');
    const notices = await db.notice.findMany({
      where: { tenantId: ctx.tenantId },
      include: { _count: { select: { reads: true } } },
      orderBy: [{ publishedAt: 'desc' }],
    });
    res.json({
      data: notices.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        targetScope: n.targetScope,
        targetFilter: n.targetFilter,
        status: n.status,
        revision: n.revision,
        publishedByName: n.publishedByName,
        publishedAt: n.publishedAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
        withdrawnAt: n.withdrawnAt?.toISOString() ?? null,
        readCount: n._count.reads,
      })),
    });
  });

  router.post('/me/notices', async (req, res) => {
    const input = createNoticeSchema.parse(req.body);
    const data = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const created = await tx.notice.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          body: input.body,
          targetScope: input.targetScope,
          targetFilter: input.targetFilter ?? null,
          publishedById: ctx.user.id,
          publishedByName: ctx.user.displayName,
        },
      });
      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'notice_delivery',
          idempotencyKey: `notice_delivery:${created.id}:v1`,
          payloadJson: JSON.stringify({ noticeId: created.id, revision: 1 }),
          createdById: ctx.user.id,
        },
      });
      await audit(tx, ctx, 'notices.published', created.id);
      return created;
    });
    res.status(201).json({
      data: {
        id: data.id,
        title: data.title,
        body: data.body,
        targetScope: data.targetScope,
        targetFilter: data.targetFilter,
        status: data.status,
        revision: data.revision,
        publishedByName: data.publishedByName,
        publishedAt: data.publishedAt.toISOString(),
      },
    });
  });

  router.patch('/me/notices/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = reviseNoticeSchema.parse(req.body);
    const data = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (existing.status === 'withdrawn') {
        return fail(409, 'Thông báo đã thu hồi, không thể chỉnh sửa.');
      }
      const nextRevision = existing.revision + 1;
      const updated = await tx.notice.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.body !== undefined ? { body: input.body } : {}),
          ...(input.targetScope !== undefined ? { targetScope: input.targetScope } : {}),
          ...(input.targetFilter !== undefined ? { targetFilter: input.targetFilter } : {}),
          revision: nextRevision,
        },
      });
      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'notice_delivery',
          idempotencyKey: `notice_delivery:${id}:v${nextRevision}`,
          payloadJson: JSON.stringify({ noticeId: id, revision: nextRevision }),
          createdById: ctx.user.id,
        },
      });
      await audit(tx, ctx, 'notices.revised', id);
      return updated;
    });
    res.json({
      data: {
        id: data.id,
        title: data.title,
        body: data.body,
        status: data.status,
        revision: data.revision,
        updatedAt: data.updatedAt.toISOString(),
      },
    });
  });

  router.post('/me/notices/:id/withdraw', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const data = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      const updated = await tx.notice.update({
        where: { id },
        data: { status: 'withdrawn', withdrawnAt: new Date() },
      });
      await audit(tx, ctx, 'notices.withdrawn', id);
      return updated;
    });
    res.json({
      data: {
        id: data.id,
        status: data.status,
        withdrawnAt: data.withdrawnAt?.toISOString() ?? null,
      },
    });
  });

  // Resident feed & read state
  router.get('/me/resident/notices', async (req, res) => {
    const ctx = await context(req, 'resident.notices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
      include: {
        contracts: { where: currentLease(), include: { room: true }, take: 1 },
      },
    });
    const room = resident?.contracts[0]?.room ?? null;

    const notices = await db.notice.findMany({
      where: { tenantId: ctx.tenantId, status: 'published' },
      include: {
        reads: { where: { userId: ctx.user.id }, select: { readAt: true } },
      },
      orderBy: [{ publishedAt: 'desc' }],
    });

    const visible = notices.filter((n) =>
      matchesTarget(n.targetScope, n.targetFilter, room?.code ?? null, room?.floor ?? null),
    );

    res.json({
      data: visible.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        revision: n.revision,
        publishedByName: n.publishedByName,
        publishedAt: n.publishedAt.toISOString(),
        readAt: n.reads[0]?.readAt.toISOString() ?? null,
      })),
    });
  });

  router.post('/me/resident/notices/:id/read', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const data = await mutate(req, 'resident.notices.read', async (tx, ctx) => {
      const notice = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId, status: 'published' },
      });
      if (!notice) return fail(404, 'Không tìm thấy thông báo.');
      const read = await tx.noticeRead.upsert({
        where: { noticeId_userId: { noticeId: id, userId: ctx.user.id } },
        create: { noticeId: id, userId: ctx.user.id },
        update: { readAt: new Date() },
      });
      return { noticeId: id, readAt: read.readAt.toISOString() };
    });
    res.json({ data });
  });

  // B1: Outbox / Async job status visibility for Admin & Manager
  router.get('/me/jobs', async (req, res) => {
    const ctx = await context(req, 'jobs.read');
    const jobs = await db.outboxJob.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
    });
    res.json({
      data: jobs.map((j) => ({
        id: j.id,
        jobType: j.jobType,
        status: j.status,
        attempts: j.attempts,
        lastError: j.lastError,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      })),
    });
  });

  return router;
}
