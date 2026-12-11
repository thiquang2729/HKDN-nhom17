import { Router } from 'express';
import { Prisma, type FileObject } from '@prisma/client';
import {
  day,
  fail,
  permissions,
  type PortalContextHelpers,
  type Tx,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { assertAvailableFile, signFileUrlMap } from '../files/index.js';
import { publishAdminNotification } from '../notifications/index.js';
import {
  buildTicketEtag,
  buildTicketNumber,
  canOperatorTransition,
  canResidentAcceptOrReopen,
  checkTicketVersionMatch,
  formatTicketCostAllocationLabel,
  formatTicketStatusLabel,
  isTerminalTicketStatus,
  summarizeTickets,
  validateCostUpdate,
  validateTicketAttachments,
  type TicketCostAllocation,
  type TicketStatus,
} from './tickets.domain.js';
import {
  addWorkLogSchema,
  createAdminTicketSchema,
  createResidentTicketSchema,
  listTicketsQuerySchema,
  recordTicketCostSchema,
  residentTicketAcceptanceSchema,
  updateTicketSchema,
} from './tickets.schemas.js';

const ELIGIBLE_CONTRACT_STATUSES = ['active', 'expiring', 'expired', 'settling'];

const ticketInclude = {
  room: { select: { id: true, code: true, floor: true } },
  resident: { include: { user: { select: { displayName: true } } } },
  evidenceFile: true,
  workLogs: { orderBy: { createdAt: 'asc' as const } },
  attachments: { orderBy: { createdAt: 'asc' as const }, include: { file: true } },
} as const;

type TicketRow = {
  id: string;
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
  evidenceFileId: string | null;
  evidenceFile?: Pick<FileObject, 'id' | 'objectKey' | 'status'> | null;
  costVnd: Prisma.Decimal | number;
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
  room: { id: string; code: string; floor: number };
  resident: { user: { displayName: string } } | null;
  workLogs: {
    id: string;
    actorId: string;
    actorName: string;
    action: string;
    note: string;
    createdAt: Date;
  }[];
  attachments: {
    id: string;
    mediaKind: string;
    evidenceCode: string;
    fileName: string;
    mimeType: string;
    fileId: string | null;
    file?: Pick<FileObject, 'id' | 'objectKey' | 'status'> | null;
    byteSize: number | null;
    durationSeconds: number | null;
    createdAt: Date;
  }[];
};

async function collectTicketFileUrls(tickets: readonly TicketRow[]) {
  const files = tickets.flatMap((t) => [
    t.evidenceFile,
    ...t.attachments.map((a) => a.file),
  ]);
  return signFileUrlMap(files);
}

async function serializeTicket(t: TicketRow, preSignedUrls?: ReadonlyMap<string, string>) {
  const urlMap = preSignedUrls ?? (await collectTicketFileUrls([t]));
  const directEvidenceUrl = t.evidenceFileId ? (urlMap.get(t.evidenceFileId) ?? null) : null;
  const serializedAttachments = t.attachments.map((a) => ({
    id: a.id,
    fileId: a.fileId,
    mediaKind: a.mediaKind,
    evidenceCode: a.evidenceCode,
    fileName: a.fileName,
    mimeType: a.mimeType,
    previewUrl: a.fileId ? (urlMap.get(a.fileId) ?? null) : null,
    byteSize: a.byteSize,
    durationSeconds: a.durationSeconds,
    createdAt: a.createdAt.toISOString(),
  }));
  const firstImage = serializedAttachments.find(
    (a) => a.mediaKind === 'image' && a.previewUrl,
  )?.previewUrl;

  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    roomId: t.roomId,
    roomCode: t.room.code,
    roomFloor: t.room.floor,
    residentId: t.residentId,
    residentName: t.resident?.user.displayName ?? null,
    contractId: t.contractId,
    title: t.title,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    version: t.version,
    assigneeId: t.assigneeId,
    assigneeName: t.assigneeName,
    externalContractorNote: t.externalContractorNote,
    reportedById: t.reportedById,
    reportedByName: t.reportedByName,
    reportedByRole: t.reportedByRole,
    evidenceFileId: t.evidenceFileId,
    evidencePreviewUrl: directEvidenceUrl ?? firstImage ?? null,
    attachments: serializedAttachments,
    costVnd: Number(t.costVnd),
    costAllocation: t.costAllocation,
    surchargeStatus: t.surchargeStatus,
    surchargeInvoiceId: t.surchargeInvoiceId,
    rating: t.rating,
    acceptanceNote: t.acceptanceNote,
    cancelledReason: t.cancelledReason,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    workLogs: t.workLogs.map((w) => ({
      id: w.id,
      actorId: w.actorId,
      actorName: w.actorName,
      action: w.action,
      note: w.note,
      createdAt: w.createdAt.toISOString(),
    })),
  };
}

async function loadAssignableOperators(
  client: Pick<Tx, 'membership'>,
  tenantId: string,
) {
  const members = await client.membership.findMany({
    where: {
      tenantId,
      role: { in: ['admin', 'landlord', 'manager'] },
      status: 'active',
      user: { status: 'active' },
    },
    include: { user: { select: { id: true, displayName: true, status: true } } },
    orderBy: [{ role: 'asc' }],
  });

  return members
    .filter((m) => !m.user.status || m.user.status === 'active')
    .map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      role: m.role === 'landlord' ? 'admin' : m.role,
    }));
}

function pickCurrentStartedContract<
  T extends { id: string; status?: string; startsOn?: Date },
>(contracts: readonly T[], today: Date): T | null {
  const eligible = contracts
    .filter(
      (c) =>
        (!c.status || ELIGIBLE_CONTRACT_STATUSES.includes(c.status)) &&
        (!c.startsOn || c.startsOn.getTime() <= today.getTime()),
    )
    .sort((a, b) => (b.startsOn?.getTime() ?? 0) - (a.startsOn?.getTime() ?? 0));
  return eligible[0] ?? null;
}

async function loadRoomOptions(client: Pick<Tx, 'room'>, tenantId: string) {
  const today = day();
  const rooms = await client.room.findMany({
    where: { tenantId },
    include: {
      contracts: {
        where: {
          status: { in: ELIGIBLE_CONTRACT_STATUSES },
          startsOn: { lte: today },
        },
        include: { resident: { include: { user: { select: { displayName: true } } } } },
        orderBy: [{ startsOn: 'desc' }],
        take: 1,
      },
    },
    orderBy: [{ floor: 'asc' }, { code: 'asc' }],
  });

  return rooms.map((r) => {
    const activeContract = pickCurrentStartedContract(r.contracts, today);
    return {
      id: r.id,
      code: r.code,
      floor: r.floor,
      contractId: activeContract?.id ?? null,
      residentId: activeContract?.residentId ?? null,
      residentName: activeContract?.resident.user.displayName ?? null,
    };
  });
}

async function generateNextTicketNumber(tx: Pick<Tx, 'ticket'>, tenantId: string): Promise<string> {
  const now = new Date();
  const count = await tx.ticket.count({ where: { tenantId } });
  const base = buildTicketNumber(now, count + 1);
  const exists = await tx.ticket.findFirst({
    where: { tenantId, ticketNumber: base },
    select: { id: true },
  });
  if (!exists) return base;
  return `SC-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

async function resolveTicketAttachmentRows(
  tx: Tx,
  tenantId: string,
  attachments:
    | readonly {
        fileId: string;
        evidenceCode?: string | undefined;
        fileName?: string | undefined;
        durationSeconds?: number | null | undefined;
      }[]
    | undefined,
  fallbackEvidenceFileId: string | undefined,
) {
  const rawList =
    attachments && attachments.length > 0
      ? attachments
      : fallbackEvidenceFileId
        ? [{ fileId: fallbackEvidenceFileId }]
        : [];

  const rows: {
    fileId: string;
    mediaKind: 'image' | 'video';
    evidenceCode: string;
    fileName: string;
    mimeType: string;
    byteSize: number;
    durationSeconds: number | null;
  }[] = [];

  for (const item of rawList) {
    const file = await assertAvailableFile(tx, {
      fileId: item.fileId,
      tenantId,
      allowedPurposes: ['ticket_attachment', 'ticket_cost_evidence'],
    });
    const mediaKind: 'image' | 'video' = file.mediaKind === 'video' ? 'video' : 'image';
    rows.push({
      fileId: file.id,
      mediaKind,
      evidenceCode: item.evidenceCode?.trim() || `SC-${file.id.slice(0, 8).toUpperCase()}`,
      fileName: item.fileName?.trim() || file.fileName,
      mimeType: file.mimeType,
      byteSize: file.byteSize,
      durationSeconds: mediaKind === 'video' ? (item.durationSeconds ?? 1) : null,
    });
  }

  const mediaCheck = validateTicketAttachments(rows);
  if (!mediaCheck.ok) {
    return fail(422, mediaCheck.message);
  }

  const primaryEvidenceFileId =
    rows.find((a) => a.mediaKind === 'image')?.fileId ?? fallbackEvidenceFileId ?? null;

  return { rows, primaryEvidenceFileId };
}

export interface TicketSurchargeActor {
  role: string;
  status?: string;
}

export async function getContractUnbilledTicketSurcharges(
  db: Pick<Tx, 'ticket'>,
  actor: TicketSurchargeActor,
  tenantId: string,
  contractId: string,
) {
  if (
    (actor.status && actor.status !== 'active') ||
    !permissions(actor.role).includes('tickets.read')
  ) {
    return fail(403, 'Bạn không có quyền truy vấn phụ thu sửa chữa của hợp đồng.');
  }

  const tickets = await db.ticket.findMany({
    where: {
      tenantId,
      contractId,
      costAllocation: 'surcharge',
      surchargeStatus: 'unbilled',
      status: { not: 'cancelled' },
    },
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      costVnd: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: 'asc' }],
  });

  const items = tickets.map((t) => ({
    ticketId: t.id,
    ticketNumber: t.ticketNumber,
    title: t.title,
    amountVnd: Number(t.costVnd),
    createdAt: t.createdAt.toISOString(),
  }));

  return {
    items,
    totalUnbilledSurchargeVnd: items.reduce((sum, item) => sum + item.amountVnd, 0),
  };
}

interface TicketLedgerEntrySnap {
  id: string;
  direction: string;
  amountVnd: Prisma.Decimal | number;
  evidenceCode: string;
  adjustedFromId?: string | null;
  sourceTicketSeq?: number | null;
}

async function resolveActiveTicketExpenseLedger(
  tx: Pick<Tx, 'cashLedgerEntry'>,
  tenantId: string,
  ticketId: string,
): Promise<{ activeEntry: TicketLedgerEntrySnap | null; nextSeq: number }> {
  const ledgerClient = tx.cashLedgerEntry as unknown as {
    findMany?: (args: { where: { tenantId: string; sourceTicketId: string } }) => Promise<TicketLedgerEntrySnap[]>;
    findFirst: (args: { where: { tenantId: string; sourceTicketId: string } }) => Promise<TicketLedgerEntrySnap | null>;
  };

  if (typeof ledgerClient.findMany === 'function') {
    const entries = await ledgerClient.findMany({
      where: { tenantId, sourceTicketId: ticketId },
    });
    const offsetTargets = new Set(
      entries
        .map((e) => e.adjustedFromId)
        .filter((id): id is string => Boolean(id)),
    );
    const activeEntry =
      entries.find(
        (e) => e.direction === 'out' && !e.adjustedFromId && !offsetTargets.has(e.id),
      ) ?? null;
    const maxSeq = entries.reduce(
      (max, e) => Math.max(max, e.sourceTicketSeq ?? (e.direction === 'out' && !e.adjustedFromId ? 1 : 0)),
      0,
    );
    return { activeEntry, nextSeq: maxSeq + 1 };
  }

  const first = await ledgerClient.findFirst({
    where: { tenantId, sourceTicketId: ticketId },
  });
  return {
    activeEntry: first && first.direction !== 'in' ? first : null,
    nextSeq: first ? 2 : 1,
  };
}

export function createTicketsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Admin / Manager: list assignable operators (only id, displayName, role)
  router.get('/me/ticket-assignees', async (req, res) => {
    const ctx = await context(req, 'tickets.read');
    const assignees = await loadAssignableOperators(db, ctx.tenantId);
    res.json({ data: assignees });
  });

  // Admin / Manager: list tickets with operational summary + assignees + rooms
  router.get('/me/tickets', async (req, res) => {
    const ctx = await context(req, 'tickets.read');
    const query = listTicketsQuerySchema.parse(req.query);

    const [allTickets, assignees, rooms] = await Promise.all([
      db.ticket.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(query.status ? { status: query.status } : {}),
          ...(query.priority ? { priority: query.priority } : {}),
          ...(query.roomId ? { roomId: query.roomId } : {}),
          ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
        },
        include: ticketInclude,
        orderBy: [{ createdAt: 'desc' }],
      }),
      loadAssignableOperators(db, ctx.tenantId),
      loadRoomOptions(db, ctx.tenantId),
    ]);

    const search = query.search?.trim().toLowerCase() ?? '';
    const filtered = search
      ? allTickets.filter((t) => {
          const haystack = [
            t.ticketNumber,
            t.title,
            t.description,
            t.category,
            t.room.code,
            t.resident?.user.displayName ?? '',
            t.assigneeName ?? '',
            t.externalContractorNote ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(search);
        })
      : allTickets;

    const ticketUrlMap = await collectTicketFileUrls(filtered as unknown as TicketRow[]);
    const serialized = await Promise.all(
      filtered.map((t) => serializeTicket(t as unknown as TicketRow, ticketUrlMap)),
    );
    const summary = summarizeTickets(
      allTickets.map((t) => ({ status: t.status, priority: t.priority, rating: t.rating })),
    );

    res.json({
      data: serialized,
      summary,
      assignees,
      rooms,
    });
  });

  // Admin / Manager: ticket detail with ETag
  router.get('/me/tickets/:id', async (req, res) => {
    const ctx = await context(req, 'tickets.read');
    const id = uuid.parse(req.params.id);

    const ticket = await db.ticket.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: ticketInclude,
    });
    if (!ticket) return fail(404, 'Không tìm thấy yêu cầu sửa chữa.');

    res.setHeader('ETag', buildTicketEtag(ticket.id, ticket.version));
    res.json({ data: await serializeTicket(ticket as unknown as TicketRow) });
  });

  // Admin / Manager: create operational repair ticket
  router.post('/me/tickets', async (req, res) => {
    const input = createAdminTicketSchema.parse(req.body);

    const created = await mutate(req, 'tickets.manage', async (tx, ctx) => {
      const today = day();
      const room = await tx.room.findFirst({
        where: { id: input.roomId, tenantId: ctx.tenantId },
        include: {
          contracts: {
            where: {
              status: { in: ELIGIBLE_CONTRACT_STATUSES },
              startsOn: { lte: today },
            },
            orderBy: [{ startsOn: 'desc' }],
            take: 1,
          },
        },
      });
      if (!room) return fail(404, 'Không tìm thấy phòng trong cơ sở.');

      let assigneeId: string | null = null;
      let assigneeName: string | null = null;
      if (input.assigneeId) {
        const staff = await tx.membership.findFirst({
          where: {
            tenantId: ctx.tenantId,
            userId: input.assigneeId,
            role: { in: ['admin', 'landlord', 'manager'] },
            status: 'active',
            user: { status: 'active' },
          },
          include: { user: { select: { displayName: true, status: true } } },
        });
        if (!staff || (staff.user.status && staff.user.status !== 'active')) {
          return fail(404, 'Không tìm thấy nhân sự xử lý đang hoạt động hợp lệ.');
        }
        assigneeId = input.assigneeId;
        assigneeName = staff.user.displayName;
      }

      const activeContract = pickCurrentStartedContract(room.contracts, today);
      const ticketNumber = await generateNextTicketNumber(tx, ctx.tenantId);
      const trimmedContractor = input.externalContractorNote?.trim() || null;
      const initialStatus = assigneeId || trimmedContractor ? 'assigned' : 'new';
      const { rows: attachmentRows, primaryEvidenceFileId } = await resolveTicketAttachmentRows(
        tx,
        ctx.tenantId,
        input.attachments,
        input.evidenceFileId,
      );

      const ticket = await tx.ticket.create({
        data: {
          tenantId: ctx.tenantId,
          ticketNumber,
          roomId: room.id,
          residentId: activeContract?.residentId ?? null,
          contractId: activeContract?.id ?? null,
          title: input.title,
          description: input.description,
          category: input.category,
          priority: input.priority,
          status: initialStatus,
          assigneeId,
          assigneeName,
          externalContractorNote: trimmedContractor,
          evidenceFileId: primaryEvidenceFileId,
          reportedById: ctx.user.id,
          reportedByName: ctx.user.displayName,
          reportedByRole: ctx.member.role,
          ...(attachmentRows.length > 0
            ? {
                attachments: {
                  create: attachmentRows,
                },
              }
            : {}),
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: initialStatus === 'assigned' ? 'assigned' : 'created',
              note: assigneeId
                ? `Tạo yêu cầu vận hành và phân công cho ${assigneeName}.`
                : trimmedContractor
                  ? `Tạo yêu cầu vận hành và giao thợ ngoài (${trimmedContractor}).`
                  : 'Tạo yêu cầu sửa chữa vận hành.',
            },
          },
        },
        include: ticketInclude,
      });

      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'ticket_notification',
          idempotencyKey: `ticket-created-${ticket.id}`,
          payloadJson: JSON.stringify({
            ticketId: ticket.id,
            ticketNumber: ticket.ticketNumber,
            roomCode: room.code,
            priority: ticket.priority,
            event: 'created',
          }),
          createdById: ctx.user.id,
        },
      });

      await audit(tx, ctx, 'tickets.created', ticket.id);
      return ticket;
    });

    res.setHeader('ETag', buildTicketEtag(created.id, created.version));
    res.status(201).json({ data: await serializeTicket(created as unknown as TicketRow) });
  });

  // Admin / Manager: dispatch, Kanban transition, contractor note, cost allocation, work log
  router.patch('/me/tickets/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateTicketSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match') ?? undefined;

    const updated = await mutate(req, 'tickets.manage', async (tx, ctx) => {
      const today = day();
      const existing = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: {
          room: {
            include: {
              contracts: {
                where: {
                  status: { in: ELIGIBLE_CONTRACT_STATUSES },
                  startsOn: { lte: today },
                },
                orderBy: [{ startsOn: 'desc' }],
                take: 1,
              },
            },
          },
        },
      });
      if (!existing) return fail(404, 'Không tìm thấy yêu cầu sửa chữa.');

      const versionCheck = checkTicketVersionMatch({
        currentVersion: existing.version,
        expectedVersion: input.expectedVersion,
        ifMatchHeader,
        ticketId: existing.id,
      });
      if (!versionCheck.ok) return fail(versionCheck.status, versionCheck.message);

      if (isTerminalTicketStatus(existing.status)) {
        return fail(
          409,
          existing.status === 'completed'
            ? 'Yêu cầu đã được cư dân nghiệm thu hoàn tất.'
            : 'Yêu cầu đã bị hủy, không thể cập nhật thêm.',
        );
      }

      let assigneeName = existing.assigneeName;
      if (input.assigneeId !== undefined) {
        if (input.assigneeId === null) {
          assigneeName = null;
        } else {
          const staff = await tx.membership.findFirst({
            where: {
              tenantId: ctx.tenantId,
              userId: input.assigneeId,
              role: { in: ['admin', 'landlord', 'manager'] },
              status: 'active',
              user: { status: 'active' },
            },
            include: { user: { select: { displayName: true, status: true } } },
          });
          if (!staff || (staff.user.status && staff.user.status !== 'active')) {
            return fail(404, 'Không tìm thấy nhân sự xử lý đang hoạt động hợp lệ.');
          }
          assigneeName = staff.user.displayName;
        }
      }

      const nextAssigneeId =
        input.assigneeId !== undefined ? input.assigneeId : existing.assigneeId;
      const nextExternalContractorNote =
        input.externalContractorNote !== undefined
          ? input.externalContractorNote?.trim() || null
          : existing.externalContractorNote;
      const hasHandler = Boolean(nextAssigneeId || nextExternalContractorNote);

      // M9: Tự chuyển new -> assigned khi gán người xử lý/thợ ngoài; không để ticket đã gán nằm ở cột Mới
      let effectiveStatus = input.status;
      if (
        existing.status === 'new' &&
        hasHandler &&
        (effectiveStatus === undefined || effectiveStatus === 'new')
      ) {
        effectiveStatus = 'assigned';
      }

      if (effectiveStatus) {
        const transitionCheck = canOperatorTransition(
          existing.status as TicketStatus,
          effectiveStatus,
        );
        if (!transitionCheck.ok) return fail(409, transitionCheck.message);
      }

      const targetStatus = (effectiveStatus ?? existing.status) as TicketStatus;
      if (
        (targetStatus === 'assigned' ||
          targetStatus === 'in_progress' ||
          targetStatus === 'awaiting_acceptance') &&
        !hasHandler
      ) {
        return fail(
          422,
          'Bắt buộc phải có nhân sự đang hoạt động phụ trách hoặc thông tin thợ ngoài khi ở trạng thái xử lý (không được để trống người phụ trách).',
        );
      }

      const isCancelling = targetStatus === 'cancelled';
      if (isCancelling && existing.surchargeStatus === 'billed') {
        return fail(
          409,
          'Không thể hủy yêu cầu sửa chữa khi khoản phụ thu đã được lập vào hóa đơn.',
        );
      }

      const currentStartedContract = pickCurrentStartedContract(existing.room.contracts, today);
      const resolvedContractId = existing.contractId ?? currentStartedContract?.id ?? null;
      const { activeEntry: activeExpenseEntry, nextSeq: nextTicketLedgerSeq } =
        await resolveActiveTicketExpenseLedger(tx, ctx.tenantId, existing.id);

      let nextAllocation = (input.costAllocation ?? existing.costAllocation) as TicketCostAllocation;
      let nextCostVnd =
        input.costVnd !== undefined
          ? input.costVnd
          : input.costAllocation === 'none'
            ? 0
            : Number(existing.costVnd);

      let nextSurchargeStatus = existing.surchargeStatus;
      let shouldOffsetExistingLedger = false;
      let shouldPostLedgerExpense = false;

      if (isCancelling) {
        // H15: Khi hủy ticket, tự động bù trừ chi phí sửa chữa đã ghi sổ quỹ và xóa trạng thái phụ thu chờ lập HĐ
        nextAllocation = 'none';
        nextCostVnd = 0;
        nextSurchargeStatus = 'none';
        shouldOffsetExistingLedger = Boolean(activeExpenseEntry);
      } else if (input.costAllocation !== undefined || input.costVnd !== undefined) {
        const costCheck = validateCostUpdate({
          existingAllocation: existing.costAllocation,
          existingCostVnd: Number(existing.costVnd),
          existingSurchargeStatus: existing.surchargeStatus,
          alreadyPostedToLedger: Boolean(activeExpenseEntry),
          nextAllocation,
          nextCostVnd,
          hasContract: Boolean(resolvedContractId),
        });
        if (!costCheck.ok) return fail(costCheck.status, costCheck.message);

        nextSurchargeStatus = costCheck.nextSurchargeStatus;
        shouldOffsetExistingLedger = costCheck.shouldOffsetExistingLedger;
        const costChanged =
          nextAllocation !== existing.costAllocation || nextCostVnd !== Number(existing.costVnd);
        shouldPostLedgerExpense =
          nextAllocation === 'expense' &&
          nextCostVnd > 0 &&
          (!activeExpenseEntry || costChanged);
      }

      // Build work log entry automatically if no explicit note was supplied
      const autoLogParts: string[] = [];
      if (effectiveStatus && effectiveStatus !== existing.status) {
        autoLogParts.push(`Chuyển trạng thái sang ${formatTicketStatusLabel(effectiveStatus)}`);
      }
      if (input.assigneeId !== undefined && input.assigneeId !== existing.assigneeId) {
        autoLogParts.push(
          assigneeName ? `Phân công cho ${assigneeName}` : 'Gỡ người phụ trách',
        );
      }
      if (
        input.externalContractorNote !== undefined &&
        (input.externalContractorNote ?? null) !== existing.externalContractorNote
      ) {
        autoLogParts.push('Cập nhật thông tin thợ ngoài');
      }
      if (
        !isCancelling &&
        (input.costAllocation !== undefined || input.costVnd !== undefined) &&
        (nextAllocation !== existing.costAllocation || nextCostVnd !== Number(existing.costVnd))
      ) {
        autoLogParts.push(
          `Ghi nhận chi phí (${formatTicketCostAllocationLabel(nextAllocation)}: ${nextCostVnd.toLocaleString('vi-VN')} đ)`,
        );
      }

      const workLogNote =
        input.workLogNote ??
        (isCancelling && input.cancelledReason
          ? `Hủy yêu cầu: ${input.cancelledReason}`
          : autoLogParts.length > 0
            ? autoLogParts.join('; ') + '.'
            : null);

      const shouldPersistCostFields =
        isCancelling || input.costAllocation !== undefined || input.costVnd !== undefined;

      const saved = await tx.ticket.update({
        where: { id },
        data: {
          version: { increment: 1 },
          ...(effectiveStatus ? { status: effectiveStatus } : {}),
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId, assigneeName } : {}),
          ...(input.externalContractorNote !== undefined
            ? { externalContractorNote: nextExternalContractorNote }
            : {}),
          ...(shouldPersistCostFields
            ? {
                costVnd: new Prisma.Decimal(nextCostVnd),
                costAllocation: nextAllocation,
                surchargeStatus: nextSurchargeStatus,
                ...(nextAllocation === 'surcharge' && resolvedContractId && !existing.contractId
                  ? { contractId: resolvedContractId }
                  : {}),
              }
            : {}),
          ...(isCancelling ? { cancelledReason: input.cancelledReason ?? null } : {}),
          ...(workLogNote
            ? {
                workLogs: {
                  create: {
                    actorId: ctx.user.id,
                    actorName: ctx.user.displayName,
                    action: effectiveStatus ?? 'updated',
                    note: workLogNote,
                  },
                },
              }
            : {}),
        },
        include: ticketInclude,
      });

      if (shouldOffsetExistingLedger && activeExpenseEntry) {
        await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            direction: 'in',
            category: 'Điều chỉnh bù trừ',
            description:
              `Bù trừ chi sửa chữa ${existing.ticketNumber} — Phòng ${existing.room.code}`.slice(
                0,
                255,
              ),
            detail: isCancelling
              ? `Bù trừ tự động do hủy yêu cầu sửa chữa ${existing.ticketNumber}`
              : `Bù trừ tự động do điều chỉnh phân bổ chi phí yêu cầu ${existing.ticketNumber}`,
            amountVnd: new Prisma.Decimal(Number(activeExpenseEntry.amountVnd)),
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel: 'Điều chỉnh sổ quỹ',
            evidenceCode: `BT_${activeExpenseEntry.evidenceCode}`.slice(0, 64),
            sourceTicketId: existing.id,
            sourceTicketSeq: null,
            adjustedFromId: activeExpenseEntry.id,
          },
        });
      }

      if (shouldPostLedgerExpense) {
        await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            direction: 'out',
            category: 'Chi phí sửa chữa',
            description: `Chi sửa chữa ${existing.ticketNumber} — Phòng ${existing.room.code}`,
            detail: existing.title,
            amountVnd: new Prisma.Decimal(nextCostVnd),
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel: 'Chi vận hành',
            evidenceCode:
              nextTicketLedgerSeq > 1
                ? `${existing.ticketNumber}_L${nextTicketLedgerSeq}`.slice(0, 64)
                : existing.ticketNumber,
            evidenceFileId: existing.evidenceFileId ?? null,
            sourceTicketId: existing.id,
            sourceTicketSeq: nextTicketLedgerSeq,
          },
        });
      }

      await audit(
        tx,
        ctx,
        input.status === 'cancelled' ? 'tickets.cancelled' : 'tickets.updated',
        id,
      );
      return saved;
    });

    res.setHeader('ETag', buildTicketEtag(updated.id, updated.version));
    res.json({ data: await serializeTicket(updated as unknown as TicketRow) });
  });

  // Admin / Manager: append work log entry
  router.post('/me/tickets/:id/work-logs', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = addWorkLogSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match') ?? undefined;

    const updated = await mutate(req, 'tickets.manage', async (tx, ctx) => {
      const existing = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy yêu cầu sửa chữa.');

      const versionCheck = checkTicketVersionMatch({
        currentVersion: existing.version,
        expectedVersion: input.expectedVersion,
        ifMatchHeader,
        ticketId: existing.id,
      });
      if (!versionCheck.ok) return fail(versionCheck.status, versionCheck.message);

      if (isTerminalTicketStatus(existing.status)) {
        return fail(409, 'Không thể ghi thêm nhật ký cho yêu cầu đã hoàn tất hoặc đã hủy.');
      }

      const saved = await tx.ticket.update({
        where: { id },
        data: {
          version: { increment: 1 },
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: input.action,
              note: input.note,
            },
          },
        },
        include: ticketInclude,
      });

      await audit(tx, ctx, 'tickets.work_log.added', id);
      return saved;
    });

    res.setHeader('ETag', buildTicketEtag(updated.id, updated.version));
    res.status(201).json({ data: await serializeTicket(updated as unknown as TicketRow) });
  });

  // Admin / Manager: dedicated atomic cost recording endpoint (expense -> CashLedgerEntry, surcharge -> unbilled contract surcharge)
  router.post('/me/tickets/:id/costs', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = recordTicketCostSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match') ?? undefined;

    const updated = await mutate(req, 'tickets.manage', async (tx, ctx) => {
      const today = day();
      const existing = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: {
          room: {
            include: {
              contracts: {
                where: {
                  status: { in: ELIGIBLE_CONTRACT_STATUSES },
                  startsOn: { lte: today },
                },
                orderBy: [{ startsOn: 'desc' }],
                take: 1,
              },
            },
          },
        },
      });
      if (!existing) return fail(404, 'Không tìm thấy yêu cầu sửa chữa.');

      const versionCheck = checkTicketVersionMatch({
        currentVersion: existing.version,
        expectedVersion: input.expectedVersion,
        ifMatchHeader,
        ticketId: existing.id,
      });
      if (!versionCheck.ok) return fail(versionCheck.status, versionCheck.message);

      if (isTerminalTicketStatus(existing.status)) {
        return fail(409, 'Không thể ghi nhận chi phí cho yêu cầu đã hoàn tất hoặc đã hủy.');
      }

      const currentStartedContract = pickCurrentStartedContract(existing.room.contracts, today);
      const resolvedContractId = existing.contractId ?? currentStartedContract?.id ?? null;
      const { activeEntry: activeExpenseEntry, nextSeq: nextTicketLedgerSeq } =
        await resolveActiveTicketExpenseLedger(tx, ctx.tenantId, existing.id);

      const costCheck = validateCostUpdate({
        existingAllocation: existing.costAllocation,
        existingCostVnd: Number(existing.costVnd),
        existingSurchargeStatus: existing.surchargeStatus,
        alreadyPostedToLedger: Boolean(activeExpenseEntry),
        nextAllocation: input.costAllocation,
        nextCostVnd: input.costVnd,
        hasContract: Boolean(resolvedContractId),
      });
      if (!costCheck.ok) return fail(costCheck.status, costCheck.message);

      const costChanged =
        input.costAllocation !== existing.costAllocation ||
        input.costVnd !== Number(existing.costVnd);

      const verifiedCostEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['ticket_cost_evidence', 'ticket_attachment'],
          })
        : null;

      const saved = await tx.ticket.update({
        where: { id },
        data: {
          version: { increment: 1 },
          costVnd: new Prisma.Decimal(input.costVnd),
          costAllocation: input.costAllocation,
          surchargeStatus: costCheck.nextSurchargeStatus,
          ...(input.evidenceFileId !== undefined
            ? { evidenceFileId: verifiedCostEvidence?.id ?? null }
            : {}),
          ...(input.costAllocation === 'surcharge' && resolvedContractId && !existing.contractId
            ? { contractId: resolvedContractId }
            : {}),
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: 'cost_recorded',
              note:
                input.note ??
                `Ghi nhận chi phí (${formatTicketCostAllocationLabel(input.costAllocation)}: ${input.costVnd.toLocaleString('vi-VN')} đ).`,
            },
          },
        },
        include: ticketInclude,
      });

      if (costCheck.shouldOffsetExistingLedger && activeExpenseEntry) {
        await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            direction: 'in',
            category: 'Điều chỉnh bù trừ',
            description:
              `Bù trừ chi sửa chữa ${existing.ticketNumber} — Phòng ${existing.room.code}`.slice(
                0,
                255,
              ),
            detail: `Bù trừ tự động do điều chỉnh phân bổ chi phí yêu cầu ${existing.ticketNumber}`,
            amountVnd: new Prisma.Decimal(Number(activeExpenseEntry.amountVnd)),
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel: 'Điều chỉnh sổ quỹ',
            evidenceCode: `BT_${activeExpenseEntry.evidenceCode}`.slice(0, 64),
            sourceTicketId: existing.id,
            sourceTicketSeq: null,
            adjustedFromId: activeExpenseEntry.id,
          },
        });
      }

      if (
        input.costAllocation === 'expense' &&
        input.costVnd > 0 &&
        (!activeExpenseEntry || costChanged)
      ) {
        await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            direction: 'out',
            category: 'Chi phí sửa chữa',
            description: `Chi sửa chữa ${existing.ticketNumber} — Phòng ${existing.room.code}`,
            detail: existing.title,
            amountVnd: new Prisma.Decimal(input.costVnd),
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel: 'Chi vận hành',
            evidenceCode:
              nextTicketLedgerSeq > 1
                ? `${existing.ticketNumber}_L${nextTicketLedgerSeq}`.slice(0, 64)
                : existing.ticketNumber,
            evidenceFileId: verifiedCostEvidence?.id ?? existing.evidenceFileId ?? null,
            sourceTicketId: existing.id,
            sourceTicketSeq: nextTicketLedgerSeq,
          },
        });
      }

      await audit(tx, ctx, 'tickets.cost.recorded', id);
      return saved;
    });

    res.setHeader('ETag', buildTicketEtag(updated.id, updated.version));
    res.status(201).json({ data: await serializeTicket(updated as unknown as TicketRow) });
  });

  // Resident: view own tickets only
  router.get('/me/resident/tickets', async (req, res) => {
    const ctx = await context(req, 'resident.tickets.manage');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

    const tickets = await db.ticket.findMany({
      where: { tenantId: ctx.tenantId, residentId: resident.id },
      include: ticketInclude,
      orderBy: [{ createdAt: 'desc' }],
    });

    const residentUrlMap = await collectTicketFileUrls(tickets as unknown as TicketRow[]);
    res.json({
      data: await Promise.all(
        tickets.map((t) => serializeTicket(t as unknown as TicketRow, residentUrlMap)),
      ),
      summary: summarizeTickets(
        tickets.map((t) => ({ status: t.status, priority: t.priority, rating: t.rating })),
      ),
    });
  });

  // Resident: view single own ticket detail (IDOR-safe)
  router.get('/me/resident/tickets/:id', async (req, res) => {
    const ctx = await context(req, 'resident.tickets.manage');
    const id = uuid.parse(req.params.id);
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

    const ticket = await db.ticket.findFirst({
      where: { id, tenantId: ctx.tenantId, residentId: resident.id },
      include: ticketInclude,
    });
    if (!ticket) return fail(404, 'Không tìm thấy yêu cầu sửa chữa của bạn.');

    res.setHeader('ETag', buildTicketEtag(ticket.id, ticket.version));
    res.json({ data: await serializeTicket(ticket as unknown as TicketRow) });
  });

  // Resident: submit new repair ticket for room with eligible non-liquidated contract
  router.post('/me/resident/tickets', async (req, res) => {
    const input = createResidentTicketSchema.parse(req.body);

    const created = await mutate(req, 'resident.tickets.manage', async (tx, ctx) => {
      const today = day();
      const resident = await tx.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active' },
        include: {
          contracts: {
            where: {
              status: { in: ELIGIBLE_CONTRACT_STATUSES },
              startsOn: { lte: today },
            },
            include: { room: { select: { code: true } } },
            orderBy: [{ startsOn: 'desc' }],
            take: 1,
          },
        },
      });
      const contract = resident ? pickCurrentStartedContract(resident.contracts, today) : null;
      if (!resident || !contract) {
        return fail(409, 'Bạn chưa có hợp đồng phòng đang hiệu lực để gửi yêu cầu sửa chữa.');
      }

      const ticketNumber = await generateNextTicketNumber(tx, ctx.tenantId);
      const { rows: attachmentRows, primaryEvidenceFileId } = await resolveTicketAttachmentRows(
        tx,
        ctx.tenantId,
        input.attachments,
        input.evidenceFileId,
      );

      const ticket = await tx.ticket.create({
        data: {
          tenantId: ctx.tenantId,
          ticketNumber,
          roomId: contract.roomId,
          residentId: resident.id,
          contractId: contract.id,
          title: input.title,
          description: input.description,
          category: input.category,
          priority: input.priority,
          status: 'new',
          evidenceFileId: primaryEvidenceFileId,
          reportedById: ctx.user.id,
          reportedByName: ctx.user.displayName,
          reportedByRole: 'resident',
          ...(attachmentRows.length > 0
            ? {
                attachments: {
                  create: attachmentRows,
                },
              }
            : {}),
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: 'created',
              note: 'Cư dân gửi yêu cầu báo hỏng.',
            },
          },
        },
        include: ticketInclude,
      });

      await tx.outboxJob.create({
        data: {
          tenantId: ctx.tenantId,
          jobType: 'ticket_notification',
          idempotencyKey: `ticket-created-${ticket.id}`,
          payloadJson: JSON.stringify({
            ticketId: ticket.id,
            ticketNumber: ticket.ticketNumber,
            roomCode: contract.room.code,
            priority: ticket.priority,
            event: 'resident_submitted',
          }),
          createdById: ctx.user.id,
        },
      });

      await audit(tx, ctx, 'tickets.created', ticket.id);
      return ticket;
    });

    publishAdminNotification(created.tenantId, {
      id: `ticket:${created.id}`,
      kind: 'ticket_created',
      title: `Báo cáo sự cố mới · P.${created.room.code}`,
      description: `${created.reportedByName}: ${created.title}`,
      href: '/admin/tickets',
      createdAt: created.createdAt.toISOString(),
    });

    res.setHeader('ETag', buildTicketEtag(created.id, created.version));
    res.status(201).json({ data: await serializeTicket(created as unknown as TicketRow) });
  });

  // Resident: accept (completed + 1-5 rating) or reopen ticket awaiting acceptance
  router.post('/me/resident/tickets/:id/acceptance', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = residentTicketAcceptanceSchema.parse(req.body);
    const ifMatchHeader = req.get('If-Match') ?? undefined;

    const updated = await mutate(req, 'resident.tickets.manage', async (tx, ctx) => {
      const resident = await tx.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id },
      });
      if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

      const ticket = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId, residentId: resident.id },
      });
      if (!ticket) return fail(404, 'Không tìm thấy yêu cầu sửa chữa của bạn.');

      const versionCheck = checkTicketVersionMatch({
        currentVersion: ticket.version,
        expectedVersion: input.expectedVersion,
        ifMatchHeader,
        ticketId: ticket.id,
      });
      if (!versionCheck.ok) return fail(versionCheck.status, versionCheck.message);

      const acceptanceCheck = canResidentAcceptOrReopen(ticket.status);
      if (!acceptanceCheck.ok) return fail(409, acceptanceCheck.message);

      const saved = await tx.ticket.update({
        where: { id },
        data: {
          version: { increment: 1 },
          status: input.decision,
          rating: input.decision === 'completed' ? (input.rating ?? null) : null,
          acceptanceNote: input.note?.trim() || null,
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: input.decision,
              note:
                input.note?.trim() ||
                (input.decision === 'completed'
                  ? 'Cư dân nghiệm thu hoàn tất.'
                  : 'Cư dân yêu cầu xử lý lại.'),
            },
          },
        },
        include: ticketInclude,
      });

      await audit(tx, ctx, `tickets.${input.decision}`, id);
      return saved;
    });

    res.setHeader('ETag', buildTicketEtag(updated.id, updated.version));
    res.json({ data: await serializeTicket(updated as unknown as TicketRow) });
  });

  return router;
}
