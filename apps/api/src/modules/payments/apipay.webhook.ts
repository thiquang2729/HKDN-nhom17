import type { Request, Response } from 'express';
import { Prisma, type PrismaClient } from '@prisma/client';
import {
  formatNotificationVnd,
  publishAdminNotification,
} from '../notifications/index.js';
import { allocatePayment } from './payments.domain.js';
import {
  APIPAY_CHANNEL,
  APIPAY_SYSTEM_ACTOR_ID,
  APIPAY_SYSTEM_ACTOR_NAME,
  extractPaymentCode,
  getApiPayConfig,
  parseApiPayWebhookPayload,
  verifyApiPaySignature,
  type ApiPayConfig,
} from './apipay.client.js';

export interface WebhookProcessResult {
  httpStatus: number;
  body: Record<string, unknown>;
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export async function processApiPayWebhook(
  db: PrismaClient,
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  config: ApiPayConfig = getApiPayConfig(),
): Promise<WebhookProcessResult> {
  if (!config.webhookConfigured) {
    return {
      httpStatus: 503,
      body: { detail: 'APIPAY_WEBHOOK_SECRET chưa được cấu hình.' },
    };
  }

  if (!verifyApiPaySignature(rawBody, signatureHeader, config.webhookSecret)) {
    return {
      httpStatus: 401,
      body: { detail: 'Chữ ký ApiPay-Signature không hợp lệ.' },
    };
  }

  const parsed = parseApiPayWebhookPayload(rawBody);
  if (!parsed) {
    return {
      httpStatus: 400,
      body: { detail: 'Payload webhook ApiPay không đúng định dạng.' },
    };
  }

  const rawPayloadText = rawBody.toString('utf8').slice(0, 16_000);

  // Fast idempotency check before any write.
  const existingEvent = await db.bankWebhookEvent.findUnique({
    where: {
      provider_transactionId: {
        provider: 'apipay',
        transactionId: parsed.transactionId,
      },
    },
    select: { id: true, status: true, paymentId: true },
  });
  if (existingEvent) {
    return {
      httpStatus: 200,
      body: {
        received: true,
        status: 'duplicate',
        originalStatus: existingEvent.status,
        paymentId: existingEvent.paymentId,
      },
    };
  }

  // Production-only policy: ignore sandbox webhooks and never settle real invoices.
  if (parsed.sandbox) {
    try {
      await db.bankWebhookEvent.create({
        data: {
          provider: 'apipay',
          eventType: parsed.event,
          transactionId: parsed.transactionId,
          referenceCode: parsed.referenceCode,
          amountVnd: new Prisma.Decimal(parsed.amountVnd),
          transferContent: parsed.content || null,
          matchedPaymentCode: extractPaymentCode(parsed.content),
          status: 'ignored_sandbox',
          note: 'Bỏ qua giao dịch sandbox (hệ thống chỉ ghi nhận giao dịch thật).',
          rawPayload: rawPayloadText,
          processedAt: new Date(),
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return { httpStatus: 200, body: { received: true, status: 'duplicate' } };
      }
      throw err;
    }
    return { httpStatus: 200, body: { received: true, status: 'ignored_sandbox' } };
  }

  // Only process incoming money transfers with positive integer VND amount.
  const isIncoming =
    parsed.event === 'transaction.in' &&
    (!parsed.type || parsed.type === 'IN') &&
    parsed.amountVnd > 0;
  if (!isIncoming) {
    try {
      await db.bankWebhookEvent.create({
        data: {
          provider: 'apipay',
          eventType: parsed.event,
          transactionId: parsed.transactionId,
          referenceCode: parsed.referenceCode,
          amountVnd: new Prisma.Decimal(parsed.amountVnd),
          transferContent: parsed.content || null,
          matchedPaymentCode: extractPaymentCode(parsed.content),
          status: 'ignored_event',
          note: `Bỏ qua sự kiện không phải giao dịch tiền vào (${parsed.event}).`,
          rawPayload: rawPayloadText,
          processedAt: new Date(),
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return { httpStatus: 200, body: { received: true, status: 'duplicate' } };
      }
      throw err;
    }
    return { httpStatus: 200, body: { received: true, status: 'ignored_event' } };
  }

  const matchedPaymentCode = extractPaymentCode(parsed.content);
  const paymentRequest = matchedPaymentCode
    ? await db.paymentRequest.findFirst({
        where: {
          paymentCode: matchedPaymentCode,
          channel: APIPAY_CHANNEL,
        },
      })
    : null;

  if (!paymentRequest) {
    try {
      await db.bankWebhookEvent.create({
        data: {
          provider: 'apipay',
          eventType: parsed.event,
          transactionId: parsed.transactionId,
          referenceCode: parsed.referenceCode,
          amountVnd: new Prisma.Decimal(parsed.amountVnd),
          transferContent: parsed.content || null,
          matchedPaymentCode,
          status: 'unmatched',
          note: matchedPaymentCode
            ? `Không tìm thấy yêu cầu thanh toán cho mã ${matchedPaymentCode}.`
            : 'Nội dung chuyển khoản không chứa mã đối soát HKDN hợp lệ.',
          rawPayload: rawPayloadText,
          processedAt: new Date(),
        },
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return { httpStatus: 200, body: { received: true, status: 'duplicate' } };
      }
      throw err;
    }
    return { httpStatus: 200, body: { received: true, status: 'unmatched' } };
  }

  // Reconcile atomically inside a tenant-locked transaction.
  try {
    const result = await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM Organization WHERE id=${paymentRequest.tenantId} FOR UPDATE`;

        // Double-check webhook idempotency under lock.
        const lockedEvent = await tx.bankWebhookEvent.findUnique({
          where: {
            provider_transactionId: {
              provider: 'apipay',
              transactionId: parsed.transactionId,
            },
          },
          select: { id: true, paymentId: true },
        });
        if (lockedEvent) {
          return { status: 'duplicate' as const, paymentId: lockedEvent.paymentId };
        }

        const idempotencyKey = `apipay:${parsed.transactionId}`.slice(0, 128);
        const externalReference = (parsed.referenceCode || parsed.transactionId).slice(0, 120);

        // Double-check Payment idempotency & externalReference uniqueness.
        const existingPayment = await tx.payment.findFirst({
          where: {
            tenantId: paymentRequest.tenantId,
            OR: [{ idempotencyKey }, { externalReference }],
          },
          select: { id: true },
        });
        if (existingPayment) {
          await tx.bankWebhookEvent.create({
            data: {
              provider: 'apipay',
              eventType: parsed.event,
              transactionId: parsed.transactionId,
              referenceCode: parsed.referenceCode,
              amountVnd: new Prisma.Decimal(parsed.amountVnd),
              transferContent: parsed.content || null,
              matchedPaymentCode,
              status: 'duplicate',
              note: 'Giao dịch đã được ghi nhận trước đó trong bảng Payment.',
              tenantId: paymentRequest.tenantId,
              invoiceId: paymentRequest.invoiceId,
              paymentRequestId: paymentRequest.id,
              paymentId: existingPayment.id,
              rawPayload: rawPayloadText,
              processedAt: new Date(),
            },
          });
          return { status: 'duplicate' as const, paymentId: existingPayment.id };
        }

        const invoice = await tx.invoice.findFirst({
          where: { id: paymentRequest.invoiceId, tenantId: paymentRequest.tenantId },
          include: { room: true },
        });

        if (!invoice || invoice.status === 'void' || invoice.status === 'draft') {
          await tx.cashLedgerEntry.create({
            data: {
              tenantId: paymentRequest.tenantId,
              direction: 'in',
              category: 'Tiền chuyển khoản chờ hoàn/đối soát',
              description: !invoice
                ? `ApiPay (${matchedPaymentCode}) vào hóa đơn không tồn tại — cần đối soát hoàn tiền.`
                : `ApiPay (${matchedPaymentCode}) vào hóa đơn ${invoice.invoiceNumber} (${invoice.status}) — cần đối soát hoàn tiền.`,
              amountVnd: new Prisma.Decimal(parsed.amountVnd),
              occurredAt: new Date(),
              actorId: APIPAY_SYSTEM_ACTOR_ID,
              actorName: APIPAY_SYSTEM_ACTOR_NAME,
              channelLabel: 'Chuyển khoản ApiPay (cần hoàn)',
              evidenceCode: `APIPAY_${matchedPaymentCode}`.slice(0, 64),
              idempotencyKey: `apipay-void:${parsed.transactionId}`,
            },
          });
          await tx.bankWebhookEvent.create({
            data: {
              provider: 'apipay',
              eventType: parsed.event,
              transactionId: parsed.transactionId,
              referenceCode: parsed.referenceCode,
              amountVnd: new Prisma.Decimal(parsed.amountVnd),
              transferContent: parsed.content || null,
              matchedPaymentCode,
              status: 'invoice_void',
              note: !invoice
                ? 'Không tìm thấy hóa đơn liên kết. Đã ghi nhận tiền vào sổ quỹ để đối soát hoàn tiền.'
                : `Hóa đơn ${invoice.invoiceNumber} đang ở trạng thái ${invoice.status}, không thể gạch nợ tự động. Đã ghi nhận tiền vào sổ quỹ để đối soát hoàn tiền.`,
              tenantId: paymentRequest.tenantId,
              invoiceId: paymentRequest.invoiceId,
              paymentRequestId: paymentRequest.id,
              rawPayload: rawPayloadText,
              processedAt: new Date(),
            },
          });
          return { status: 'invoice_void' as const, paymentId: null };
        }

        const currentOutstanding = Number(invoice.outstandingVnd);
        const allocation = allocatePayment(currentOutstanding, parsed.amountVnd);
        const receivedAt = new Date();
        const evidenceCode = `APIPAY_${matchedPaymentCode}`.slice(0, 64);

        const settlementNote =
          allocation.excessVnd > 0
            ? `Khớp tự động ApiPay (${matchedPaymentCode}), nộp dư ${new Intl.NumberFormat('vi-VN').format(allocation.excessVnd)} đ.`
            : allocation.newOutstandingVnd > 0
              ? `Khớp tự động ApiPay (${matchedPaymentCode}), thanh toán một phần.`
              : `Khớp tự động ApiPay (${matchedPaymentCode}), đã thanh toán đủ.`;

        const payment = await tx.payment.create({
          data: {
            tenantId: paymentRequest.tenantId,
            invoiceId: invoice.id,
            idempotencyKey,
            channel: APIPAY_CHANNEL,
            amountVnd: new Prisma.Decimal(parsed.amountVnd),
            allocatedVnd: new Prisma.Decimal(allocation.allocatedVnd),
            excessVnd: new Prisma.Decimal(allocation.excessVnd),
            receivedAt,
            reason: settlementNote,
            externalReference,
            evidenceCode,
            evidenceFileName: null,
            evidenceFileId: null,
            actorId: APIPAY_SYSTEM_ACTOR_ID,
            actorName: APIPAY_SYSTEM_ACTOR_NAME,
          },
        });

        const newPaidVnd = Number(invoice.paidVnd) + allocation.allocatedVnd;
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            paidVnd: new Prisma.Decimal(newPaidVnd),
            outstandingVnd: new Prisma.Decimal(allocation.newOutstandingVnd),
            status: allocation.nextStatus,
            version: { increment: 1 },
          },
        });

        await tx.cashLedgerEntry.create({
          data: {
            tenantId: paymentRequest.tenantId,
            occurredAt: receivedAt,
            direction: 'in',
            category: 'Thu tiền hóa đơn',
            description: `Thu ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
            detail: settlementNote,
            amountVnd: new Prisma.Decimal(parsed.amountVnd),
            actorId: APIPAY_SYSTEM_ACTOR_ID,
            actorName: APIPAY_SYSTEM_ACTOR_NAME,
            channelLabel: 'Chuyển khoản ngân hàng (ApiPay)',
            evidenceCode,
            evidenceFileName: null,
            evidenceFileId: null,
            sourceInvoiceId: invoice.id,
            sourcePaymentId: payment.id,
          },
        });

        // Update PaymentRequest status. Keep original paymentId if multiple transfers hit the same QR.
        const freshReq = await tx.paymentRequest.findUnique({
          where: { id: paymentRequest.id },
          select: { paymentId: true },
        });
        await tx.paymentRequest.update({
          where: { id: paymentRequest.id },
          data: {
            status: 'completed',
            externalReference,
            decidedAt: receivedAt,
            decisionNote: settlementNote,
            ...(freshReq?.paymentId ? {} : { paymentId: payment.id }),
          },
        });

        // If invoice is now fully paid, expire other open awaiting_bank QR requests for this invoice.
        if (allocation.newOutstandingVnd === 0) {
          await tx.paymentRequest.updateMany({
            where: {
              tenantId: paymentRequest.tenantId,
              invoiceId: invoice.id,
              channel: APIPAY_CHANNEL,
              status: 'awaiting_bank',
              id: { not: paymentRequest.id },
            },
            data: {
              status: 'expired',
              decisionNote: 'Hóa đơn đã được thanh toán đủ.',
              decidedAt: receivedAt,
            },
          });
        }

        await tx.auditEvent.create({
          data: {
            tenantId: paymentRequest.tenantId,
            actorId: null,
            action: 'payments.apipay.reconciled',
            targetId: payment.id,
          },
        });

        const createdWebhookEvent = await tx.bankWebhookEvent.create({
          data: {
            provider: 'apipay',
            eventType: parsed.event,
            transactionId: parsed.transactionId,
            referenceCode: parsed.referenceCode,
            amountVnd: new Prisma.Decimal(parsed.amountVnd),
            transferContent: parsed.content || null,
            matchedPaymentCode,
            status: 'matched',
            note: settlementNote,
            tenantId: paymentRequest.tenantId,
            invoiceId: invoice.id,
            paymentRequestId: paymentRequest.id,
            paymentId: payment.id,
            rawPayload: rawPayloadText,
            processedAt: receivedAt,
          },
        });

        return {
          status: 'matched' as const,
          paymentId: payment.id,
          notification: {
            id: `bank_payment:${createdWebhookEvent?.id ?? parsed.transactionId}`,
            kind: 'bank_payment' as const,
            title: `Thanh toán ngân hàng${invoice.room?.code ? ` · P.${invoice.room.code}` : ''}`,
            description: `Đã nhận ${formatNotificationVnd(parsed.amountVnd)} cho hóa đơn ${invoice.invoiceNumber}.`,
            href: '/admin/invoices',
            createdAt: receivedAt.toISOString(),
          },
        };
      },
      { maxWait: 10_000, timeout: 20_000 },
    );

    if (result.status === 'matched' && 'notification' in result && result.notification) {
      publishAdminNotification(paymentRequest.tenantId, result.notification);
    }

    return {
      httpStatus: 200,
      body: {
        received: true,
        status: result.status,
        ...('paymentId' in result ? { paymentId: result.paymentId } : {}),
      },
    };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { httpStatus: 200, body: { received: true, status: 'duplicate' } };
    }
    throw err;
  }
}

export function createApiPayWebhookHandler(db: PrismaClient) {
  return async (req: Request, res: Response) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');

    const result = await processApiPayWebhook(db, rawBody, req.headers['apipay-signature']);
    res.status(result.httpStatus).json(result.body);
  };
}
