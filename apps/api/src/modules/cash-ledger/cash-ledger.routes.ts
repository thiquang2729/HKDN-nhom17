import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  buildCashLedgerSummary,
  buildMonthlyCashFlowSeries,
  buildOffsettingEntrySpec,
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
  evidenceDataUrl: string | null;
  sourceInvoiceId: string | null;
  sourcePaymentId: string | null;
  sourceTicketId: string | null;
  createdAt: Date;
}

function serializeCashLedgerEntry(entry: CashLedgerRow) {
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
    evidenceFileName: entry.evidenceFileName,
    evidencePreviewUrl: entry.evidenceDataUrl,
    sourceInvoiceId: entry.sourceInvoiceId,
    sourcePaymentId: entry.sourcePaymentId,
    sourceTicketId: entry.sourceTicketId,
    createdAt: entry.createdAt.toISOString(),
  };
}

function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function createCashLedgerRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  // Per-router idempotency cache for manual entries and offsetting adjustments
  const idempotencyCache = new Map<
    string,
    { fingerprint: string; responseData: Record<string, unknown> }
  >();

  // GET /me/cash-ledger (Admin-only, FR.09.4.1 & docs/ROLES.md)
  router.get('/me/cash-ledger', async (req, res) => {
    const ctx = await context(req, 'ledger.manage');
    const query = listCashLedgerQuerySchema.parse(req.query);

    const allEntries = await db.cashLedgerEntry.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });

    const monthlySeries = buildMonthlyCashFlowSeries(
      allEntries.map((e) => ({
        occurredAt: e.occurredAt,
        direction: e.direction,
        amountVnd: Number(e.amountVnd),
      })),
    );

    const normalizedDirection =
      query.direction && query.direction !== 'all'
        ? normalizeDirection(query.direction)
        : null;
    const fromTime = query.from ? new Date(`${query.from}T00:00:00.000Z`).getTime() : null;
    const toTime = query.to ? new Date(`${query.to}T23:59:59.999Z`).getTime() : null;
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

    const serializedEntries = filtered.map(serializeCashLedgerEntry);
    const summary = buildCashLedgerSummary(serializedEntries);

    res.json({
      data: {
        summary,
        monthlySeries,
        entries: serializedEntries,
      },
    });
  });

  // POST /me/cash-ledger (Admin-only, append-only manual entry, supports Idempotency-Key)
  router.post('/me/cash-ledger', async (req, res) => {
    const input = createCashEntrySchema.parse(req.body);
    const idempotencyKey = req.get('idempotency-key')?.trim();
    const direction = normalizeDirection(input.direction);
    const fingerprint = hashPayload({
      op: 'create',
      direction,
      category: input.category,
      description: input.description,
      detail: input.detail ?? null,
      amountVnd: input.amountVnd,
      occurredAt: input.occurredAt ?? null,
      channelLabel: input.channelLabel ?? 'Sổ quỹ nội bộ',
      evidenceCode: input.evidenceCode,
    });

    const result = await mutate(req, 'ledger.manage', async (tx, ctx) => {
      const cacheKey = idempotencyKey ? `${ctx.tenantId}:create:${idempotencyKey}` : null;
      if (cacheKey) {
        const cached = idempotencyCache.get(cacheKey);
        if (cached) {
          if (cached.fingerprint !== fingerprint) {
            return fail(409, 'Idempotency-Key đã được dùng cho một bút toán sổ quỹ khác.');
          }
          return {
            idempotentReplay: true,
            data: { ...cached.responseData, idempotentReplay: true },
          };
        }
      }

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
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
        },
      });

      await audit(tx, ctx, 'ledger.entry.created', entry.id);

      const serialized = serializeCashLedgerEntry(entry);
      if (cacheKey) {
        idempotencyCache.set(cacheKey, {
          fingerprint,
          responseData: serialized,
        });
      }

      return {
        idempotentReplay: false,
        data: { ...serialized, idempotentReplay: false },
      };
    });

    res.status(result.idempotentReplay ? 200 : 201).json({ data: result.data });
  });

  // POST /me/cash-ledger/:id/adjust (Admin-only, append-only offsetting entry per FR.09.4.1)
  router.post('/me/cash-ledger/:id/adjust', async (req, res) => {
    const originalId = uuid.parse(req.params.id);
    const input = adjustCashEntrySchema.parse(req.body);
    const idempotencyKey = req.get('idempotency-key')?.trim();
    const fingerprint = hashPayload({
      op: 'adjust',
      originalId,
      amountVnd: input.amountVnd ?? null,
      reason: input.reason,
      occurredAt: input.occurredAt ?? null,
      channelLabel: input.channelLabel ?? null,
      evidenceCode: input.evidenceCode ?? null,
    });

    const result = await mutate(req, 'ledger.manage', async (tx, ctx) => {
      const cacheKey = idempotencyKey
        ? `${ctx.tenantId}:adjust:${originalId}:${idempotencyKey}`
        : null;
      if (cacheKey) {
        const cached = idempotencyCache.get(cacheKey);
        if (cached) {
          if (cached.fingerprint !== fingerprint) {
            return fail(409, 'Idempotency-Key đã được dùng cho một yêu cầu bù trừ khác.');
          }
          return {
            idempotentReplay: true,
            data: { ...cached.responseData, idempotentReplay: true },
          };
        }
      }

      const original = await tx.cashLedgerEntry.findFirst({
        where: { id: originalId, tenantId: ctx.tenantId },
      });
      if (!original) {
        return fail(404, 'Không tìm thấy bút toán sổ quỹ gốc để bù trừ.');
      }

      const built = buildOffsettingEntrySpec(
        {
          id: original.id,
          direction: original.direction,
          amountVnd: Number(original.amountVnd),
          description: original.description,
          evidenceCode: original.evidenceCode,
          channelLabel: original.channelLabel,
        },
        input,
      );
      if (!built.ok) {
        return fail(422, built.error);
      }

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
          evidenceFileName: input.evidenceFileName ?? null,
          evidenceDataUrl: input.evidenceDataUrl ?? null,
        },
      });

      await audit(tx, ctx, 'ledger.entry.adjusted', entry.id);

      const responseData = {
        ...serializeCashLedgerEntry(entry),
        adjustedFromId: original.id,
      };
      if (cacheKey) {
        idempotencyCache.set(cacheKey, {
          fingerprint,
          responseData,
        });
      }

      return {
        idempotentReplay: false,
        data: { ...responseData, idempotentReplay: false },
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
