import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { currentLease, fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  createResidentTicketSchema,
  residentTicketAcceptanceSchema,
  updateTicketSchema,
} from './tickets.schemas.js';

const ticketInclude = {
  room: true,
  resident: { include: { user: true } },
  workLogs: { orderBy: { createdAt: 'asc' as const } },
} as const;

type FullTicket = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

function serializeTicket(t: FullTicket) {
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    roomId: t.roomId,
    roomCode: t.room.code,
    residentId: t.residentId,
    residentName: t.resident.user.displayName,
    title: t.title,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    assigneeId: t.assigneeId,
    assigneeName: t.assigneeName,
    evidencePreviewUrl: t.evidenceDataUrl,
    costVnd: Number(t.costVnd),
    costAllocation: t.costAllocation,
    rating: t.rating,
    acceptanceNote: t.acceptanceNote,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    workLogs: t.workLogs.map((w) => ({
      id: w.id,
      actorName: w.actorName,
      action: w.action,
      note: w.note,
      createdAt: w.createdAt.toISOString(),
    })),
  };
}

export function createTicketsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Admin / Manager ticket list
  router.get('/me/tickets', async (req, res) => {
    const ctx = await context(req, 'tickets.read');
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const tickets = await db.ticket.findMany({
      where: { tenantId: ctx.tenantId, ...(status ? { status } : {}) },
      include: ticketInclude,
      orderBy: [{ createdAt: 'desc' }],
    });
    res.json({ data: tickets.map(serializeTicket) });
  });

  // Admin / Manager assign, update progress, log work, record cost -> expense/surcharge
  router.patch('/me/tickets/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateTicketSchema.parse(req.body);

    const data = await mutate(req, 'tickets.manage', async (tx, ctx) => {
      const existing = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { room: true },
      });
      if (!existing) return fail(404, 'Không tìm thấy yêu cầu sửa chữa.');
      if (existing.status === 'completed') {
        return fail(409, 'Yêu cầu đã được cư dân nghiệm thu hoàn tất.');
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
              role: { in: ['landlord', 'manager'] },
              status: 'active',
            },
            include: { user: true },
          });
          if (!staff) return fail(404, 'Không tìm thấy nhân sự xử lý hợp lệ.');
          assigneeName = staff.user.displayName;
        }
      }

      const nextCostVnd = input.costVnd !== undefined ? input.costVnd : Number(existing.costVnd);
      const nextAllocation = input.costAllocation ?? existing.costAllocation;

      const updated = await tx.ticket.update({
        where: { id },
        data: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId, assigneeName } : {}),
          ...(input.costVnd !== undefined ? { costVnd: new Prisma.Decimal(input.costVnd) } : {}),
          ...(input.costAllocation !== undefined ? { costAllocation: input.costAllocation } : {}),
          ...(input.workLogNote
            ? {
                workLogs: {
                  create: {
                    actorId: ctx.user.id,
                    actorName: ctx.user.displayName,
                    action: input.status ?? 'note',
                    note: input.workLogNote,
                  },
                },
              }
            : {}),
        },
        include: ticketInclude,
      });

      // Push repair expense to CashLedgerEntry exactly once when allocated as 'expense' and cost > 0
      if (
        nextAllocation === 'expense' &&
        nextCostVnd > 0 &&
        existing.costAllocation !== 'expense'
      ) {
        const alreadyPosted = await tx.cashLedgerEntry.findFirst({
          where: { tenantId: ctx.tenantId, sourceTicketId: existing.id },
          select: { id: true },
        });
        if (!alreadyPosted) {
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
              evidenceCode: existing.ticketNumber,
              sourceTicketId: existing.id,
            },
          });
        }
      }

      await audit(tx, ctx, 'tickets.updated', id);
      return updated;
    });

    res.json({ data: serializeTicket(data) });
  });

  // Resident: view own tickets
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
    res.json({ data: tickets.map(serializeTicket) });
  });

  // Resident: submit new repair ticket for their currently occupied room
  router.post('/me/resident/tickets', async (req, res) => {
    const input = createResidentTicketSchema.parse(req.body);
    const data = await mutate(req, 'resident.tickets.manage', async (tx, ctx) => {
      const resident = await tx.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id, status: 'active' },
        include: {
          contracts: { where: currentLease(), orderBy: { startsOn: 'desc' }, take: 1 },
        },
      });
      if (!resident || !resident.contracts[0]) {
        return fail(409, 'Bạn chưa có hợp đồng phòng đang hiệu lực để gửi yêu cầu sửa chữa.');
      }
      const roomId = resident.contracts[0].roomId;
      const ticketNumber = 'TK-' + Date.now().toString(36).toUpperCase().slice(-6);

      const created = await tx.ticket.create({
        data: {
          tenantId: ctx.tenantId,
          ticketNumber,
          roomId,
          residentId: resident.id,
          title: input.title,
          description: input.description,
          category: input.category,
          priority: input.priority,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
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

      await audit(tx, ctx, 'tickets.created', created.id);
      return created;
    });

    res.status(201).json({ data: serializeTicket(data) });
  });

  // Resident: accept (completed + rating) or reopen ticket awaiting acceptance
  router.post('/me/resident/tickets/:id/acceptance', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = residentTicketAcceptanceSchema.parse(req.body);

    const data = await mutate(req, 'resident.tickets.manage', async (tx, ctx) => {
      const resident = await tx.resident.findFirst({
        where: { tenantId: ctx.tenantId, userId: ctx.user.id },
      });
      if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

      const ticket = await tx.ticket.findFirst({
        where: { id, tenantId: ctx.tenantId, residentId: resident.id },
      });
      if (!ticket) return fail(404, 'Không tìm thấy yêu cầu sửa chữa của bạn.');
      if (ticket.status !== 'awaiting_acceptance') {
        return fail(409, 'Yêu cầu chưa ở trạng thái chờ nghiệm thu.');
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: {
          status: input.decision,
          rating: input.decision === 'completed' ? (input.rating ?? null) : null,
          acceptanceNote: input.note ?? null,
          workLogs: {
            create: {
              actorId: ctx.user.id,
              actorName: ctx.user.displayName,
              action: input.decision,
              note:
                input.note ??
                (input.decision === 'completed'
                  ? 'Cư dân nghiệm thu hoàn tất.'
                  : 'Cư dân yêu cầu xử lý lại.'),
            },
          },
        },
        include: ticketInclude,
      });

      await audit(tx, ctx, `tickets.${input.decision}`, id);
      return updated;
    });

    res.json({ data: serializeTicket(data) });
  });

  return router;
}
