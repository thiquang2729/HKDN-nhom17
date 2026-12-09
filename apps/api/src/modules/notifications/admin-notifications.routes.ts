import { Router, type Request } from 'express';
import { fail, type PortalContextHelpers } from '../../portal/context.js';
import {
  formatNotificationVnd,
  subscribeAdminNotifications,
  type AdminNotificationItem,
} from './admin-notifications.hub.js';

const ADMIN_OR_MANAGER_ROLES = new Set(['admin', 'landlord', 'owner', 'manager']);

async function resolveAdminNotificationContext(
  req: Request,
  context: PortalContextHelpers['context'],
) {
  if (!req.get('X-Tenant-Id') && typeof req.query?.tenantId === 'string') {
    req.headers['x-tenant-id'] = req.query.tenantId;
  }
  const ctx = await context(req);
  if (!ADMIN_OR_MANAGER_ROLES.has(ctx.member.role)) {
    return fail(403, 'Chỉ quản trị viên hoặc quản lý mới được xem thông báo quản trị.');
  }
  return ctx;
}

export function createAdminNotificationsRouter(portalCtx: PortalContextHelpers): Router {
  const { db, context } = portalCtx;
  const router = Router();

  router.get('/me/admin/notifications', async (req, res) => {
    const ctx = await resolveAdminNotificationContext(req, context);

    const [webhookEvents, residentTickets] = await Promise.all([
      db.bankWebhookEvent.findMany({
        where: {
          tenantId: ctx.tenantId,
          status: 'matched',
        },
        orderBy: { receivedAt: 'desc' },
        take: 15,
      }),
      db.ticket.findMany({
        where: {
          tenantId: ctx.tenantId,
          reportedByRole: 'resident',
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          room: { select: { code: true } },
        },
      }),
    ]);

    const invoiceIds = Array.from(
      new Set(
        webhookEvents
          .map((ev) => ev.invoiceId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const invoices = invoiceIds.length
      ? await db.invoice.findMany({
          where: { tenantId: ctx.tenantId, id: { in: invoiceIds } },
          select: { id: true, invoiceNumber: true, room: { select: { code: true } } },
        })
      : [];
    const invoiceMap = new Map(invoices.map((inv) => [inv.id, inv]));

    const paymentItems: AdminNotificationItem[] = webhookEvents.map((ev) => {
      const inv = ev.invoiceId ? invoiceMap.get(ev.invoiceId) : undefined;
      const roomLabel = inv?.room?.code ? ` · P.${inv.room.code}` : '';
      const invoiceLabel = inv?.invoiceNumber ? ` cho hóa đơn ${inv.invoiceNumber}` : '';
      return {
        id: `bank_payment:${ev.id}`,
        kind: 'bank_payment',
        title: `Thanh toán ngân hàng${roomLabel}`,
        description: `Đã nhận ${formatNotificationVnd(Number(ev.amountVnd))}${invoiceLabel}.`,
        href: '/admin/invoices',
        createdAt: ev.receivedAt.toISOString(),
      };
    });

    const ticketItems: AdminNotificationItem[] = residentTickets.map((ticket) => ({
      id: `ticket:${ticket.id}`,
      kind: 'ticket_created',
      title: `Báo cáo sự cố mới · P.${ticket.room.code}`,
      description: `${ticket.reportedByName}: ${ticket.title}`,
      href: '/admin/tickets',
      createdAt: ticket.createdAt.toISOString(),
    }));

    const items = [...paymentItems, ...ticketItems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 25);

    res.json({ data: { items } });
  });

  router.get('/me/admin/notifications/stream', async (req, res, next) => {
    try {
      const ctx = await resolveAdminNotificationContext(req, context);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const unsubscribe = subscribeAdminNotifications(ctx.tenantId, res);
      res.write('event: ready\ndata: {}\n\n');
      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(heartbeat);
          unsubscribe();
        }
      }, 25_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
