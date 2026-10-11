import { PrismaClient, runInTenantTransaction } from '@hkdn/database';
import type { HkdDomainEvent, VerifiedTenantContext } from '@hkdn/contracts';
export const DOMAIN_TYPES = ['ContractActivated', 'ContractTerminated', 'MeterSnapshotFrozen', 'InvoiceIssued', 'PaymentReconciled', 'TicketCreated', 'TicketStatusChanged', 'NoticePublished'] as const;
type OutboxRow = { id: string; tenant_id: string; event_type: string; payload: unknown; occurred_at: Date; publish_attempts: number; last_error: string | null };
export function decodeOutbox(row: OutboxRow): HkdDomainEvent {
  const event = row.payload as HkdDomainEvent;
  if (!event || event.id !== row.id || event.tenantId !== row.tenant_id || event.type !== row.event_type || !DOMAIN_TYPES.includes(event.type) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(event.correlationId) || new Date(event.occurredAt).getTime() !== new Date(row.occurred_at).getTime() || !event.payload || typeof event.payload !== 'object') throw new Error('Invalid outbox envelope');
  return event;
}
export class OutboxRepository {
  constructor(private readonly prisma: PrismaClient) {}
  async publishBatch(context: VerifiedTenantContext, enqueue: (event: HkdDomainEvent) => Promise<void>, now = Date.now()): Promise<void> {
    await runInTenantTransaction(this.prisma, context, async tx => {
      const started = Date.now();
      const rows = await tx.$queryRaw<OutboxRow[]>`
        SELECT id, tenant_id, event_type, payload, occurred_at, publish_attempts, last_error
        FROM outbox_events WHERE tenant_id = ${context.tenantId}::uuid
          AND published_at IS NULL AND failed_at IS NULL
        ORDER BY occurred_at, id LIMIT 10 FOR UPDATE SKIP LOCKED
      `;
      for (const row of rows) {
        // Bound time spent holding locks within the helper's default 5s transaction.
        if (Date.now() - started >= 2500) break;
        if (row.last_error) {
          try { if (JSON.parse(row.last_error).retryAt > now) continue; } catch { /* Older diagnostic text has no retry timestamp. */ }
        }
        try {
          await enqueue(decodeOutbox(row));
          await tx.$executeRaw`UPDATE outbox_events SET published_at = now(), publish_attempts = publish_attempts + 1, last_error = NULL WHERE id = ${row.id}::uuid AND tenant_id = ${context.tenantId}::uuid`;
        } catch (error) {
          // Diagnostic categories only; provider/Redis error text can contain credentials.
          const attempts = row.publish_attempts + 1;
          const diagnostic = JSON.stringify({ code: error instanceof Error && error.message === 'Invalid outbox envelope' ? 'invalid-envelope' : 'publish-unavailable', retryAt: now + 1000 * 2 ** (attempts - 1) });
          await tx.$executeRaw`UPDATE outbox_events SET publish_attempts = ${attempts}, last_error = ${diagnostic}, failed_at = CASE WHEN ${attempts} >= 5 THEN now() ELSE NULL END WHERE id = ${row.id}::uuid AND tenant_id = ${context.tenantId}::uuid`;
        }
      }
    });
  }
}
