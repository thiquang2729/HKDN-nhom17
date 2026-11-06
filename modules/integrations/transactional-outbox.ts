import type { HkdDomainEvent, VerifiedTenantContext } from '@hkdn/contracts';
import type { Prisma } from '@hkdn/database';
import { randomUUID } from 'node:crypto';
export function correlationFromHttp(headers: Record<string, unknown>): string {
  const value = headers['x-correlation-id'];
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value) ? value : randomUUID();
}
/** Call inside the domain state-change runInTenantTransaction callback, never a separate transaction. */
export async function appendOutbox(tx: Prisma.TransactionClient, context: VerifiedTenantContext, aggregateType: string, aggregateId: string, event: HkdDomainEvent): Promise<void> {
  if (event.tenantId !== context.tenantId || event.correlationId !== context.correlationId) throw new Error('Outbox context mismatch');
  const rows = await tx.$queryRaw<{ tenant: string }[]>`SELECT app.current_tenant_id()::text AS tenant`;
  if (rows[0]?.tenant !== context.tenantId) throw new Error('Outbox requires verified tenant transaction');
  await tx.$executeRaw`INSERT INTO outbox_events(id, tenant_id, aggregate_type, aggregate_id, event_type, payload, occurred_at) VALUES (${event.id}::uuid, ${context.tenantId}::uuid, ${aggregateType}, ${aggregateId}::uuid, ${event.type}, ${JSON.stringify(event)}::jsonb, ${new Date(event.occurredAt)})`;
}
