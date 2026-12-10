import { Router } from 'express';
import { day, fail, isAdminRole, iso, type PortalContextHelpers } from '../../portal/context.js';
import { computeOverdueDays } from '../billing/billing.domain.js';
import {
  buildDebtSummary,
  canRemindInvoice,
  deriveDebtStatus,
  sortDebtItems,
  type DebtStatus,
} from './debts.domain.js';
import {
  createDebtReminderSchema,
  listDebtsQuerySchema,
  listPaymentExceptionsQuerySchema,
  listRemindersQuerySchema,
} from './debts.schemas.js';

const REMINDER_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;

export function createDebtsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Operational debts list (Admin & Manager; strict RBAC on summary totals per docs/ROLES.md)
  router.get('/me/debts', async (req, res) => {
    const ctx = await context(req, 'debts.read');
    const query = listDebtsQuerySchema.parse(req.query);
    const isAdmin = isAdminRole(ctx.member.role);

    const unpaid = await db.invoice.findMany({
      where: {
        tenantId: ctx.tenantId,
        status: { notIn: ['void', 'draft'] },
        outstandingVnd: { gt: 0 },
      },
      include: {
        room: true,
        billingPeriod: true,
        payments: {
          where: { excessVnd: { gt: 0 }, excessResolved: false },
          select: { id: true, excessVnd: true },
        },
        reminders: { orderBy: { sentAt: 'desc' }, take: 5 },
      },
      orderBy: [{ dueOn: 'asc' }],
    });

    const today = day();
    const mappedAll = unpaid.map((inv) => {
      const currentTotalVnd = Number(inv.currentTotalVnd);
      const paidVnd = Number(inv.paidVnd);
      const outstandingVnd = Number(inv.outstandingVnd);
      const overdueDays = computeOverdueDays(inv.dueOn, outstandingVnd, today);
      const status: DebtStatus = deriveDebtStatus(paidVnd, outstandingVnd, inv.dueOn, today);
      const pendingExcessVnd = inv.payments.reduce((sum, p) => sum + Number(p.excessVnd), 0);

      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        roomId: inv.roomId,
        roomCode: inv.room.code,
        contractId: inv.contractId,
        contractCode: `HD-${inv.contractId.slice(0, 8).toUpperCase()}`,
        residentId: inv.residentId,
        primaryPayer: inv.primaryPayerName,
        billingPeriodId: inv.billingPeriodId,
        periodLabel: inv.billingPeriod.label,
        periodCode: inv.billingPeriod.code,
        dueOn: iso(inv.dueOn)!,
        issuedAt: inv.issuedAt.toISOString(),
        currentTotalVnd,
        priorDebtDisplayVnd: Number(inv.priorDebtDisplayVnd),
        paidVnd,
        outstandingVnd,
        overdueDays,
        status,
        version: inv.version,
        ...(isAdmin
          ? {
              hasPendingExcess: inv.payments.length > 0,
              pendingExcessVnd,
            }
          : {}),
        reminderCount: inv.reminders.length,
        lastRemindedAt: inv.reminders[0]?.sentAt.toISOString() ?? null,
        nextReminderAt: inv.reminders[0]
          ? new Date(inv.reminders[0].sentAt.getTime() + REMINDER_COOLDOWN_MS).toISOString()
          : null,
        reminders: inv.reminders.map((r) => ({
          id: r.id,
          channel: r.channel,
          reason: r.reason,
          sentByName: r.sentByName,
          sentAt: r.sentAt.toISOString(),
        })),
      };
    });

    const pendingExcessCount = isAdmin
      ? await db.payment.count({
          where: {
            tenantId: ctx.tenantId,
            excessVnd: { gt: 0 },
            excessResolved: false,
          },
        })
      : 0;

    const summary = buildDebtSummary(mappedAll, pendingExcessCount, isAdmin);

    const searchLower = query.search?.trim().toLowerCase();
    const filtered = mappedAll.filter((item) => {
      if (query.roomId && item.roomId !== query.roomId) return false;
      if (query.overdueOnly === 'true' && item.status !== 'overdue') return false;
      if (query.status && item.status !== query.status) return false;
      if (searchLower) {
        const hit =
          item.invoiceNumber.toLowerCase().includes(searchLower) ||
          item.roomCode.toLowerCase().includes(searchLower) ||
          item.primaryPayer.toLowerCase().includes(searchLower);
        if (!hit) return false;
      }
      return true;
    });

    const sorted = sortDebtItems(filtered);
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const safePage = Math.min(query.page, totalPages);
    const offset = (safePage - 1) * query.pageSize;
    const pagedItems = sorted.slice(offset, offset + query.pageSize);

    res.json({
      data: {
        summary,
        items: pagedItems,
        pagination: {
          page: safePage,
          pageSize: query.pageSize,
          total,
          totalPages,
          hasMore: safePage < totalPages,
        },
      },
    });
  });

  // Resident own debts (FR.02.3.1: resident only views own debts)
  router.get('/me/resident/debts', async (req, res) => {
    const ctx = await context(req, 'resident.invoices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) {
      res.json({
        data: {
          summary: {
            unpaidCount: 0,
            overdueCount: 0,
            totalOutstandingVnd: 0,
          },
          items: [],
        },
      });
      return;
    }

    const unpaid = await db.invoice.findMany({
      where: {
        tenantId: ctx.tenantId,
        residentId: resident.id,
        status: { notIn: ['void', 'draft'] },
        outstandingVnd: { gt: 0 },
      },
      include: {
        room: true,
        billingPeriod: true,
        reminders: { orderBy: { sentAt: 'desc' }, take: 3 },
      },
      orderBy: [{ dueOn: 'asc' }],
    });

    const today = day();
    const items = sortDebtItems(
      unpaid.map((inv) => {
        const currentTotalVnd = Number(inv.currentTotalVnd);
        const paidVnd = Number(inv.paidVnd);
        const outstandingVnd = Number(inv.outstandingVnd);
        const overdueDays = computeOverdueDays(inv.dueOn, outstandingVnd, today);
        const status = deriveDebtStatus(paidVnd, outstandingVnd, inv.dueOn, today);
        return {
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          roomCode: inv.room.code,
          periodLabel: inv.billingPeriod.label,
          dueOn: iso(inv.dueOn)!,
          currentTotalVnd,
          paidVnd,
          outstandingVnd,
          overdueDays,
          status,
          reminders: inv.reminders.map((r) => ({
            id: r.id,
            channel: r.channel,
            reason: r.reason,
            sentAt: r.sentAt.toISOString(),
          })),
        };
      }),
    );

    res.json({
      data: {
        summary: {
          unpaidCount: items.length,
          overdueCount: items.filter((item) => item.status === 'overdue').length,
          totalOutstandingVnd: items.reduce((sum, item) => sum + item.outstandingVnd, 0),
        },
        items,
      },
    });
  });

  // Reminder history (Admin & Manager)
  router.get('/me/debts/reminders', async (req, res) => {
    const ctx = await context(req, 'debts.read');
    const query = listRemindersQuerySchema.parse(req.query);

    const rows = await db.debtReminder.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
      },
      include: {
        invoice: {
          include: { room: true },
        },
      },
      orderBy: { sentAt: 'desc' },
      take: query.limit,
    });

    res.json({
      data: rows.map((r) => ({
        id: r.id,
        invoiceId: r.invoiceId,
        invoiceNumber: r.invoice.invoiceNumber,
        roomCode: r.invoice.room.code,
        primaryPayer: r.invoice.primaryPayerName,
        channel: r.channel,
        reason: r.reason,
        sentByName: r.sentByName,
        sentAt: r.sentAt.toISOString(),
      })),
    });
  });

  // Send single or batch debt reminders (FR.02.3.1)
  router.post('/me/debts/reminders', async (req, res) => {
    const input = createDebtReminderSchema.parse(req.body);
    const idempotencyKeyHeader = req.get('idempotency-key')?.trim();

    const result = await mutate(req, 'debts.remind', async (tx, ctx) => {
      // Optional Idempotency-Key deduplication for batch/single sends
      if (idempotencyKeyHeader && idempotencyKeyHeader.length >= 6) {
        const existingJob = await tx.outboxJob.findUnique({
          where: {
            tenantId_idempotencyKey: {
              tenantId: ctx.tenantId,
              idempotencyKey: `debt_reminder_req:${idempotencyKeyHeader}`,
            },
          },
        });
        if (existingJob) {
          const parsed = JSON.parse(existingJob.payloadJson) as {
            sentCount?: number;
            reminders?: Array<Record<string, unknown>>;
          };
          return {
            idempotentReplay: true,
            sentCount: parsed.sentCount ?? 0,
            reminders: parsed.reminders ?? [],
          };
        }
      }

      const today = day();
      let targets: Array<{
        id: string;
        invoiceNumber: string;
        residentId: string;
        status: string;
        outstandingVnd: unknown;
        dueOn: Date;
      }> = [];

      if (input.invoiceId) {
        const invoice = await tx.invoice.findFirst({
          where: { id: input.invoiceId, tenantId: ctx.tenantId },
        });
        if (!invoice) return fail(404, 'Không tìm thấy hóa đơn.');
        const check = canRemindInvoice({
          status: invoice.status,
          outstandingVnd: Number(invoice.outstandingVnd),
        });
        if (!check.ok) return fail(409, check.reason);
        targets = [invoice];
      } else if (input.invoiceIds && input.invoiceIds.length > 0) {
        const uniqueIds = [...new Set(input.invoiceIds)];
        const found = await tx.invoice.findMany({
          where: { tenantId: ctx.tenantId, id: { in: uniqueIds } },
        });
        targets = found.filter(
          (inv) =>
            canRemindInvoice({
              status: inv.status,
              outstandingVnd: Number(inv.outstandingVnd),
            }).ok,
        );
        if (targets.length === 0) {
          return fail(409, 'Không có hóa đơn hợp lệ nào còn nợ trong danh sách đã chọn.');
        }
      } else if (input.scope) {
        const candidates = await tx.invoice.findMany({
          where: {
            tenantId: ctx.tenantId,
            status: { notIn: ['void', 'draft'] },
            outstandingVnd: { gt: 0 },
          },
        });
        targets =
          input.scope === 'overdue'
            ? candidates.filter(
                (inv) => computeOverdueDays(inv.dueOn, Number(inv.outstandingVnd), today) > 0,
              )
            : candidates;
        if (targets.length === 0) {
          return fail(
            409,
            input.scope === 'overdue'
              ? 'Hiện không có hóa đơn quá hạn nào cần nhắc nợ.'
              : 'Hiện không có hóa đơn nào còn nợ cần nhắc.',
          );
        }
      }

      const now = new Date();
      const recent = await tx.debtReminder.findMany({
        where: {
          tenantId: ctx.tenantId,
          invoiceId: { in: targets.map(invoice => invoice.id) },
          sentAt: { gt: new Date(now.getTime() - REMINDER_COOLDOWN_MS) },
        },
        select: { invoiceId: true },
      });
      const coolingDown = new Set(recent.map(reminder => reminder.invoiceId));
      const ready = targets.filter(invoice => !coolingDown.has(invoice.id));
      if (!ready.length) return fail(429, 'Chỉ có thể gửi lại nhắc nợ sau 3 ngày kể từ lần gửi gần nhất.');

      const recipients = input.channel === 'in_app'
        ? await tx.resident.findMany({
            where: {
              tenantId: ctx.tenantId,
              id: { in: ready.map(invoice => invoice.residentId) },
              status: 'active',
              user: { status: 'active', memberships: { some: { tenantId: ctx.tenantId, role: 'resident', status: 'active' } } },
            },
            select: { id: true, userId: true, user: { select: { displayName: true } } },
          })
        : [];
      const recipientById = new Map(recipients.map(resident => [resident.id, resident]));
      const availableTargets = input.channel === 'in_app'
        ? ready.filter(invoice => recipientById.has(invoice.residentId))
        : ready;
      if (!availableTargets.length) return fail(409, 'Cư dân chưa có tài khoản hoạt động để nhận thông báo.');

      const createdReminders = [];
      for (const inv of availableTargets) {
        const reminder = await tx.debtReminder.create({
          data: {
            tenantId: ctx.tenantId,
            invoiceId: inv.id,
            residentId: inv.residentId,
            channel: input.channel,
            reason: input.reason,
            sentById: ctx.user.id,
            sentByName: ctx.user.displayName,
            sentAt: now,
          },
        });
        const recipient = recipientById.get(inv.residentId);
        if (recipient) {
          const title = 'Nhắc thanh toán hóa đơn ' + inv.invoiceNumber;
          const amount = Number(inv.outstandingVnd).toLocaleString('vi-VN') + ' đ';
          const due = inv.dueOn.toISOString().slice(0, 10).split('-').reverse().join('/');
          const body = 'Hóa đơn ' + inv.invoiceNumber + ' còn phải thanh toán ' + amount
            + '. Hạn thanh toán: ' + due + '. Vui lòng xem chi tiết trong mục Hóa đơn.';
          await tx.notice.create({
            data: {
              tenantId: ctx.tenantId,
              title,
              body,
              status: 'published',
              targetScope: 'selected_residents',
              recipientSnapshotted: true,
              publishedAt: now,
              publishedById: ctx.user.id,
              publishedByName: ctx.user.displayName,
              recipients: {
                create: { residentId: recipient.id, userId: recipient.userId, residentName: recipient.user.displayName },
              },
              revisions: {
                create: {
                  version: 1, title, body, importance: 'normal', targetScope: 'selected_residents',
                  changeNote: 'Gửi nhắc nợ hóa đơn.', actorId: ctx.user.id, actorName: ctx.user.displayName,
                },
              },
            },
          });
        }
        await tx.outboxJob.create({
          data: {
            tenantId: ctx.tenantId,
            jobType: 'debt_reminder',
            idempotencyKey: `debt_reminder:${reminder.id}`,
            payloadJson: JSON.stringify({
              reminderId: reminder.id,
              invoiceId: inv.id,
              invoiceNumber: inv.invoiceNumber,
              residentId: inv.residentId,
              channel: input.channel,
              reason: input.reason,
            }),
            createdById: ctx.user.id,
          },
        });
        await audit(tx, ctx, 'debts.reminder.sent', reminder.id);
        createdReminders.push({
          id: reminder.id,
          invoiceId: reminder.invoiceId,
          invoiceNumber: inv.invoiceNumber,
          channel: reminder.channel,
          reason: reminder.reason,
          sentByName: reminder.sentByName,
          sentAt: reminder.sentAt.toISOString(),
        });
      }

      if (idempotencyKeyHeader && idempotencyKeyHeader.length >= 6) {
        await tx.outboxJob.create({
          data: {
            tenantId: ctx.tenantId,
            jobType: 'debt_reminder_audit',
            idempotencyKey: `debt_reminder_req:${idempotencyKeyHeader}`,
            status: 'completed',
            payloadJson: JSON.stringify({
              sentCount: createdReminders.length,
              reminders: createdReminders,
            }),
            createdById: ctx.user.id,
          },
        });
      }

      return {
        idempotentReplay: false,
        sentCount: createdReminders.length,
        reminders: createdReminders,
        ...(createdReminders.length === 1 ? createdReminders[0] : {}),
      };
    });

    res.status(result.idempotentReplay ? 200 : 201).json({ data: result });
  });

  // Payment exceptions / excess payments waiting for Admin resolution (Admin only)
  router.get('/me/payment-exceptions', async (req, res) => {
    const ctx = await context(req, 'payments.excess.resolve');
    const query = listPaymentExceptionsQuerySchema.parse(req.query);

    const whereResolved =
      query.resolved === 'all' ? {} : { excessResolved: query.resolved === 'true' };

    const rows = await db.payment.findMany({
      where: {
        tenantId: ctx.tenantId,
        excessVnd: { gt: 0 },
        ...whereResolved,
      },
      include: {
        invoice: {
          include: {
            room: true,
            billingPeriod: true,
          },
        },
      },
      orderBy: { receivedAt: 'desc' },
    });

    const items = rows.map((p) => ({
      paymentId: p.id,
      invoiceId: p.invoiceId,
      invoiceNumber: p.invoice.invoiceNumber,
      roomCode: p.invoice.room.code,
      primaryPayer: p.invoice.primaryPayerName,
      periodLabel: p.invoice.billingPeriod.label,
      periodCode: p.invoice.billingPeriod.code,
      channel: p.channel,
      amountVnd: Number(p.amountVnd),
      allocatedVnd: Number(p.allocatedVnd),
      excessVnd: Number(p.excessVnd),
      receivedAt: p.receivedAt.toISOString(),
      evidenceCode: p.evidenceCode,
      actorName: p.actorName,
      excessResolved: p.excessResolved,
      excessResolutionNote: p.excessResolutionNote,
    }));

    const pendingItems = items.filter((item) => !item.excessResolved);

    res.json({
      data: {
        pendingCount: pendingItems.length,
        totalPendingExcessVnd: pendingItems.reduce((sum, item) => sum + item.excessVnd, 0),
        items,
      },
    });
  });

  return router;
}
