import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  fail,
  iso,
  permissions,
  type PortalContextHelpers,
  type Tx,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { assertAvailableFile } from '../files/index.js';
import { buildInvoiceEtag } from '../billing/billing.domain.js';
import { allocatePayment } from './payments.domain.js';
import {
  recordPaymentSchema,
  resolveExcessSchema,
} from './payments.schemas.js';

export interface OutstandingDebtActor {
  role: string;
  status?: string;
}

// Public interface for Person A Settlement (A6) — accepts PrismaClient or Tx and enforces actor check (H18)
export async function getContractOutstandingDebt(
  db: Pick<Tx, 'invoice'>,
  actor: OutstandingDebtActor,
  tenantId: string,
  contractId: string,
) {
  if (
    (actor.status && actor.status !== 'active') ||
    !permissions(actor.role).includes('debts.read')
  ) {
    return fail(403, 'Bạn không có quyền truy vấn công nợ hợp đồng.');
  }

  const unpaidInvoices = await db.invoice.findMany({
    where: {
      tenantId,
      contractId,
      status: { notIn: ['void', 'draft'] },
      outstandingVnd: { gt: 0 },
    },
    select: { id: true, invoiceNumber: true, outstandingVnd: true, dueOn: true },
    orderBy: { dueOn: 'asc' },
  });
  const totalOutstandingVnd = unpaidInvoices.reduce((sum, i) => sum + Number(i.outstandingVnd), 0);
  return {
    totalOutstandingVnd,
    invoices: unpaidInvoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      outstandingVnd: Number(i.outstandingVnd),
      dueOn: iso(i.dueOn),
    })),
  };
}

export function createPaymentsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { mutate, audit } = portal;

  router.post('/me/invoices/:id/payments', async (req, res) => {
    const invoiceId = uuid.parse(req.params.id);
    const input = recordPaymentSchema.parse(req.body);
    const normalizedExternalRef = input.externalReference?.trim() || null;
    const ifMatch = req.get('if-match')?.trim();

    const data = await mutate(req, 'payments.manage', async (tx, ctx) => {
      // Idempotency check (H10 & FR.02.4.1: compare full payload; same key + different payload -> 409)
      const existingPayment = await tx.payment.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId: ctx.tenantId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (existingPayment) {
        const samePayload =
          existingPayment.invoiceId === invoiceId &&
          Number(existingPayment.amountVnd) === input.amountVnd &&
          existingPayment.channel === input.channel &&
          (existingPayment.externalReference ?? null) === normalizedExternalRef &&
          existingPayment.evidenceCode === input.evidenceCode &&
          existingPayment.reason === input.reason;
        if (!samePayload) {
          return fail(
            409,
            'Khóa idempotency đã được sử dụng cho một giao dịch khác. Vui lòng tạo yêu cầu mới.',
          );
        }
        return {
          idempotentReplay: true,
          payment: {
            id: existingPayment.id,
            invoiceId: existingPayment.invoiceId,
            channel: existingPayment.channel,
            amountVnd: Number(existingPayment.amountVnd),
            allocatedVnd: Number(existingPayment.allocatedVnd),
            excessVnd: Number(existingPayment.excessVnd),
            receivedAt: existingPayment.receivedAt.toISOString(),
            evidenceCode: existingPayment.evidenceCode,
          },
        };
      }

      if (normalizedExternalRef) {
        const duplicateRef = await tx.payment.findFirst({
          where: {
            tenantId: ctx.tenantId,
            externalReference: normalizedExternalRef,
          },
          select: { id: true },
        });
        if (duplicateRef) {
          return fail(
            409,
            `Mã giao dịch tham chiếu "${normalizedExternalRef}" đã được ghi nhận trước đó, không thể ghi thu trùng.`,
          );
        }
      }

      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, tenantId: ctx.tenantId },
        include: { room: true },
      });
      if (!invoice) return fail(404, 'Không tìm thấy hóa đơn.');
      if (invoice.status === 'void' || invoice.status === 'draft') {
        return fail(
          409,
          invoice.status === 'void'
            ? 'Hóa đơn đã bị hủy, không thể ghi nhận thanh toán.'
            : 'Hóa đơn đang ở trạng thái nháp, chưa được phép thu tiền.',
        );
      }

      const currentEtag = buildInvoiceEtag(invoice);
      if (!ifMatch || ifMatch === '*' || ifMatch !== currentEtag) {
        return fail(
          412,
          'Yêu cầu thu tiền bắt buộc có If-Match khớp phiên bản hóa đơn hiện tại. Vui lòng tải lại trước khi thu tiền.',
        );
      }
      if (invoice.version !== input.expectedVersion) {
        return fail(
          409,
          'Hóa đơn đã được cập nhật bởi thao tác khác. Vui lòng tải lại trước khi thu tiền.',
        );
      }

      const currentOutstanding = Number(invoice.outstandingVnd);
      if (currentOutstanding <= 0) {
        return fail(409, 'Hóa đơn này đã thanh toán đủ.');
      }

      const allocation = allocatePayment(currentOutstanding, input.amountVnd);
      const receivedAt = input.receivedAt ? new Date(input.receivedAt) : new Date();
      const verifiedEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['payment_evidence'],
          })
        : null;

      const payment = await tx.payment.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: invoice.id,
          idempotencyKey: input.idempotencyKey,
          channel: input.channel,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          allocatedVnd: new Prisma.Decimal(allocation.allocatedVnd),
          excessVnd: new Prisma.Decimal(allocation.excessVnd),
          receivedAt,
          reason: input.reason,
          externalReference: normalizedExternalRef,
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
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

      // Automatically record cash inflow in CashLedgerEntry
      await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: receivedAt,
          direction: 'in',
          category: 'Thu tiền hóa đơn',
          description: `Thu ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
          detail: input.reason,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: input.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản thủ công',
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          sourceInvoiceId: invoice.id,
          sourcePaymentId: payment.id,
        },
      });

      await audit(tx, ctx, 'payments.recorded', payment.id);
      return {
        idempotentReplay: false,
        payment: {
          id: payment.id,
          invoiceId: payment.invoiceId,
          channel: payment.channel,
          amountVnd: Number(payment.amountVnd),
          allocatedVnd: Number(payment.allocatedVnd),
          excessVnd: Number(payment.excessVnd),
          receivedAt: payment.receivedAt.toISOString(),
          evidenceCode: payment.evidenceCode,
        },
        invoice: {
          id: invoice.id,
          paidVnd: newPaidVnd,
          outstandingVnd: allocation.newOutstandingVnd,
          status: allocation.nextStatus,
          version: invoice.version + 1,
        },
      };
    });

    if ('invoice' in data && data.invoice) {
      res.setHeader('ETag', buildInvoiceEtag(data.invoice));
    }
    res.status(data.idempotentReplay ? 200 : 201).json({ data });
  });

  router.patch('/me/payments/:id/resolve-excess', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = resolveExcessSchema.parse(req.body);
    const data = await mutate(req, 'payments.excess.resolve', async (tx, ctx) => {
      const payment = await tx.payment.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { invoice: { include: { room: true } } },
      });
      if (!payment) return fail(404, 'Không tìm thấy khoản thanh toán.');
      if (Number(payment.excessVnd) <= 0) {
        return fail(409, 'Khoản thanh toán này không có tiền nộp dư.');
      }
      if (payment.excessResolved) {
        return fail(
          409,
          'Khoản tiền thừa này đã được xử lý trước đó và đã khóa bất biến.',
        );
      }

      const resolvedAt = new Date();
      const updated = await tx.payment.update({
        where: { id },
        data: {
          excessResolved: true,
          excessResolutionKind: input.resolutionKind,
          excessResolutionNote: input.note,
          excessResolvedAt: resolvedAt,
          excessResolvedById: ctx.user.id,
          excessResolvedByName: ctx.user.displayName,
        },
      });

      let refundLedgerEntryId: string | null = null;
      if (input.resolutionKind === 'refund') {
        const invoiceLabel = payment.invoice?.invoiceNumber ?? payment.invoiceId.slice(0, 8);
        const roomLabel = payment.invoice?.room?.code ?? '';
        const ledgerOut = await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            occurredAt: resolvedAt,
            direction: 'out',
            category: 'Hoàn tiền thừa hóa đơn',
            description: `Hoàn tiền thừa ${invoiceLabel}${roomLabel ? ` — Phòng ${roomLabel}` : ''}`.slice(
              0,
              255,
            ),
            detail: input.note,
            amountVnd: payment.excessVnd,
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel:
              payment.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản thủ công',
            evidenceCode: `HT_${payment.evidenceCode}`.slice(0, 64),
            sourceInvoiceId: payment.invoiceId,
            sourcePaymentId: payment.id,
          },
        });
        refundLedgerEntryId = ledgerOut.id;
      }

      await audit(tx, ctx, 'payments.excess.resolved', id);
      return {
        id: updated.id,
        excessVnd: Number(updated.excessVnd),
        excessResolved: updated.excessResolved,
        excessResolutionKind: updated.excessResolutionKind ?? input.resolutionKind,
        excessResolutionNote: updated.excessResolutionNote,
        excessResolvedAt: (updated.excessResolvedAt ?? resolvedAt).toISOString(),
        excessResolvedByName: updated.excessResolvedByName ?? ctx.user.displayName,
        refundLedgerEntryId,
      };
    });
    res.json({ data });
  });

  return router;
}
