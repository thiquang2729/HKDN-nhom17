import { Prisma, type FileObject } from '@prisma/client';
import { Router } from 'express';
import { fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  assertAvailableFile,
  signFileUrl,
  signFileUrlMap,
} from '../files/index.js';
import {
  buildCashLedgerSummary,
  buildMonthlyCashFlowSeries,
  buildOffsettingEntrySpec,
  canAdjustLedgerEntry,
  deriveSourceKind,
  normalizeDirection,
} from './cash-ledger.domain.js';
import {
  adjustCashEntrySchema,
  createCashEntrySchema,
  listCashLedgerQuerySchema,
} from './cash-ledger.schemas.js';

interface CashLedgerRow {
  id: string;
  occurredAt: Date;
  direction: string;
  category: string;
  description: string;
  detail: string | null;
  amountVnd: Prisma.Decimal | number;
  actorName: string;
  channelLabel: string;
  evidenceCode: string;
  evidenceFileName: string | null;
  evidenceFileId?: string | null;
  evidenceFile?: Pick<FileObject, 'id' | 'objectKey' | 'status'> | null;
  sourceInvoiceId: string | null;
  sourcePaymentId: string | null;
  sourceTicketId: string | null;
  adjustedFromId?: string | null;
  idempotencyKey?: string | null;
  createdAt: Date;
}

function serializeCashLedgerEntry(
  entry: CashLedgerRow,
  adjustedTotalVnd = 0,
  evidencePreviewUrl: string | null = null,
) {
  const eligibility = canAdjustLedgerEntry(
    {
      amountVnd: Number(entry.amountVnd),
      adjustedFromId: entry.adjustedFromId ?? null,
      sourcePaymentId: entry.sourcePaymentId,
      sourceInvoiceId: entry.sourceInvoiceId,
      sourceTicketId: entry.sourceTicketId,
      category: entry.category,
    },
    adjustedTotalVnd,
  );

  return {
    id: entry.id,
    occurredAt: entry.occurredAt.toISOString(),
    direction: entry.direction === 'in' ? ('in' as const) : ('out' as const),
    category: entry.category,
    sourceKind: deriveSourceKind(entry),
    description: entry.description,
    detail: entry.detail,
    amountVnd: Number(entry.amountVnd),
    actorName: entry.actorName,
    channelLabel: entry.channelLabel,
    evidenceCode: entry.evidenceCode,
    evidenceFileId: entry.evidenceFileId ?? null,
    evidenceFileName: entry.evidenceFileName,
    evidencePreviewUrl,
    sourceInvoiceId: entry.sourceInvoiceId,
    sourcePaymentId: entry.sourcePaymentId,
    sourceTicketId: entry.sourceTicketId,
    adjustedFromId: entry.adjustedFromId ?? null,
    adjustedTotalVnd,
    remainingAdjustableVnd: eligibility.remainingAdjustableVnd,
    canAdjust: eligibility.ok,
    createdAt: entry.createdAt.toISOString(),
  };
}

export function createCashLedgerRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // GET /me/cash-ledger (Admin-only, FR.09.4.1 & docs/ROLES.md)
  router.get('/me/cash-ledger', async (req, res) => {
    const ctx = await context(req, 'ledger.manage');
    const query = listCashLedgerQuerySchema.parse(req.query);

    const allEntries = await db.cashLedgerEntry.findMany({
      where: { tenantId: ctx.tenantId },
      include: { evidenceFile: true },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });

    const adjustedByOriginal = new Map<string, number>();
    for (const entry of allEntries) {
      if (entry.adjustedFromId) {
        adjustedByOriginal.set(
          entry.adjustedFromId,
          (adjustedByOriginal.get(entry.adjustedFromId) ?? 0) + Number(entry.amountVnd),
        );
      }
    }

    const monthlySeries = buildMonthlyCashFlowSeries(
      allEntries.map((e) => ({
        occurredAt: e.occurredAt,
        direction: e.direction,
        amountVnd: Number(e.amountVnd),
        adjustedFromId: e.adjustedFromId,
        category: e.category,
      })),
    );

    const normalizedDirection =
      query.direction && query.direction !== 'all'
        ? normalizeDirection(query.direction)
        : null;
    const fromTime = query.from ? new Date(`${query.from}T00:00:00.000+07:00`).getTime() : null;
    const toTime = query.to ? new Date(`${query.to}T23:59:59.999+07:00`).getTime() : null;
    const searchLower = query.search?.trim().toLowerCase() || '';

    const filtered = allEntries.filter((entry) => {
      if (normalizedDirection && entry.direction !== normalizedDirection) return false;
      const sourceKind = deriveSourceKind(entry);
      if (query.source && query.source !== 'all' && sourceKind !== query.source) return false;
      const t = entry.occurredAt.getTime();
      if (fromTime !== null && t < fromTime) return false;
      if (toTime !== null && t > toTime) return false;
      if (searchLower) {
        const hay = [
          entry.description,
          entry.detail ?? '',
          entry.category,
          entry.evidenceCode,
          entry.actorName,
          entry.channelLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const originalById = new Map(allEntries.map(entry => [entry.id, entry]));
    const sources = filtered.map(entry => originalById.get(entry.adjustedFromId ?? '') ?? entry);
    const ids = (values: Array<string | null | undefined>) =>
      [...new Set(values.filter((value): value is string => Boolean(value)))];
    const reference = (entry: CashLedgerRow, prefixes: string[]) => {
      const key = entry.idempotencyKey ?? '';
      const prefix = prefixes.find(value => key.startsWith(value + ':'));
      return prefix ? key.slice(prefix.length + 1) : null;
    };
    const reservationId = (entry: CashLedgerRow) => reference(entry, ['reservation', 'reservation-refund']);
    const contractId = (entry: CashLedgerRow) => reference(entry, ['settlement', 'settlement-deposit']);
    const invoiceIds = ids(sources.map(entry => entry.sourceInvoiceId));
    const ticketIds = ids(sources.map(entry => entry.sourceTicketId));
    const reservationIds = ids(sources.map(reservationId));
    const contractIds = ids(sources.map(contractId));
    const select = { id: true, room: { select: { code: true } } } as const;
    const tenantId = ctx.tenantId;
    const [invoices, tickets, reservations, contracts, urlMap] = await Promise.all([
      invoiceIds.length ? db.invoice.findMany({ where: { tenantId, id: { in: invoiceIds } }, select }) : [],
      ticketIds.length ? db.ticket.findMany({ where: { tenantId, id: { in: ticketIds } }, select }) : [],
      reservationIds.length ? db.roomReservation.findMany({ where: { tenantId, id: { in: reservationIds } }, select }) : [],
      contractIds.length ? db.contract.findMany({ where: { tenantId, id: { in: contractIds } }, select }) : [],
      signFileUrlMap(filtered.map(entry => entry.evidenceFile)),
    ]);
    const roomCodes = (rows: Array<{ id: string; room: { code: string } }>) =>
      new Map(rows.map(row => [row.id, row.room.code]));
    const invoiceRooms = roomCodes(invoices);
    const ticketRooms = roomCodes(tickets);
    const reservationRooms = roomCodes(reservations);
    const contractRooms = roomCodes(contracts);
    const roomCode = (entry: CashLedgerRow) => {
      const source = originalById.get(entry.adjustedFromId ?? '') ?? entry;
      return invoiceRooms.get(source.sourceInvoiceId ?? '') ?? ticketRooms.get(source.sourceTicketId ?? '')
        ?? reservationRooms.get(reservationId(source) ?? '') ?? contractRooms.get(contractId(source) ?? '') ?? null;
    };
    const serializedEntries = filtered.map(entry => ({
      ...serializeCashLedgerEntry(
        entry,
        adjustedByOriginal.get(entry.id) ?? 0,
        entry.evidenceFileId ? (urlMap.get(entry.evidenceFileId) ?? null) : null,
      ),
      roomCode: roomCode(entry),
    }));
    const summary = buildCashLedgerSummary(serializedEntries);

    res.json({
      data: {
        summary,
        monthlySeries,
        entries: serializedEntries,
      },
    });
  });

  // POST /me/cash-ledger (Admin-only, append-only manual entry, DB-backed Idempotency-Key)
  router.post('/me/cash-ledger', async (req, res) => {
    const input = createCashEntrySchema.parse(req.body);
    const rawIdemKey = req.get('idempotency-key')?.trim();
    const scopedIdemKey = rawIdemKey ? `create:${rawIdemKey}`.slice(0, 128) : null;
    const direction = normalizeDirection(input.direction);

    const result = await mutate(req, 'ledger.manage', async (tx, ctx) => {
      if (scopedIdemKey) {
        const existing = await tx.cashLedgerEntry.findFirst({
          where: { tenantId: ctx.tenantId, idempotencyKey: scopedIdemKey },
          include: { evidenceFile: true },
        });
        if (existing) {
          const samePayload =
            existing.direction === direction &&
            Number(existing.amountVnd) === input.amountVnd &&
            existing.category === input.category &&
            existing.description === input.description &&
            existing.evidenceCode === input.evidenceCode;
          if (!samePayload) {
            return fail(409, 'Idempotency-Key đã được dùng cho một bút toán sổ quỹ khác.');
          }
          const previewUrl = await signFileUrl(existing.evidenceFile);
          return {
            idempotentReplay: true,
            data: { ...serializeCashLedgerEntry(existing, 0, previewUrl), idempotentReplay: true },
          };
        }
      }

      const verifiedEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['ledger_evidence'],
          })
        : null;

      const entry = await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
          direction,
          category: input.category,
          description: input.description,
          detail: input.detail ?? null,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: input.channelLabel ?? 'Sổ quỹ nội bộ',
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          idempotencyKey: scopedIdemKey,
        },
        include: { evidenceFile: true },
      });

      await audit(tx, ctx, 'ledger.entry.created', entry.id);
      const previewUrl = await signFileUrl(entry.evidenceFile);

      return {
        idempotentReplay: false,
        data: { ...serializeCashLedgerEntry(entry, 0, previewUrl), idempotentReplay: false },
      };
    });

    res.status(result.idempotentReplay ? 200 : 201).json({ data: result.data });
  });

  // POST /me/cash-ledger/:id/adjust (Admin-only, append-only offsetting entry per FR.09.4.1)
  router.post('/me/cash-ledger/:id/adjust', async (req, res) => {
    const originalId = uuid.parse(req.params.id);
    const input = adjustCashEntrySchema.parse(req.body);
    const rawIdemKey = req.get('idempotency-key')?.trim();
    const scopedIdemKey = rawIdemKey
      ? `adjust:${originalId}:${rawIdemKey}`.slice(0, 128)
      : null;

    const result = await mutate(req, 'ledger.manage', async (tx, ctx) => {
      if (scopedIdemKey) {
        const existing = await tx.cashLedgerEntry.findFirst({
          where: { tenantId: ctx.tenantId, idempotencyKey: scopedIdemKey },
          include: { evidenceFile: true },
        });
        if (existing) {
          const expectedAmount = input.amountVnd ?? Number(existing.amountVnd);
          const samePayload =
            existing.adjustedFromId === originalId &&
            Number(existing.amountVnd) === expectedAmount &&
            (existing.detail ?? '').endsWith(input.reason.trim());
          if (!samePayload) {
            return fail(409, 'Idempotency-Key đã được dùng cho một yêu cầu bù trừ khác.');
          }
          const previewUrl = await signFileUrl(existing.evidenceFile);
          return {
            idempotentReplay: true,
            data: {
              ...serializeCashLedgerEntry(existing, 0, previewUrl),
              adjustedFromId: originalId,
              idempotentReplay: true,
            },
          };
        }
      }

      const original = await tx.cashLedgerEntry.findFirst({
        where: { id: originalId, tenantId: ctx.tenantId },
      });
      if (!original) {
        return fail(404, 'Không tìm thấy bút toán sổ quỹ gốc để bù trừ.');
      }

      const priorAdjustments = await tx.cashLedgerEntry.findMany({
        where: { tenantId: ctx.tenantId, adjustedFromId: original.id },
        select: { amountVnd: true },
      });
      const alreadyAdjustedVnd = priorAdjustments.reduce(
        (sum, row) => sum + Number(row.amountVnd),
        0,
      );

      // Check amount cap first if user passed an explicit amount > original total (422 validation)
      if (
        input.amountVnd !== undefined &&
        alreadyAdjustedVnd === 0 &&
        input.amountVnd > Number(original.amountVnd)
      ) {
        return fail(
          422,
          `Số tiền bù trừ (${input.amountVnd.toLocaleString('vi-VN')} đ) không được vượt quá bút toán gốc (${Number(original.amountVnd).toLocaleString('vi-VN')} đ).`,
        );
      }

      const eligibility = canAdjustLedgerEntry(
        {
          amountVnd: Number(original.amountVnd),
          adjustedFromId: original.adjustedFromId ?? null,
          sourcePaymentId: original.sourcePaymentId,
          sourceInvoiceId: original.sourceInvoiceId,
          sourceTicketId: original.sourceTicketId,
          category: original.category,
        },
        alreadyAdjustedVnd,
      );
      if (!eligibility.ok) {
        return fail(409, eligibility.reason);
      }

      const built = buildOffsettingEntrySpec(
        {
          id: original.id,
          direction: original.direction,
          amountVnd: Number(original.amountVnd),
          category: original.category,
          description: original.description,
          evidenceCode: original.evidenceCode,
          channelLabel: original.channelLabel,
        },
        input,
        alreadyAdjustedVnd,
      );
      if (!built.ok) {
        return fail(422, built.error);
      }

      const verifiedEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['ledger_evidence'],
          })
        : null;

      const entry = await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
          direction: built.spec.direction,
          category: built.spec.category,
          description: built.spec.description,
          detail: built.spec.detail,
          amountVnd: new Prisma.Decimal(built.spec.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: built.spec.channelLabel,
          evidenceCode: built.spec.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          adjustedFromId: original.id,
          idempotencyKey: scopedIdemKey,
        },
        include: { evidenceFile: true },
      });

      await audit(tx, ctx, 'ledger.entry.adjusted', entry.id);
      const previewUrl = await signFileUrl(entry.evidenceFile);

      return {
        idempotentReplay: false,
        data: {
          ...serializeCashLedgerEntry(entry, 0, previewUrl),
          adjustedFromId: original.id,
          idempotentReplay: false,
        },
      };
    });

    res.status(result.idempotentReplay ? 200 : 201).json({ data: result.data });
  });

  // Explicit append-only guard: never allow direct PUT/PATCH/DELETE on cash ledger history
  const rejectMutation = async (req: Parameters<typeof context>[0]) => {
    await context(req, 'ledger.manage');
    return fail(
      405,
      'Sổ quỹ thu chi là append-only, không cho phép sửa hoặc xóa trực tiếp. Vui lòng lập bút toán bù trừ.',
    );
  };

  router.put('/me/cash-ledger/:id', async (req) => {
    await rejectMutation(req);
  });
  router.patch('/me/cash-ledger/:id', async (req) => {
    await rejectMutation(req);
  });
  router.delete('/me/cash-ledger/:id', async (req) => {
    await rejectMutation(req);
  });

  return router;
}
