import { Router, type Request, type Response } from 'express';
import type { FileObject } from '@prisma/client';
import { currentLease, fail, type PortalContextHelpers, type Tx } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { assertAvailableFile, signFileUrlMap } from '../files/index.js';
import {
  buildNoticeEtag,
  buildNoticeRecipientsReadList,
  buildSnapshottedRecipientsReadList,
  canDeleteDraftNotice,
  canEditNotice,
  canPublishNotice,
  canWithdrawNotice,
  isNoticeExpiredAt,
  isNoticeVisibleToResidentAt,
  matchesNoticeIfMatch,
  matchesNoticeTarget,
  resolveTargetedDirectoryResidents,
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
  reads: { select: { userId: true, readAt: true, readRevision: true } },
  recipients: {
    select: {
      residentId: true,
      userId: true,
      residentName: true,
      roomCode: true,
      floor: true,
    },
  },
  attachments: { orderBy: { createdAt: 'asc' as const }, include: { file: true } },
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
  lockVersion?: number;
  recipientSnapshotted?: boolean;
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
  reads: { userId: string; readAt: Date; readRevision?: number }[];
  recipients: {
    residentId: string;
    userId?: string | null;
    residentName?: string | null;
    roomCode?: string | null;
    floor?: number | null;
  }[];
  attachments: {
    id: string;
    evidenceCode: string;
    fileName: string;
    fileId: string | null;
    byteSize: number | null;
    file?: Pick<FileObject, 'id' | 'objectKey' | 'status' | 'mimeType' | 'mediaKind'> | null;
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
    .filter((r) => Boolean(r.contracts[0]?.room))
    .map((r) => {
      const room = r.contracts[0]!.room;
      return {
        id: r.id,
        userId: r.userId,
        fullName: r.user.displayName,
        roomCode: room.code,
        floor: room.floor,
        floorName: `Tầng ${room.floor}`,
      };
    })
    .sort((a, b) => a.roomCode.localeCompare(b.roomCode, 'vi'));
}

async function resolveNoticeAttachmentRows(
  tx: Tx,
  tenantId: string,
  attachments: readonly {
    fileId: string;
    evidenceCode?: string | undefined;
    fileName?: string | undefined;
    byteSize?: number | null | undefined;
  }[],
) {
  const rows: {
    fileId: string;
    evidenceCode: string;
    fileName: string;
    byteSize: number;
  }[] = [];
  for (let i = 0; i < attachments.length; i += 1) {
    const att = attachments[i]!;
    const file = await assertAvailableFile(tx, {
      fileId: att.fileId,
      tenantId,
      allowedPurposes: ['notice_attachment'],
    });
    rows.push({
      fileId: file.id,
      evidenceCode: att.evidenceCode?.trim() || `TB-${file.id.slice(0, 8).toUpperCase()}`,
      fileName: att.fileName?.trim() || file.fileName,
      byteSize: file.byteSize,
    });
  }
  return rows;
}

async function serializeAdminNotice(
  notice: NoticeRow,
  directory: readonly DirectoryResidentRecord[],
  now: Date = new Date(),
  preSignedUrls?: ReadonlyMap<string, string>,
) {
  const urlMap =
    preSignedUrls ?? (await signFileUrlMap(notice.attachments.map((a) => a.file)));
  const recipientResidentIds = notice.recipients.map((r) => r.residentId);
  const readsByUserId = new Map<string, string>(
    notice.reads
      .filter((r) => (r.readRevision ?? 1) >= notice.revision)
      .map((r) => [r.userId, r.readAt.toISOString()]),
  );
  const recipients = notice.recipientSnapshotted
    ? buildSnapshottedRecipientsReadList(notice.recipients, directory, readsByUserId)
    : buildNoticeRecipientsReadList(
        {
          targetScope: notice.targetScope,
          targetFilter: notice.targetFilter,
          recipientResidentIds,
        },
        directory,
        readsByUserId,
      );

  const expiredNow = isNoticeExpiredAt(
    { status: notice.status, expiresAt: notice.expiresAt },
    now,
  );
  const effectiveStatus = expiredNow ? 'withdrawn' : notice.status;
  const effectiveWithdrawnAt = expiredNow
    ? (notice.withdrawnAt ?? notice.expiresAt ?? now)
    : notice.withdrawnAt;
  const effectiveWithdrawnByName = expiredNow
    ? (notice.withdrawnByName ?? 'Hệ thống (tự động hết hạn)')
    : notice.withdrawnByName;
  const effectiveWithdrawalReason = expiredNow
    ? (notice.withdrawalReason ?? 'Tự động thu hồi khi đến thời điểm hết hạn.')
    : notice.withdrawalReason;

  return {
    id: notice.id,
    etag: buildNoticeEtag(notice.id, notice.lockVersion ?? 1),
    title: notice.title,
    body: notice.body,
    importance: notice.importance,
    targetScope: notice.targetScope,
    targetFilter: notice.targetFilter,
    status: effectiveStatus,
    revision: notice.revision,
    publishedByName: notice.publishedByName,
    createdAt: notice.createdAt.toISOString(),
    publishedAt: notice.publishedAt?.toISOString() ?? null,
    visibleFrom: notice.visibleFrom?.toISOString() ?? null,
    expiresAt: notice.expiresAt?.toISOString() ?? null,
    updatedAt: notice.updatedAt.toISOString(),
    withdrawnAt: effectiveWithdrawnAt?.toISOString() ?? null,
    withdrawnByName: effectiveWithdrawnByName ?? null,
    withdrawalReason: effectiveWithdrawalReason ?? null,
    recipientIds: recipientResidentIds,
    recipients,
    readCount: recipients.filter((r) => r.readAt !== null).length,
    attachments: notice.attachments.map((a) => ({
      id: a.id,
      fileId: a.fileId,
      evidenceCode: a.evidenceCode,
      fileName: a.fileName,
      url: a.fileId ? (urlMap.get(a.fileId) ?? null) : null,
      mimeType: a.file?.mimeType ?? null,
      mediaKind: a.file?.mediaKind ?? null,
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

export function createCommunicationsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Admin & Manager — list notices with summary & active resident directory (M10: GET is read-only)
  router.get('/me/notices', async (req, res) => {
    const ctx = await context(req, 'notices.read');
    const query = listNoticesQuerySchema.parse(req.query);
    const now = new Date();

    const [notices, directory] = await Promise.all([
      db.notice.findMany({
        where: {
          tenantId: ctx.tenantId,
          publishedByName: { not: 'Hệ thống HKDN' },
        },
        include: noticeInclude,
        orderBy: [{ updatedAt: 'desc' }],
      }),
      loadResidentDirectory(db, ctx.tenantId),
    ]);

    const urlMap = await signFileUrlMap(
      notices.flatMap((n) => n.attachments.map((a) => a.file)),
    );
    const allSerialized = await Promise.all(
      notices.map((n) => serializeAdminNotice(n, directory, now, urlMap)),
    );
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

  // Admin & Manager — notice detail (M10: GET is read-only; M3: emits ETag)
  router.get('/me/notices/:id', async (req, res) => {
    const ctx = await context(req, 'notices.read');
    const id = uuid.parse(req.params.id);
    const now = new Date();

    const [notice, directory] = await Promise.all([
      db.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: noticeInclude,
      }),
      loadResidentDirectory(db, ctx.tenantId),
    ]);
    if (!notice) return fail(404, 'Không tìm thấy thông báo.');

    const serialized = await serializeAdminNotice(notice, directory, now);
    res.setHeader('ETag', serialized.etag);
    res.json({ data: serialized });
  });

  // Admin & Manager — create notice (draft or publish immediately)
  router.post('/me/notices', async (req, res) => {
    const input = createNoticeSchema.parse(req.body);
    const uniqueResidentIds = Array.from(new Set(input.residentIds));

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      const directoryIds = new Set(directory.map((d) => d.id));

      if (input.targetScope === 'selected_residents') {
        const allValid = uniqueResidentIds.every((rid) => directoryIds.has(rid));
        if (!allValid) {
          return fail(
            422,
            'Danh sách cư dân nhận thông báo có mục không hợp lệ hoặc cư dân không còn hợp đồng lưu trú.',
          );
        }
      }

      const now = new Date();
      const visibleFrom = input.visibleFrom ? new Date(input.visibleFrom) : null;
      const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
      if (input.publishImmediately && expiresAt && expiresAt.getTime() <= now.getTime()) {
        return fail(422, 'Thời điểm hết hạn phải ở tương lai khi phát hành ngay.');
      }

      const status = input.publishImmediately ? 'published' : 'draft';
      const normalizedTargetFilter =
        input.targetScope === 'floor' || input.targetScope === 'rooms'
          ? (input.targetFilter ?? null)
          : null;

      const snapshottedTargets = input.publishImmediately
        ? resolveTargetedDirectoryResidents(
            {
              targetScope: input.targetScope,
              targetFilter: normalizedTargetFilter,
              recipientResidentIds: uniqueResidentIds,
            },
            directory,
          )
        : [];

      const recipientCreateRows = input.publishImmediately
        ? snapshottedTargets.map((r) => ({
            residentId: r.id,
            userId: r.userId,
            residentName: r.fullName,
            roomCode: r.roomCode,
            floor: r.floor,
          }))
        : input.targetScope === 'selected_residents'
          ? uniqueResidentIds.map((residentId) => ({ residentId }))
          : [];

      const verifiedAttachments =
        input.attachments.length > 0
          ? await resolveNoticeAttachmentRows(tx, ctx.tenantId, input.attachments)
          : [];

      const created = await tx.notice.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          body: input.body,
          importance: input.importance,
          targetScope: input.targetScope,
          targetFilter: normalizedTargetFilter,
          status,
          revision: 1,
          lockVersion: 1,
          recipientSnapshotted: Boolean(input.publishImmediately),
          publishedById: ctx.user.id,
          publishedByName: ctx.user.displayName,
          publishedAt: input.publishImmediately ? now : null,
          visibleFrom,
          expiresAt,
          ...(recipientCreateRows.length > 0
            ? {
                recipients: {
                  create: recipientCreateRows,
                },
              }
            : {}),
          ...(verifiedAttachments.length > 0
            ? {
                attachments: {
                  create: verifiedAttachments,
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

      return await serializeAdminNotice(created, directory, now);
    });

    res.setHeader('ETag', result.etag);
    res.status(201).json({ data: result });
  });

  // Admin & Manager — publish draft notice
  router.post('/me/notices/:id/publish', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const ifMatchHeader = req.get('If-Match');

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { recipients: { select: { residentId: true } } },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (
        !matchesNoticeIfMatch(
          buildNoticeEtag(existing.id, existing.lockVersion ?? 1),
          ifMatchHeader,
        )
      ) {
        return fail(
          412,
          'Thông báo đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi phát hành.',
        );
      }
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

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      const snapshottedTargets = resolveTargetedDirectoryResidents(
        {
          targetScope: existing.targetScope,
          targetFilter: existing.targetFilter,
          recipientResidentIds: existing.recipients.map((r) => r.residentId),
        },
        directory,
      );

      await tx.noticeRecipient.deleteMany({ where: { noticeId: id } });
      if (snapshottedTargets.length > 0) {
        await tx.noticeRecipient.createMany({
          data: snapshottedTargets.map((r) => ({
            noticeId: id,
            residentId: r.id,
            userId: r.userId,
            residentName: r.fullName,
            roomCode: r.roomCode,
            floor: r.floor,
          })),
        });
      }

      const updated = await tx.notice.update({
        where: { id },
        data: {
          status: 'published',
          recipientSnapshotted: true,
          lockVersion: { increment: 1 },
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

      return await serializeAdminNotice(updated, directory, now);
    });

    res.setHeader('ETag', result.etag);
    res.json({ data: result });
  });

  // Admin & Manager — update draft or revise published notice (with revision snapshot)
  router.patch('/me/notices/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = reviseNoticeSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match');

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { recipients: { select: { residentId: true } } },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (
        !matchesNoticeIfMatch(
          buildNoticeEtag(existing.id, existing.lockVersion ?? 1),
          ifMatchHeader,
        )
      ) {
        return fail(
          412,
          'Thông báo đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi lưu.',
        );
      }
      const now = new Date();
      if (
        !canEditNotice(existing.status) ||
        isNoticeExpiredAt({ status: existing.status, expiresAt: existing.expiresAt }, now)
      ) {
        return fail(409, 'Thông báo đã thu hồi hoặc hết hạn, không thể chỉnh sửa.');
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

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      const directoryIds = new Set(directory.map((d) => d.id));

      const uniqueResidentIds =
        input.residentIds !== undefined
          ? Array.from(new Set(input.residentIds))
          : existing.recipients.map((r) => r.residentId);

      if (nextTargetScope === 'selected_residents') {
        if (uniqueResidentIds.length === 0) {
          return fail(422, 'Vui lòng chọn ít nhất một cư dân nhận thông báo.');
        }
        if (input.residentIds !== undefined) {
          const allValid = uniqueResidentIds.every((rid) => directoryIds.has(rid));
          if (!allValid) {
            return fail(
              422,
              'Danh sách cư dân nhận thông báo có mục không hợp lệ hoặc cư dân không còn hợp đồng lưu trú.',
            );
          }
        }
      }

      const isPublished = existing.status === 'published';
      const nextRevision = isPublished ? existing.revision + 1 : existing.revision;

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

      if (isPublished) {
        const snapshottedTargets = resolveTargetedDirectoryResidents(
          {
            targetScope: nextTargetScope,
            targetFilter: nextTargetFilter,
            recipientResidentIds: uniqueResidentIds,
          },
          directory,
        );
        await tx.noticeRecipient.deleteMany({ where: { noticeId: id } });
        if (snapshottedTargets.length > 0) {
          await tx.noticeRecipient.createMany({
            data: snapshottedTargets.map((r) => ({
              noticeId: id,
              residentId: r.id,
              userId: r.userId,
              residentName: r.fullName,
              roomCode: r.roomCode,
              floor: r.floor,
            })),
          });
        }
      } else if (input.residentIds !== undefined || nextTargetScope !== 'selected_residents') {
        await tx.noticeRecipient.deleteMany({ where: { noticeId: id } });
        if (nextTargetScope === 'selected_residents' && uniqueResidentIds.length > 0) {
          await tx.noticeRecipient.createMany({
            data: uniqueResidentIds.map((residentId) => ({ noticeId: id, residentId })),
          });
        }
      }

      if (input.attachments !== undefined) {
        const verifiedAttachments =
          input.attachments.length > 0
            ? await resolveNoticeAttachmentRows(tx, ctx.tenantId, input.attachments)
            : [];
        await tx.noticeAttachment.deleteMany({ where: { noticeId: id } });
        if (verifiedAttachments.length > 0) {
          await tx.noticeAttachment.createMany({
            data: verifiedAttachments.map((att) => ({
              noticeId: id,
              ...att,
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
          lockVersion: { increment: 1 },
          ...(isPublished ? { recipientSnapshotted: true } : {}),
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

      return await serializeAdminNotice(updated, directory, now);
    });

    res.setHeader('ETag', result.etag);
    res.json({ data: result });
  });

  // Admin & Manager — withdraw published notice with mandatory reason
  router.post('/me/notices/:id/withdraw', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = withdrawNoticeSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match');

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({ where: { id, tenantId: ctx.tenantId } });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (
        !matchesNoticeIfMatch(
          buildNoticeEtag(existing.id, existing.lockVersion ?? 1),
          ifMatchHeader,
        )
      ) {
        return fail(
          412,
          'Thông báo đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi thu hồi.',
        );
      }
      const now = new Date();
      if (
        !canWithdrawNotice(existing.status) ||
        isNoticeExpiredAt({ status: existing.status, expiresAt: existing.expiresAt }, now)
      ) {
        return fail(409, 'Chỉ có thể thu hồi thông báo đang phát hành.');
      }

      const updated = await tx.notice.update({
        where: { id },
        data: {
          status: 'withdrawn',
          lockVersion: { increment: 1 },
          withdrawnAt: now,
          withdrawnById: ctx.user.id,
          withdrawnByName: ctx.user.displayName,
          withdrawalReason: input.reason,
        },
        include: noticeInclude,
      });
      await audit(tx, ctx, 'notices.withdrawn', id);

      const directory = await loadResidentDirectory(tx, ctx.tenantId);
      return await serializeAdminNotice(updated, directory, now);
    });

    res.setHeader('ETag', result.etag);
    res.json({ data: result });
  });

  // Admin & Manager — delete draft notice only (FR.06.1.1)
  router.delete('/me/notices/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const ifMatchHeader = req.get('If-Match');

    const result = await mutate(req, 'notices.manage', async (tx, ctx) => {
      const existing = await tx.notice.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: {
          _count: { select: { revisions: true, reads: true } },
        },
      });
      if (!existing) return fail(404, 'Không tìm thấy thông báo.');
      if (
        !matchesNoticeIfMatch(
          buildNoticeEtag(existing.id, existing.lockVersion ?? 1),
          ifMatchHeader,
        )
      ) {
        return fail(
          412,
          'Bản nháp đã được cập nhật bởi phiên làm việc khác (ETag không khớp). Vui lòng tải lại trước khi xóa.',
        );
      }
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

  // Resident — feed of published notices targeted to this resident (FR.06.2.1; M10: GET is read-only; M11: active residency + readRevision)
  router.get('/me/resident/notices', async (req, res) => {
    const ctx = await context(req, 'resident.notices.read');
    const now = new Date();

    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active' },
      include: {
        contracts: { where: currentLease(), include: { room: true }, take: 1 },
      },
    });
    const room = resident?.contracts[0]?.room ?? null;

    const notices = await db.notice.findMany({
      where: { tenantId: ctx.tenantId, status: 'published' },
      include: {
        recipients: { select: { residentId: true } },
        attachments: { orderBy: { createdAt: 'asc' }, include: { file: true } },
        reads: { where: { userId: ctx.user.id }, select: { readAt: true, readRevision: true } },
      },
      orderBy: [{ publishedAt: 'desc' }],
    });

    const visibleNotices = notices.filter(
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
    );
    const residentUrlMap = await signFileUrlMap(
      visibleNotices.flatMap((n) => n.attachments.map((a) => a.file)),
    );

    const visible = visibleNotices.map((n) => {
      const readRecord = n.reads[0];
      const effectiveReadAt =
        readRecord && (readRecord.readRevision ?? 1) >= n.revision
          ? readRecord.readAt.toISOString()
          : null;
      return {
        id: n.id,
        title: n.title,
        body: n.body,
        importance: n.importance,
        revision: n.revision,
        publishedByName: n.publishedByName,
        publishedAt: n.publishedAt?.toISOString() ?? n.createdAt.toISOString(),
        visibleFrom: n.visibleFrom?.toISOString() ?? null,
        expiresAt: n.expiresAt?.toISOString() ?? null,
        readAt: effectiveReadAt,
        attachments: n.attachments.map((a) => ({
          id: a.id,
          fileId: a.fileId,
          evidenceCode: a.evidenceCode,
          fileName: a.fileName,
          url: a.fileId ? (residentUrlMap.get(a.fileId) ?? null) : null,
          mimeType: a.file?.mimeType ?? null,
          mediaKind: a.file?.mediaKind ?? null,
          byteSize: a.byteSize,
        })),
      };
    });

    const sorted = sortResidentNoticesNewestFirst(visible);
    const unreadCount = sorted.filter((n) => n.readAt === null).length;

    res.json({ data: sorted, unreadCount });
  });

  // Resident — single notice detail (strictly enforces published + schedule window + active residency + target scope)
  router.get('/me/resident/notices/:id', async (req, res) => {
    const ctx = await context(req, 'resident.notices.read');
    const id = uuid.parse(req.params.id);
    const now = new Date();

    const [resident, notice] = await Promise.all([
      db.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active' },
        include: {
          contracts: { where: currentLease(), include: { room: true }, take: 1 },
        },
      }),
      db.notice.findFirst({
        where: { id, tenantId: ctx.tenantId, status: 'published' },
        include: {
          recipients: { select: { residentId: true } },
          attachments: { orderBy: { createdAt: 'asc' }, include: { file: true } },
          reads: { where: { userId: ctx.user.id }, select: { readAt: true, readRevision: true } },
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

    const readRecord = notice.reads[0];
    const effectiveReadAt =
      readRecord && (readRecord.readRevision ?? 1) >= notice.revision
        ? readRecord.readAt.toISOString()
        : null;

    const detailUrlMap = await signFileUrlMap(notice.attachments.map((a) => a.file));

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
        readAt: effectiveReadAt,
        attachments: notice.attachments.map((a) => ({
          id: a.id,
          fileId: a.fileId,
          evidenceCode: a.evidenceCode,
          fileName: a.fileName,
          url: a.fileId ? (detailUrlMap.get(a.fileId) ?? null) : null,
          mimeType: a.file?.mimeType ?? null,
          mediaKind: a.file?.mediaKind ?? null,
          byteSize: a.byteSize,
        })),
      },
    });
  });

  // Resident — mark notice as read (verifies active residency & tracks readRevision)
  router.post('/me/resident/notices/:id/read', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const data = await mutate(req, 'resident.notices.read', async (tx, ctx) => {
      const now = new Date();

      const [resident, notice] = await Promise.all([
        tx.resident.findFirst({
          where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active' },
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
        if ((existingRead.readRevision ?? 1) >= notice.revision) {
          return {
            noticeId: id,
            readAt: existingRead.readAt.toISOString(),
            readRevision: existingRead.readRevision ?? 1,
          };
        }
        const updatedRead = await tx.noticeRead.update({
          where: { id: existingRead.id },
          data: { readAt: now, readRevision: notice.revision },
        });
        return {
          noticeId: id,
          readAt: updatedRead.readAt.toISOString(),
          readRevision: updatedRead.readRevision,
        };
      }

      const createdRead = await tx.noticeRead.create({
        data: {
          noticeId: id,
          userId: ctx.user.id,
          readAt: now,
          readRevision: notice.revision,
        },
      });
      return {
        noticeId: id,
        readAt: createdRead.readAt.toISOString(),
        readRevision: createdRead.readRevision,
      };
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

    // Room chat: one private conversation per currently rented room.
  const roomChatStreams = new Map<string, Set<Response>>();
  const getChatAccess = async (req: Request, roomId?: string) => {
    if (!req.get('X-Tenant-Id') && typeof req.query?.tenantId === 'string') {
      req.headers['x-tenant-id'] = req.query.tenantId;
    }
    const ctx = await context(req);
    const member = await db.membership.findFirst({ where: { tenantId: ctx.tenantId, userId: ctx.user.id }, select: { role: true } });
    const isManager = ['manager', 'owner', 'admin', 'landlord'].includes(member?.role ?? '');
    if (roomId) {
      const room = await db.room.findFirst({ where: { id: roomId, tenantId: ctx.tenantId }, select: { id: true, code: true, floor: true } });
      if (!room) return { ctx, room: null, isManager, allowed: false, residentSince: null as Date | null };
      const resident = isManager ? null : await db.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active', contracts: { some: { ...currentLease(), roomId } } },
        select: {
          id: true,
          contracts: {
            where: { ...currentLease(), roomId },
            select: { startsOn: true },
            orderBy: { startsOn: 'asc' },
            take: 1,
          },
        },
      });
      const residentSince = resident?.contracts[0]?.startsOn ?? null;
      return { ctx, room, isManager, allowed: isManager || !!resident, residentSince };
    }
    return { ctx, room: null, isManager, allowed: true, residentSince: null as Date | null };
  };

  router.get('/mc/chat/rooms', async (req, res, next) => {
    try {
      const access = await getChatAccess(req);
      const resident = access.isManager ? null : await db.resident.findFirst({
        where: { tenantId: access.ctx.tenantId, userId: access.ctx.user.id, status: 'active', contracts: { some: currentLease() } },
        include: { contracts: { where: currentLease(), select: { roomId: true, startsOn: true } } },
      });
      const roomIds = resident?.contracts.map((contract) => contract.roomId) ?? [];
      const roomSinceMap = new Map<string, Date>();
      for (const contract of resident?.contracts ?? []) {
        const existing = roomSinceMap.get(contract.roomId);
        if (!existing || contract.startsOn < existing) roomSinceMap.set(contract.roomId, contract.startsOn);
      }
      const rooms = await db.room.findMany({
        where: { tenantId: access.ctx.tenantId, ...(access.isManager ? {} : { id: { in: roomIds } }) },
        select: { id: true, code: true, floor: true }, orderBy: [{ floor: 'asc' }, { code: 'asc' }],
      });
      const items = await Promise.all(rooms.map(async (room) => {
        const since = !access.isManager ? roomSinceMap.get(room.id) : undefined;
        return {
          ...room,
          lastMessage: await db.roomChatMessage.findFirst({
            where: { tenantId: access.ctx.tenantId, roomId: room.id, ...(since ? { createdAt: { gte: since } } : {}) },
            orderBy: { createdAt: 'desc' },
            select: { text: true, mediaKind: true, createdAt: true },
          }),
        };
      }));
            res.json({ rooms: items, tenantId: access.ctx.tenantId, userId: access.ctx.user.id });
    } catch (error) { next(error); }
  });

  // Count incoming messages from the stored read timestamp (browser/account/room scoped).
  router.get('/mc/chat/rooms/:roomId/unread', async (req,res,next)=>{
    try {
      const access=await getChatAccess(req,String(req.params.roomId));
      if(!access.allowed)return res.status(403).json({error:'Bạn không có quyền xem cuộc trò chuyện phòng này.'});
      const raw=typeof req.query.after==='string'?req.query.after:'';
      const after=raw?new Date(raw):null;
      if(after&&!Number.isFinite(after.getTime()))return res.status(400).json({error:'Mốc đọc không hợp lệ.'});
      const sinceFilter = !access.isManager && access.residentSince ? { createdAt: { gte: access.residentSince } } : {};
      const unreadCount=await db.roomChatMessage.count({where:{
        tenantId:access.ctx.tenantId,roomId:access.room!.id,senderUserId:{not:access.ctx.user.id},
        ...sinceFilter,
        ...(after?{createdAt:{gt:(!access.isManager && access.residentSince && access.residentSince > after) ? access.residentSince : after}}:{}),
      }});
      res.json({unreadCount});
    }catch(error){next(error);}
  });

  router.get('/mc/chat/rooms/:roomId/messages', async (req, res, next) => {
    try {
      const access = await getChatAccess(req, String(req.params.roomId));
      if (!access.allowed) return res.status(403).json({ error: 'Bạn không có quyền xem cuộc trò chuyện phòng này.' });
      const sinceFilter = !access.isManager && access.residentSince ? { createdAt: { gte: access.residentSince } } : {};
      const messages = await db.roomChatMessage.findMany({
        where: { tenantId: access.ctx.tenantId, roomId: access.room!.id, ...sinceFilter }, orderBy: { createdAt: 'desc' }, take: 60,
      });
      const senderIds = [...new Set(messages.map((message) => message.senderUserId))]; const senders = senderIds.length ? await db.user.findMany({ where: { id: { in: senderIds } }, select: { id: true, displayName: true } }) : []; const senderNames = new Map(senders.map((sender) => [sender.id, sender.displayName])); res.json({ messages: messages.reverse().map((message) => ({ ...message, senderName: senderNames.get(message.senderUserId) ?? 'Người dùng' })) });
    } catch (error) { next(error); }
  });

  router.post('/mc/chat/rooms/:roomId/messages', async (req, res, next) => {
    try {
      const access = await getChatAccess(req, String(req.params.roomId));
      if (!access.allowed) return res.status(403).json({ error: 'Bạn không có quyền gửi tin trong phòng này.' });
      const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 4000) : '';
      const fileId = typeof req.body?.fileId === 'string' ? req.body.fileId : null;
      const mediaKind = req.body?.mediaKind === 'image' || req.body?.mediaKind === 'video' ? req.body.mediaKind : null;
      if (!text && !fileId) return res.status(400).json({ error: 'Nhập tin nhắn hoặc chọn ảnh/video.' });
      let file: FileObject | null = null;
      if (fileId) {
        file = await db.fileObject.findFirst({ where: { id: fileId, tenantId: access.ctx.tenantId, uploadedById: access.ctx.user.id, status: 'available' } });
        if (!file || !mediaKind || !String(file.mimeType).startsWith(mediaKind === 'image' ? 'image/' : 'video/')) return res.status(400).json({ error: 'Tệp không hợp lệ hoặc không được hỗ trợ.' });
      }
      const message = await db.roomChatMessage.create({ data: {
        tenantId: access.ctx.tenantId, roomId: access.room!.id, senderUserId: access.ctx.user.id, text: text || null,
        mediaKind, fileId: file?.id ?? null, fileName: file?.fileName ?? null, mimeType: file?.mimeType ?? null,
      } });
      const sender = await db.user.findFirst({ where: { id: message.senderUserId }, select: { displayName: true } }); const messageWithSender = { ...message, senderName: sender?.displayName ?? 'Người dùng' }; const listeners = roomChatStreams.get(access.room!.id);
      if (listeners) for (const client of listeners) client.write(`data: ${JSON.stringify(messageWithSender)}\n\n`);
      res.status(201).json({ message: messageWithSender });
    } catch (error) { next(error); }
  });

  router.get('/mc/chat/rooms/:roomId/events', async (req, res, next) => {
    try {
      const access = await getChatAccess(req, String(req.params.roomId));
      if (!access.allowed) return res.status(403).end();
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      const roomId = access.room!.id;
      const listeners = roomChatStreams.get(roomId) ?? new Set<Response>();
      listeners.add(res); roomChatStreams.set(roomId, listeners);
      res.write('event: ready\ndata: {}\n\n');
      const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(heartbeat); listeners.delete(res); if (!listeners.size) roomChatStreams.delete(roomId); });
    } catch (error) { next(error); }
  });

return router;
}
