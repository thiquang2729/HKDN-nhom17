import type { PrismaClient } from '@prisma/client';
import type { ObjectStorageAdapter } from '../../infrastructure/storage/r2-storage.js';
import { executeResidencyExportJob } from '../compliance/compliance.service.js';

export const MAX_OUTBOX_ATTEMPTS = 3;

export interface OutboxMailSender {
  (params: { to: string; subject: string; text: string }): Promise<void>;
}

export interface ProcessOutboxOptions {
  tenantId?: string | undefined;
  batchSize?: number | undefined;
  now?: Date | undefined;
  sendMail?: OutboxMailSender | undefined;
  identitySecret?: string | undefined;
  storage?: ObjectStorageAdapter | undefined;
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
      await executeOutboxJob(
        db,
        job.tenantId,
        job.jobType,
        payload,
        options.sendMail,
        {
          identitySecret: options.identitySecret,
          storage: options.storage,
        },
      );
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
  residencyOptions?: {
    identitySecret?: string | undefined;
    storage?: ObjectStorageAdapter | undefined;
  },
): Promise<void> {
  switch (jobType) {
    case 'invoice_pdf': {
      const invoiceId = typeof payload.invoiceId === 'string' ? payload.invoiceId : null;
      if (!invoiceId) {
        throw new Error('Thiếu invoiceId trong payload của job invoice_pdf.');
      }
      const invoice = await db.invoice.findFirst({
        where: { id: invoiceId, tenantId },
        include: {
          room: { select: { code: true } },
          billingPeriod: { select: { code: true, label: true, dueOn: true } },
          resident: { include: { user: { select: { email: true, displayName: true } } } },
        },
      });
      if (!invoice) {
        throw new Error(`Không tìm thấy hóa đơn ${invoiceId} để chuẩn bị bản in PDF.`);
      }
      const to = invoice.resident?.user?.email;
      if (sendMail && to && invoice.status !== 'void' && invoice.status !== 'draft') {
        const dueText = invoice.billingPeriod?.dueOn
          ? invoice.billingPeriod.dueOn.toISOString().slice(0, 10)
          : 'theo quy định';
        await sendMail({
          to,
          subject: `[HKDN] Hóa đơn ${invoice.invoiceNumber} (${invoice.billingPeriod?.label ?? ''}) — Phòng ${invoice.room.code}`,
          text: `Xin chào ${invoice.resident.user.displayName},\n\nHóa đơn kỳ ${invoice.billingPeriod?.label ?? ''} cho phòng ${invoice.room.code} đã được phát hành.\nTổng cần thanh toán: ${Number(invoice.outstandingVnd).toLocaleString('vi-VN')} đ.\nHạn thanh toán: ${dueText}.\n\nVui lòng đăng nhập Cổng cư dân để xem chi tiết và tải bản PDF.\nTrân trọng,\nBan quản lý tòa nhà`,
        });
      }
      return;
    }

    case 'contract_expiry_reminder': {
      const contractId = typeof payload.contractId === 'string' ? payload.contractId : null;
      const daysRemaining = typeof payload.daysRemaining === 'number' ? payload.daysRemaining : null;
      if (!contractId) {
        throw new Error('Thiếu contractId trong payload của job contract_expiry_reminder.');
      }
      const contract = await db.contract.findFirst({
        where: { id: contractId, tenantId },
        include: {
          room: { select: { code: true } },
          resident: { include: { user: { select: { email: true, displayName: true } } } },
        },
      });
      if (!contract || contract.status !== 'active') return;
      const to = contract.resident?.user?.email;
      if (sendMail && to) {
        const endsOnStr = contract.endsOn.toISOString().slice(0, 10);
        await sendMail({
          to,
          subject: `[HKDN] Nhắc sắp hết hạn hợp đồng phòng ${contract.room.code} (${endsOnStr})`,
          text: `Xin chào ${contract.resident.user.displayName},\n\nHợp đồng thuê phòng ${contract.room.code} của bạn sẽ hết hạn vào ngày ${endsOnStr}${daysRemaining !== null ? ` (còn ${daysRemaining} ngày)` : ''}.\nVui lòng liên hệ Ban quản lý để làm thủ tục gia hạn hoặc quyết toán trả phòng.\n\nTrân trọng,\nBan quản lý tòa nhà`,
        });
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
        select: {
          id: true,
          title: true,
          body: true,
          status: true,
          recipients: {
            select: {
              resident: { select: { user: { select: { email: true, displayName: true } } } },
            },
          },
        },
      });
      if (!notice) {
        throw new Error(`Không tìm thấy thông báo ${noticeId} để phân phối.`);
      }
      if (sendMail && notice.status === 'published') {
        for (const rec of notice.recipients) {
          const to = rec.resident?.user?.email;
          if (!to) continue;
          await sendMail({
            to,
            subject: `[HKDN] Thông báo: ${notice.title}`,
            text: `Kính gửi ${rec.resident.user.displayName},\n\n${notice.body}\n\nTrân trọng,\nBan quản lý tòa nhà`,
          });
        }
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
        select: {
          id: true,
          ticketNumber: true,
          title: true,
          status: true,
          resident: { select: { user: { select: { email: true, displayName: true } } } },
        },
      });
      if (!ticket) {
        throw new Error(`Không tìm thấy sự cố ${ticketId} để gửi thông báo.`);
      }
      const to = ticket.resident?.user?.email;
      if (sendMail && to) {
        await sendMail({
          to,
          subject: `[HKDN] Cập nhật sự cố ${ticket.ticketNumber}: ${ticket.title}`,
          text: `Kính gửi ${ticket.resident?.user?.displayName ?? 'Cư dân'},\n\nYêu cầu sửa chữa ${ticket.ticketNumber} (${ticket.title}) hiện đang ở trạng thái: ${ticket.status}.\n\nTrân trọng,\nBan quản lý tòa nhà`,
        });
      }
      return;
    }

    case 'residency_export': {
      await executeResidencyExportJob(db, tenantId, payload, residencyOptions);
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
    identitySecret?: string | undefined;
    storage?: ObjectStorageAdapter | undefined;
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
      identitySecret: options.identitySecret,
      storage: options.storage,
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
