import type { PrismaClient } from '@prisma/client';

export const MAX_OUTBOX_ATTEMPTS = 3;

export interface OutboxMailSender {
  (params: { to: string; subject: string; text: string }): Promise<void>;
}

export interface ProcessOutboxOptions {
  tenantId?: string | undefined;
  batchSize?: number | undefined;
  now?: Date | undefined;
  sendMail?: OutboxMailSender | undefined;
}

export interface ProcessOutboxResult {
  claimed: number;
  completed: number;
  failed: number;
  deferred: number;
  autoWithdrawnNotices: number;
}

function safeParseJson(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function sweepExpiredPublishedNotices(
  db: Pick<PrismaClient, 'notice' | 'auditEvent'>,
  now: Date = new Date(),
  tenantId?: string,
): Promise<number> {
  const expired = await db.notice.findMany({
    where: {
      ...(tenantId ? { tenantId } : {}),
      status: 'published',
      expiresAt: { not: null, lte: now },
    },
    select: { id: true, tenantId: true },
    take: 50,
  });

  let withdrawnCount = 0;
  for (const item of expired) {
    const updated = await db.notice.updateMany({
      where: { id: item.id, status: 'published' },
      data: {
        status: 'withdrawn',
        withdrawnAt: now,
        withdrawnByName: 'Hệ thống (tự động hết hạn)',
        withdrawalReason: 'Tự động thu hồi khi đến thời điểm hết hạn đã hẹn.',
        lockVersion: { increment: 1 },
      },
    });
    if (updated.count > 0) {
      withdrawnCount += 1;
      await db.auditEvent.create({
        data: {
          tenantId: item.tenantId,
          actorId: null,
          action: 'notices.auto_withdrawn',
          targetId: item.id,
        },
      });
    }
  }

  return withdrawnCount;
}

export async function processPendingOutboxJobs(
  db: PrismaClient,
  options: ProcessOutboxOptions = {},
): Promise<ProcessOutboxResult> {
  const now = options.now ?? new Date();
  const batchSize = Math.min(Math.max(options.batchSize ?? 25, 1), 100);

  const autoWithdrawnNotices = await sweepExpiredPublishedNotices(
    db,
    now,
    options.tenantId,
  );

  const candidates = await db.outboxJob.findMany({
    where: {
      ...(options.tenantId ? { tenantId: options.tenantId } : {}),
      OR: [
        { status: 'queued' },
        { status: 'failed', attempts: { lt: MAX_OUTBOX_ATTEMPTS } },
      ],
    },
    orderBy: [{ createdAt: 'asc' }],
    take: batchSize,
  });

  let claimed = 0;
  let completed = 0;
  let failed = 0;
  let deferred = 0;

  for (const job of candidates) {
    const payload = safeParseJson(job.payloadJson);

    // Defer notice_delivery until visibleFrom arrives
    if (job.jobType === 'notice_delivery' && typeof payload.noticeId === 'string') {
      const notice = await db.notice.findFirst({
        where: { id: payload.noticeId, tenantId: job.tenantId },
        select: { id: true, status: true, visibleFrom: true },
      });
      if (notice && notice.status === 'published' && notice.visibleFrom && notice.visibleFrom > now) {
        deferred += 1;
        continue;
      }
    }

    const claimRes = await db.outboxJob.updateMany({
      where: {
        id: job.id,
        status: job.status,
        attempts: job.attempts,
      },
      data: {
        status: 'processing',
        attempts: { increment: 1 },
      },
    });
    if (claimRes.count === 0) {
      continue;
    }
    claimed += 1;

    try {
      await executeOutboxJob(db, job.tenantId, job.jobType, payload, options.sendMail);
      await db.outboxJob.update({
        where: { id: job.id },
        data: {
          status: 'completed',
          lastError: null,
        },
      });
      completed += 1;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Lỗi không xác định khi xử lý OutboxJob.';
      await db.outboxJob.update({
        where: { id: job.id },
        data: {
          status: 'failed',
          lastError: message.slice(0, 1000),
        },
      });
      failed += 1;
    }
  }

  return {
    claimed,
    completed,
    failed,
    deferred,
    autoWithdrawnNotices,
  };
}

async function executeOutboxJob(
  db: PrismaClient,
  tenantId: string,
  jobType: string,
  payload: Record<string, unknown>,
  sendMail?: OutboxMailSender,
): Promise<void> {
  switch (jobType) {
    case 'invoice_pdf': {
      const invoiceId = typeof payload.invoiceId === 'string' ? payload.invoiceId : null;
      if (!invoiceId) {
        throw new Error('Thiếu invoiceId trong payload của job invoice_pdf.');
      }
      const invoice = await db.invoice.findFirst({
        where: { id: invoiceId, tenantId },
        select: { id: true, status: true },
      });
      if (!invoice) {
        throw new Error(`Không tìm thấy hóa đơn ${invoiceId} để chuẩn bị bản in PDF.`);
      }
      return;
    }

    case 'debt_reminder': {
      const invoiceId = typeof payload.invoiceId === 'string' ? payload.invoiceId : null;
      if (!invoiceId) {
        throw new Error('Thiếu invoiceId trong payload của job debt_reminder.');
      }
      const invoice = await db.invoice.findFirst({
        where: { id: invoiceId, tenantId },
        include: {
          room: { select: { code: true } },
          resident: { include: { user: { select: { email: true, displayName: true } } } },
        },
      });
      if (!invoice) {
        throw new Error(`Không tìm thấy hóa đơn ${invoiceId} để gửi nhắc nợ.`);
      }
      const channel = typeof payload.channel === 'string' ? payload.channel : 'in_app';
      const email = invoice.resident?.user?.email;
      if (channel === 'email' && email && sendMail && invoice.status !== 'void') {
        await sendMail({
          to: email,
          subject: `[HKDN] Nhắc thanh toán hóa đơn ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
          text: `Xin chào ${invoice.resident.user.displayName},\nHóa đơn ${invoice.invoiceNumber} của phòng ${invoice.room.code} hiện còn dư nợ ${Number(invoice.outstandingVnd).toLocaleString('vi-VN')} đ. Vui lòng kiểm tra trên Cổng cư dân.`,
        });
      }
      return;
    }

    case 'notice_delivery': {
      const noticeId = typeof payload.noticeId === 'string' ? payload.noticeId : null;
      if (!noticeId) {
        throw new Error('Thiếu noticeId trong payload của job notice_delivery.');
      }
      const notice = await db.notice.findFirst({
        where: { id: noticeId, tenantId },
        select: { id: true, status: true },
      });
      if (!notice) {
        throw new Error(`Không tìm thấy thông báo ${noticeId} để phân phối.`);
      }
      return;
    }

    case 'ticket_notification': {
      const ticketId = typeof payload.ticketId === 'string' ? payload.ticketId : null;
      if (!ticketId) {
        throw new Error('Thiếu ticketId trong payload của job ticket_notification.');
      }
      const ticket = await db.ticket.findFirst({
        where: { id: ticketId, tenantId },
        select: { id: true },
      });
      if (!ticket) {
        throw new Error(`Không tìm thấy sự cố ${ticketId} để gửi thông báo.`);
      }
      return;
    }

    case 'residency_export': {
      return;
    }

    default:
      throw new Error(`Loại OutboxJob không được hỗ trợ: ${jobType}`);
  }
}

export interface OutboxWorkerHandle {
  stop: () => Promise<void>;
  triggerNow: () => Promise<ProcessOutboxResult | null>;
}

export function startOutboxWorker(
  db: PrismaClient,
  options: {
    intervalMs?: number | undefined;
    batchSize?: number | undefined;
    sendMail?: OutboxMailSender | undefined;
  } = {},
): OutboxWorkerHandle {
  const intervalMs = Math.max(options.intervalMs ?? 5_000, 500);
  let stopped = false;
  let activeRun: Promise<ProcessOutboxResult> | null = null;

  const runTick = async (): Promise<ProcessOutboxResult | null> => {
    if (stopped || activeRun) return activeRun;
    activeRun = processPendingOutboxJobs(db, {
      batchSize: options.batchSize ?? 25,
      sendMail: options.sendMail,
    })
      .catch((err) => {
        console.error(
          'Outbox worker tick error:',
          err instanceof Error ? err.message : 'unknown',
        );
        return {
          claimed: 0,
          completed: 0,
          failed: 0,
          deferred: 0,
          autoWithdrawnNotices: 0,
        };
      })
      .finally(() => {
        activeRun = null;
      });
    return activeRun;
  };

  const timer = setInterval(() => {
    void runTick();
  }, intervalMs);
  timer.unref();

  // Trigger an initial background sweep shortly after boot
  const bootTimer = setTimeout(() => {
    void runTick();
  }, 500);
  bootTimer.unref();

  return {
    triggerNow: runTick,
    stop: async () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(bootTimer);
      if (activeRun) {
        await activeRun;
      }
    },
  };
}
