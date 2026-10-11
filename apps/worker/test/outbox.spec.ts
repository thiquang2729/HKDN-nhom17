import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@hkdn/database';
import { WorkerAuthority } from '../src/infrastructure/worker-authority';
import { OutboxRepository, decodeOutbox } from '../src/infrastructure/outbox.repository';
import { HandlerRegistry } from '../src/infrastructure/handler-registry';
import { RETRY_POLICY, redisConnection } from '../src/infrastructure/queue-config';
import { InfrastructureService } from '../src/infrastructure/infrastructure.service';
import type { Queue } from 'bullmq';

const tenantId = randomUUID();
const context = new WorkerAuthority([tenantId]).contextFor(tenantId, 'http-42');
const event = { id: randomUUID(), tenantId, type: 'NoticePublished' as const, occurredAt: new Date().toISOString(), correlationId: 'http-42', payload: { noticeId: randomUUID(), facilityId: randomUUID(), title: 'notice', publishedAt: new Date().toISOString() } };
const row = { id: event.id, tenant_id: tenantId, event_type: event.type, occurred_at: new Date(event.occurredAt), payload: event, publish_attempts: 0, last_error: null as string | null };
function repository(rows = [row]) {
  const tx = { $executeRaw: jest.fn().mockResolvedValue(1), $queryRaw: jest.fn().mockResolvedValue(rows) };
  const prisma = { $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => callback(tx)) } as unknown as PrismaClient;
  return { repository: new OutboxRepository(prisma), tx };
}
describe('worker outbox infrastructure', () => {
  it('has no implicit tenant authority and rejects deployment typos', () => {
    expect(new WorkerAuthority([]).tenantIds).toEqual([]);
    expect(() => new WorkerAuthority(['invalid'])).toThrow('allowlist');
    expect(() => new WorkerAuthority([]).contextFor(tenantId, 'http-42')).toThrow('authority');
  });
  it('sets transaction-local tenant before locked unpublished reads and propagates envelope', async () => {
    const { repository: outbox, tx } = repository(); const enqueue = jest.fn().mockResolvedValue(undefined);
    await outbox.publishBatch(context, enqueue);
    expect(tx.$executeRaw.mock.calls[0][0].join('?')).toContain("set_config('app.current_tenant_id'");
    const sql = tx.$queryRaw.mock.calls[0][0].join('?');
    expect(sql).toContain('published_at IS NULL AND failed_at IS NULL');
    expect(sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(enqueue).toHaveBeenCalledWith(event);
    expect(tx.$executeRaw.mock.calls[1][0].join('?')).toContain('published_at = now()');
  });
  it('records bounded exponential retry without publishing when enqueue fails', async () => {
    const { repository: outbox, tx } = repository();
    await outbox.publishBatch(context, async () => { throw new Error('password=secret'); }, 1000);
    const update = tx.$executeRaw.mock.calls[1];
    expect(update[1]).toBe(1);
    expect(JSON.parse(update[2])).toEqual({ code: 'publish-unavailable', retryAt: 2000 });
    expect(JSON.stringify(update)).not.toContain('password=secret');
  });
  it('skips backoff window and marks terminal state after fifth failure', async () => {
    const backingOff = repository([{ ...row, last_error: JSON.stringify({ retryAt: 2000 }) }]);
    const enqueue = jest.fn().mockRejectedValue(new Error('unavailable'));
    await backingOff.repository.publishBatch(context, enqueue, 1000); expect(enqueue).not.toHaveBeenCalled();
    const terminal = repository([{ ...row, publish_attempts: 4 }]);
    await terminal.repository.publishBatch(context, enqueue, 3000);
    expect(terminal.tx.$executeRaw.mock.calls[1][1]).toBe(5);
    expect(terminal.tx.$executeRaw.mock.calls[1][0].join('?')).toContain('THEN now()');
  });
  it('rejects corrupt correlation/tenant/type rather than trusting Redis payload', () => {
    expect(() => decodeOutbox({ ...row, payload: { ...event, tenantId: randomUUID() } })).toThrow('envelope');
    expect(() => decodeOutbox({ ...row, payload: { ...event, correlationId: 'unsafe\n' } })).toThrow('envelope');
  });
  it('uses retained deterministic jobs and fail-closed handler registration', () => {
    expect(RETRY_POLICY).toMatchObject({ attempts: 5, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: false });
    expect(redisConnection('rediss://localhost:6380/2')).toMatchObject({ port: 6380, db: 2, tls: {} });
    const registry = new HandlerRegistry(); expect(() => registry.consumers('NoticePublished')).toThrow('consumer');
    registry.register('NoticePublished', 'notification', async () => undefined);
    expect(registry.consumers('NoticePublished')).toHaveLength(1);
    expect(() => registry.register('NoticePublished', 'notification', async () => undefined)).toThrow('already');
  });
  it('refuses runtime database roles that bypass RLS before enabling polling', async () => {
    const poll = { upsertJobScheduler: jest.fn() };
    const service = new InfrastructureService(poll as unknown as Queue, poll as unknown as Queue, poll as unknown as Queue, poll as unknown as Queue, poll as unknown as Queue, new WorkerAuthority([tenantId]), new HandlerRegistry());
    const prisma = { $queryRaw: jest.fn().mockResolvedValue([{ rolsuper: true, rolbypassrls: false }]) };
    Object.defineProperty(service, 'prisma', { value: prisma });
    await expect(service.onModuleInit()).rejects.toThrow('must not bypass RLS');
    expect(poll.upsertJobScheduler).not.toHaveBeenCalled();
    prisma.$queryRaw.mockResolvedValue([{ rolsuper: false, rolbypassrls: false }]);
    poll.upsertJobScheduler.mockResolvedValue(undefined);
    await service.onModuleInit();
    expect(poll.upsertJobScheduler.mock.calls[0][2].opts.removeOnComplete).toEqual({ count: 100 });
  });
  it('reconciles failed jobs beyond the first page without exporting sensitive error text', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({ id: String(index), attemptsMade: 5, opts: { attempts: 5 }, data: { tenantId, correlationId: 'http-42' }, failedReason: 'private-secret' }));
    const source = { name: 'events', getFailed: jest.fn().mockImplementation(async (start: number) => start === 0 ? firstPage : [{ ...firstPage[0], id: '100' }]) };
    // Return an empty third page to make pagination finite.
    source.getFailed.mockImplementation(async (start: number) => start === 0 ? firstPage : start === 100 ? [{ ...firstPage[0], id: '100' }] : []);
    const empty = { getFailed: jest.fn().mockResolvedValue([]) };
    const dlq = { add: jest.fn().mockResolvedValue(undefined) };
    const service = new InfrastructureService(empty as unknown as Queue, source as unknown as Queue, empty as unknown as Queue, empty as unknown as Queue, dlq as unknown as Queue, new WorkerAuthority([tenantId]), new HandlerRegistry());
    await service.reconcileDeadLetters();
    expect(dlq.add).toHaveBeenCalledTimes(101);
    expect(JSON.stringify(dlq.add.mock.calls)).not.toContain('private-secret');
  });
});
