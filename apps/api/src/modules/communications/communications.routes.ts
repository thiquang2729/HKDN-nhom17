import { Router } from 'express';
import { currentLease, fail, type PortalContextHelpers, type Tx } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  buildNoticeRecipientsReadList,
  canDeleteDraftNotice,
  canEditNotice,
  canPublishNotice,
  canWithdrawNotice,
  isNoticeVisibleToResidentAt,
  matchesNoticeTarget,
  sortResidentNoticesNewestFirst,
  summarizeNotices,
  type DirectoryResidentRecord,
} from './communications.domain.js';
import {
  createNoticeSchema,
  listNoticesQuerySchema,
  reviseNoticeSchema,
  withdrawNoticeSchema,
} from './communications.schemas.js';

const noticeInclude = {
  reads: { select: { userId: true, readAt: true } },
  recipients: { select: { residentId: true } },
  attachments: { orderBy: { createdAt: 'asc' as const } },
  revisions: { orderBy: { version: 'desc' as const } },
} as const;

type NoticeRow = {
  id: string;
  title: string;
  body: string;
  importance: string;
  targetScope: string;
  targetFilter: string | null;
  status: string;
  revision: number;
  publishedById: string;
  publishedByName: string;
  createdAt: Date;
  publishedAt: Date | null;
  visibleFrom: Date | null;
  expiresAt: Date | null;
  updatedAt: Date;
  withdrawnAt: Date | null;
  withdrawnByName: string | null;
  withdrawalReason: string | null;
  reads: { userId: string; readAt: Date }[];
  recipients: { residentId: string }[];
  attachments: {
    id: string;
    evidenceCode: string;
    fileName: string;
    dataUrl: string | null;
    byteSize: number | null;
  }[];
  revisions: {
    version: number;
    title: string;
    body: string;
    importance: string;
    targetScope: string;
    changeNote: string;
    actorName: string;
    occurredAt: Date;
  }[];
};

async function loadResidentDirectory(
  client: Pick<Tx, 'resident'>,
  tenantId: string,
): Promise<DirectoryResidentRecord[]> {
  const residents = await client.resident.findMany({
    where: { tenantId, status: 'active' },
    include: {
      user: { select: { displayName: true } },
      contracts: {
        where: currentLease(),
        include: { room: { select: { code: true, floor: true } } },
        take: 1,
      },
    },
  });

  return residents
    .map((r) => {
      const room = r.contracts[0]?.room ?? null;
      return {
        id: r.id,
        userId: r.userId,
        fullName: r.user.displayName,
        roomCode: room?.code ?? 'Chưa gán phòng',
        floor: room?.floor ?? null,
        floorName: room ? `Tầng ${room.floor}` : 'Chưa gán phòng',
      };
    })
    .sort((a, b) => a.roomCode.localeCompare(b.roomCode, 'vi'));
}

function serializeAdminNotice(
  notice: NoticeRow,
  directory: readonly DirectoryResidentRecord[],
) {
  const recipientResidentIds = notice.recipients.map((r) => r.residentId);
  const readsByUserId = new Map<string, string>(
    notice.reads.map((r) => [r.userId, r.readAt.toISOString()]),
  );
  const recipients = buildNoticeRecipientsReadList(
    {
      targetScope: notice.targetScope,
      targetFilter: notice.targetFilter,
      recipientResidentIds,
    },
    directory,
    readsByUserId,
  );

  return {
    id: notice.id,
    title: notice.title,
    body: notice.body,
    importance: notice.importance,
    targetScope: notice.targetScope,
    targetFilter: notice.targetFilter,
    status: notice.status,
    revision: notice.revision,
    publishedByName: notice.publishedByName,
    createdAt: notice.createdAt.toISOString(),
    publishedAt: notice.publishedAt?.toISOString() ?? null,
    visibleFrom: notice.visibleFrom?.toISOString() ?? null,
    expiresAt: notice.expiresAt?.toISOString() ?? null,
    updatedAt: notice.updatedAt.toISOString(),
    withdrawnAt: notice.withdrawnAt?.toISOString() ?? null,
    withdrawnByName: notice.withdrawnByName ?? null,
    withdrawalReason: notice.withdrawalReason ?? null,
    recipientIds: recipientResidentIds,
    recipients,
    readCount: recipients.filter((r) => r.readAt !== null).length,
    attachments: notice.attachments.map((a) => ({
      id: a.id,
      evidenceCode: a.evidenceCode,
      fileName: a.fileName,
      dataUrl: a.dataUrl,
      byteSize: a.byteSize,
    })),
    revisions: notice.revisions.map((rev) => ({
      version: rev.version,
      title: rev.title,
      body: rev.body,
      importance: rev.importance,
      targetScope: rev.targetScope,
      changeNote: rev.changeNote,
      actorName: rev.actorName,
      occurredAt: rev.occurredAt.toISOString(),
    })),
  };
}

async function autoWithdrawExpiredNotices(
  client: Pick<Tx, 'notice'> & { auditEvent?: Pick<Tx['auditEvent'], 'create'> },
  tenantId: string,
  now: Date = new Date(),
): Promise<void> {
  const expired = await client.notice.findMany({
    where: {
      tenantId,
      status: 'published',
      expiresAt: { lte: now },
    },
    select: { id: true, expiresAt: true },
  });
  if (expired.length === 0) return;

  for (const item of expired) {
    let didTransition = true;
    if ('updateMany' in client.notice && typeof client.notice.updateMany === 'function') {
      const res = await client.notice.updateMany({
        where: { id: item.id, status: 'published' },
        data: {
          status: 'withdrawn',
          withdrawnAt: item.expiresAt ?? now,
          withdrawnById: null,
          withdrawnByName: 'Hệ thống (tự động)',
          withdrawalReason: 'Tự động thu hồi khi đến thời điểm hết hạn.',
        },
      });
      didTransition = res.count > 0;
    } else {
      await client.notice.update({
        where: { id: item.id },
        data: {
          status: 'withdrawn',
          withdrawnAt: item.expiresAt ?? now,
          withdrawnById: null,
          withdrawnByName: 'Hệ thống (tự động)',
          withdrawalReason: 'Tự động thu hồi khi đến thời điểm hết hạn.',
        },
      });
    }
    if (didTransition && client.auditEvent?.create) {
      await client.auditEvent.create({
        data: {
          tenantId,
          actorId: null,
          action: 'notices.auto_withdrawn',
          targetId: item.id,
        },
      });
    }
  }
}

export function createCommunicationsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Admin & Manager — list notices with summary & active resident directory
  router.get('/me/notices', async (req, res) => {
    const ctx = await context(req, 'notices.read');
    const query = listNoticesQuerySchema.parse(req.query);
    await autoWithdrawExpiredNotices(db, ctx.tenantId);

    const [notices, directory] = await Promise.all([
      db.notice.findMany({
        where: { tenantId: ctx.tenantId },
        include: noticeInclude,
        orderBy: [{ updatedAt: 'desc' }],
      }),
      loadResidentDirectory(db, ctx.tenantId),
    ]);

    const allSerialized = notices.map((n) => serializeAdminNotice(n, directory));
    const summary = summarizeNotices(allSerialized);

    const search = query.search?.toLowerCase() ?? '';
    const filtered = allSerialized.filter((item) => {
      if (query.status && query.status !== 'all' && item.status !== query.status) {
        return false;
      }
      if (
        query.importance &&
        query.importance !== 'all' &&
        item.importance !== query.importance
      ) {
        return false;
      }
      if (!search) return true;
      return (
        item.title.toLowerCase().includes(search) ||
        item.body.toLowerCase().includes(search) ||
        item.publishedByName.toLowerCase().includes(search) ||
        item.recipients.some(
          (r) =>
            r.roomCode.toLowerCase().includes(search) ||
            r.residentName.toLowerCase().includes(search),
        )
      );
    });

    res.json({
      data: filtered,
      summary,
      residentDirectory: directory.map((r) => ({
        id: r.id,
        roomCode: r.roomCode,
        fullName: r.fullName,
        floorName: r.floorName,
      })),
    });
  });

  // Admin & Manager — notice detail
  router.get('/me/notices/:id', async (req, res) => {
    const ctx = await context(req, 'notices.read');
    const id = uuid.parse(req.params.id);
    await autoWithdrawExpiredNotices(db, ctx.tenantId);

    const [notice, directory] = await Promise.all([
      db.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: noticeInclude,
      }),
      loadResidentDirectory(db, ctx.tenantId),
    ]);
    if (!notice) return fail(404, 'Không tìm thấy thông báo.');

    res.json({ data: serializeAdminNotice(notice, directory) });
  });

  // Admin & Manager — create notice (draft or publish immediately)
  router.post('/me/notices', async (req, res) => {
    const input = createNoticeSchema.parse(req.body);
    const uniqueResidentIds = Array.from(new Set(input.residentIds));

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      if (input.targetScope === 'selected_residents') {
        const matchedCount = await tx.resident.count({
          where: {
            tenantId: ctx.tenantId,
            status: 'active',
            id: { in: uniqueResidentIds },
          },
        });
        if (matchedCount !== uniqueResidentIds.length) {
          return fail(422, 'Danh sách cư dân nhận thông báo có mục không hợp lệ.');
        }
      }

      const now = new Date();
      const visibleFrom = input.visibleFrom ? new Date(input.visibleFrom) : null;
      const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
      if (input.publishImmediately && expiresAt && expiresAt.getTime() <= now.getTime()) {
        return fail(422, 'Thời điểm hết hạn phải ở tương lai khi phát hành ngay.');
      }

      const status = input.publishImmediately ? 'published' : 'draft';

      const created = await tx.notice.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          body: input.body,
          importance: input.importance,
          targetScope: input.targetScope,
          targetFilter:
            input.targetScope === 'floor' || input.targetScope === 'rooms'
              ? (input.targetFilter ?? null)
              : null,
          status,
          revision: 1,
          publishedById: ctx.user.id,
          publishedByName: ctx.user.displayName,
          publishedAt: input.publishImmediately ? now : null,
          visibleFrom,
          expiresAt,
          ...(input.targetScope === 'selected_residents' && uniqueResidentIds.length > 0
            ? {
                recipients: {
                  create: uniqueResidentIds.map((residentId) => ({ residentId })),
                },
              }
            : {}),
          ...(input.attachments.length > 0
            ? {
                attachments: {
                  create: input.attachments.map((att) => ({
                    evidenceCode: att.evidenceCode,
                    fileName: att.fileName,
                    dataUrl: att.dataUrl ?? null,
                    byteSize: att.byteSize ?? null,
                  })),
                },
              }
            : {}),
          ...(input.publishImmediately
            ? {
                revisions: {
                  create: {
                    version: 1,
                    title: input.title,
                    body: input.body,
                    importance: input.importance,
                    targetScope: input.targetScope,
                    changeNote: 'Phát hành lần đầu.',
                    actorId: ctx.user.id,
                    actorName: ctx.user.displayName,
                    occurredAt: now,
                  },
                },
              }
            : {}),
        },
        include: noticeInclude,
      });

      if (input.publishImmediately) {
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
      } else {
        await audit(tx, ctx, 'notices.draft_created', created.id);
      }

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      return serializeAdminNotice(created, directory);
    });

    res.status(201).json({ data: result });
  });

  // Admin & Manager — publish draft notice
  router.post('/me/notices/:id/publish', async (req, res) => {
    const id = uuid.parse(req.params.id);

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { recipients: { select: { residentId: true } } },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (!canPublishNotice(existing.status)) {
        return fail(409, 'Chỉ có thể phát hành thông báo đang ở trạng thái bản nháp.');
      }
      if (
        existing.targetScope === 'selected_residents' &&
        existing.recipients.length === 0
      ) {
        return fail(422, 'Bản nháp chưa có cư dân nhận thông báo.');
      }

      const now = new Date();
      if (existing.expiresAt && existing.expiresAt.getTime() <= now.getTime()) {
        return fail(422, 'Bản nháp có thời điểm hết hạn đã qua. Vui lòng cập nhật lịch trước khi phát hành.');
      }
      const updated = await tx.notice.update({
        where: { id },
        data: {
          status: 'published',
          publishedAt: now,
          publishedById: ctx.user.id,
          publishedByName: ctx.user.displayName,
          revisions: {
            create: {
              version: existing.revision,
              title: existing.title,
              body: existing.body,
              importance: existing.importance,
              targetScope: existing.targetScope,
              changeNote: 'Phát hành lần đầu.',
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              occurredAt: now,
            },
          },
        },
        include: noticeInclude,
      });

      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'notice_delivery',
          idempotencyKey: `notice_delivery:${id}:v${existing.revision}`,
          payloadJson: JSON.stringify({ noticeId: id, revision: existing.revision }),
          createdById: ctx.user.id,
        },
      });
      await audit(tx, ctx, 'notices.published', id);

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      return serializeAdminNotice(updated, directory);
    });

    res.json({ data: result });
  });

  // Admin & Manager — update draft or revise published notice (with revision snapshot)
  router.patch('/me/notices/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = reviseNoticeSchema.parse(req.body);

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { recipients: { select: { residentId: true } } },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (!canEditNotice(existing.status)) {
        return fail(409, 'Thông báo đã thu hồi, không thể chỉnh sửa.');
      }

      const nextTitle = input.title ?? existing.title;
      const nextBody = input.body ?? existing.body;
      const nextImportance = input.importance ?? existing.importance;
      const nextTargetScope = input.targetScope ?? existing.targetScope;
      const nextTargetFilter =
        nextTargetScope === 'floor' || nextTargetScope === 'rooms'
          ? (input.targetFilter !== undefined ? input.targetFilter : existing.targetFilter)
          : null;

      if (
        (nextTargetScope === 'floor' || nextTargetScope === 'rooms') &&
        (!nextTargetFilter || nextTargetFilter.trim().length === 0)
      ) {
        return fail(422, 'Vui lòng nhập phạm vi tầng hoặc phòng áp dụng.');
      }

      const uniqueResidentIds =
        input.residentIds !== undefined
          ? Array.from(new Set(input.residentIds))
          : existing.recipients.map((r) => r.residentId);

      if (nextTargetScope === 'selected_residents') {
        if (uniqueResidentIds.length === 0) {
          return fail(422, 'Vui lòng chọn ít nhất một cư dân nhận thông báo.');
        }
        if (input.residentIds !== undefined) {
          const matchedCount = await tx.resident.count({
            where: {
              tenantId: ctx.tenantId,
              status: 'active',
              id: { in: uniqueResidentIds },
            },
          });
          if (matchedCount !== uniqueResidentIds.length) {
            return fail(422, 'Danh sách cư dân nhận thông báo có mục không hợp lệ.');
          }
        }
      }

      const isPublished = existing.status === 'published';
      const nextRevision = isPublished ? existing.revision + 1 : existing.revision;
      const now = new Date();

      const nextVisibleFrom =
        input.visibleFrom !== undefined
          ? input.visibleFrom
            ? new Date(input.visibleFrom)
            : null
          : existing.visibleFrom;
      const nextExpiresAt =
        input.expiresAt !== undefined
          ? input.expiresAt
            ? new Date(input.expiresAt)
            : null
          : existing.expiresAt;

      if (
        nextVisibleFrom &&
        nextExpiresAt &&
        nextExpiresAt.getTime() <= nextVisibleFrom.getTime()
      ) {
        return fail(422, 'Thời điểm hết hạn phải sau thời điểm bắt đầu hiển thị.');
      }
      if (isPublished && nextExpiresAt && nextExpiresAt.getTime() <= now.getTime()) {
        return fail(422, 'Thời điểm hết hạn phải ở tương lai đối với thông báo đang phát hành.');
      }

      if (input.residentIds !== undefined || nextTargetScope !== 'selected_residents') {
        await tx.noticeRecipient.deleteMany({ where: { noticeId: id } });
        if (nextTargetScope === 'selected_residents' && uniqueResidentIds.length > 0) {
          await tx.noticeRecipient.createMany({
            data: uniqueResidentIds.map((residentId) => ({ noticeId: id, residentId })),
          });
        }
      }

      if (input.attachments !== undefined) {
        await tx.noticeAttachment.deleteMany({ where: { noticeId: id } });
        if (input.attachments.length > 0) {
          await tx.noticeAttachment.createMany({
            data: input.attachments.map((att) => ({
              noticeId: id,
              evidenceCode: att.evidenceCode,
              fileName: att.fileName,
              dataUrl: att.dataUrl ?? null,
              byteSize: att.byteSize ?? null,
            })),
          });
        }
      }

      const updated = await tx.notice.update({
        where: { id },
        data: {
          title: nextTitle,
          body: nextBody,
          importance: nextImportance,
          targetScope: nextTargetScope,
          targetFilter: nextTargetFilter,
          visibleFrom: nextVisibleFrom,
          expiresAt: nextExpiresAt,
          revision: nextRevision,
          ...(isPublished
            ? {
                revisions: {
                  create: {
                    version: nextRevision,
                    title: nextTitle,
                    body: nextBody,
                    importance: nextImportance,
                    targetScope: nextTargetScope,
                    changeNote:
                      input.changeNote && input.changeNote.trim().length > 0
                        ? input.changeNote.trim()
                        : 'Cập nhật nội dung thông báo.',
                    actorId: ctx.user.id,
                    actorName: ctx.user.displayName,
                    occurredAt: now,
                  },
                },
              }
            : {}),
        },
        include: noticeInclude,
      });

      if (isPublished) {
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
      } else {
        await audit(tx, ctx, 'notices.draft_updated', id);
      }

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      return serializeAdminNotice(updated, directory);
    });

    res.json({ data: result });
  });

  // Admin & Manager — withdraw published notice with mandatory reason
  router.post('/me/notices/:id/withdraw', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = withdrawNoticeSchema.parse(req.body);

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (!canWithdrawNotice(existing.status)) {
        return fail(409, 'Chỉ có thể thu hồi thông báo đang phát hành.');
      }

      const updated = await tx.notice.update({
        where: { id },
        data: {
          status: 'withdrawn',
          withdrawnAt: new Date(),
          withdrawnById: ctx.user.id,
          withdrawnByName: ctx.user.displayName,
          withdrawalReason: input.reason,
        },
        include: noticeInclude,
      });
      await audit(tx, ctx, 'notices.withdrawn', id);

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      return serializeAdminNotice(updated, directory);
    });

    res.json({ data: result });
  });

  // Admin & Manager — delete draft notice only (FR.06.1.1)
  router.delete('/me/notices/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: {
          _count: { select: { revisions: true, reads: true } },
        },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (
        !canDeleteDraftNotice(
          existing.status,
          existing._count.revisions,
          existing._count.reads,
        )
      ) {
        return fail(
          409,
          'Chỉ được xóa bản nháp chưa phát hành và chưa có lịch sử liên kết. Thông báo đã phát hành hãy dùng chức năng thu hồi.',
        );
      }

      await tx.notice.delete({ where: { id } });
      await audit(tx, ctx, 'notices.draft_deleted', id);
      return { id, deleted: true };
    });

    res.json({ data: result });
  });

  // Resident — feed of published notices targeted to this resident (FR.06.2.1)
  router.get('/me/resident/notices', async (req, res) => {
    const ctx = await context(req, 'resident.notices.read');
    const now = new Date();
    await autoWithdrawExpiredNotices(db, ctx.tenantId, now);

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
        recipients: { select: { residentId: true } },
        attachments: { orderBy: { createdAt: 'asc' } },
        reads: { where: { userId: ctx.user.id }, select: { readAt: true } },
      },
      orderBy: [{ publishedAt: 'desc' }],
    });

    const visible = notices
      .filter(
        (n) =>
          isNoticeVisibleToResidentAt(
            { status: n.status, visibleFrom: n.visibleFrom, expiresAt: n.expiresAt },
            now,
          ) &&
          matchesNoticeTarget(
            {
              targetScope: n.targetScope,
              targetFilter: n.targetFilter,
              recipientResidentIds: n.recipients.map((r) => r.residentId),
            },
            {
              residentId: resident?.id ?? null,
              roomCode: room?.code ?? null,
              floor: room?.floor ?? null,
            },
          ),
      )
      .map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        importance: n.importance,
        revision: n.revision,
        publishedByName: n.publishedByName,
        publishedAt: n.publishedAt?.toISOString() ?? n.createdAt.toISOString(),
        visibleFrom: n.visibleFrom?.toISOString() ?? null,
        expiresAt: n.expiresAt?.toISOString() ?? null,
        readAt: n.reads[0]?.readAt.toISOString() ?? null,
        attachments: n.attachments.map((a) => ({
          id: a.id,
          evidenceCode: a.evidenceCode,
          fileName: a.fileName,
          dataUrl: a.dataUrl,
          byteSize: a.byteSize,
        })),
      }));

    const sorted = sortResidentNoticesNewestFirst(visible);
    const unreadCount = sorted.filter((n) => n.readAt === null).length;

    res.json({ data: sorted, unreadCount });
  });

  // Resident — single notice detail (strictly enforces published + schedule window + target scope)
  router.get('/me/resident/notices/:id', async (req, res) => {
    const ctx = await context(req, 'resident.notices.read');
    const id = uuid.parse(req.params.id);
    const now = new Date();
    await autoWithdrawExpiredNotices(db, ctx.tenantId, now);

    const [resident, notice] = await Promise.all([
      db.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id },
        include: {
          contracts: { where: currentLease(), include: { room: true }, take: 1 },
        },
      }),
      db.notice.findFirst({
        where: { id, tenantId: ctx.tenantId, status: 'published' },
        include: {
          recipients: { select: { residentId: true } },
          attachments: { orderBy: { createdAt: 'asc' } },
          reads: { where: { userId: ctx.user.id }, select: { readAt: true } },
        },
      }),
    ]);

    if (
      !notice ||
      !isNoticeVisibleToResidentAt(
        { status: notice.status, visibleFrom: notice.visibleFrom, expiresAt: notice.expiresAt },
        now,
      )
    ) {
      return fail(404, 'Không tìm thấy thông báo.');
    }

    const room = resident?.contracts[0]?.room ?? null;
    const allowed = matchesNoticeTarget(
      {
        targetScope: notice.targetScope,
        targetFilter: notice.targetFilter,
        recipientResidentIds: notice.recipients.map((r) => r.residentId),
      },
      {
        residentId: resident?.id ?? null,
        roomCode: room?.code ?? null,
        floor: room?.floor ?? null,
      },
    );
    if (!allowed) return fail(404, 'Không tìm thấy thông báo.');

    res.json({
      data: {
        id: notice.id,
        title: notice.title,
        body: notice.body,
        importance: notice.importance,
        revision: notice.revision,
        publishedByName: notice.publishedByName,
        publishedAt: notice.publishedAt?.toISOString() ?? notice.createdAt.toISOString(),
        visibleFrom: notice.visibleFrom?.toISOString() ?? null,
        expiresAt: notice.expiresAt?.toISOString() ?? null,
        readAt: notice.reads[0]?.readAt.toISOString() ?? null,
        attachments: notice.attachments.map((a) => ({
          id: a.id,
          evidenceCode: a.evidenceCode,
          fileName: a.fileName,
          dataUrl: a.dataUrl,
          byteSize: a.byteSize,
        })),
      },
    });
  });

  // Resident — mark notice as read (verifies resident is an authorized recipient)
  router.post('/me/resident/notices/:id/read', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const data = await mutate(req, 'resident.notices.read', async (tx, ctx) => {
      const now = new Date();
      await autoWithdrawExpiredNotices(tx, ctx.tenantId, now);

      const [resident, notice] = await Promise.all([
        tx.resident.findFirst({
          where: { tenantId: ctx.tenantId, userId: ctx.user.id },
          include: {
            contracts: { where: currentLease(), include: { room: true }, take: 1 },
          },
        }),
        tx.notice.findFirst({
          where: { id, tenantId: ctx.tenantId, status: 'published' },
          include: { recipients: { select: { residentId: true } } },
        }),
      ]);

      if (
        !notice ||
        !isNoticeVisibleToResidentAt(
          { status: notice.status, visibleFrom: notice.visibleFrom, expiresAt: notice.expiresAt },
          now,
        )
      ) {
        return fail(404, 'Không tìm thấy thông báo.');
      }

      const room = resident?.contracts[0]?.room ?? null;
      const allowed = matchesNoticeTarget(
        {
          targetScope: notice.targetScope,
          targetFilter: notice.targetFilter,
          recipientResidentIds: notice.recipients.map((r) => r.residentId),
        },
        {
          residentId: resident?.id ?? null,
          roomCode: room?.code ?? null,
          floor: room?.floor ?? null,
        },
      );
      if (!allowed) return fail(404, 'Không tìm thấy thông báo.');

      const existingRead = await tx.noticeRead.findUnique({
        where: { noticeId_userId: { noticeId: id, userId: ctx.user.id } },
      });
      if (existingRead) {
        return { noticeId: id, readAt: existingRead.readAt.toISOString() };
      }

      const createdRead = await tx.noticeRead.create({
        data: { noticeId: id, userId: ctx.user.id },
      });
      return { noticeId: id, readAt: createdRead.readAt.toISOString() };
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
