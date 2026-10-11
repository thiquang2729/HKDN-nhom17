import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { Queue, Worker, QueueEvents } from 'bullmq';
import { OutboxRepository } from '../dist/src/infrastructure/outbox.repository.js';
import { WorkerAuthority } from '../dist/src/infrastructure/worker-authority.js';
import { InfrastructureService } from '../dist/src/infrastructure/infrastructure.service.js';
import { ScheduleProcessor } from '../dist/src/infrastructure/processors.js';
import { HandlerRegistry } from '../dist/src/infrastructure/handler-registry.js';
import { RETRY_POLICY, redisConnection } from '../dist/src/infrastructure/queue-config.js';
import { MockNotificationProvider } from '../../api/dist/src/modules/integrations/mock/mock-providers.js';
import { MockBehavior } from '../../api/dist/src/modules/integrations/mock/mock-behavior.js';
import { appendOutbox, correlationFromHttp } from '../../api/dist/src/modules/integrations/transactional-outbox.js';
import { runInTenantTransaction } from '@hkdn/database';

const tenantId = randomUUID(), foreignTenant = randomUUID();
const authority = new WorkerAuthority([tenantId, foreignTenant]);
const context = authority.contextFor(tenantId, 'http-request-42');
const prefix = `hkdn-task7-test-${randomUUID()}`;
const connection = redisConnection();
let pg, prisma, service, queue, events, dlq, worker, pollQueue, scheduleQueue;
const handlers = new HandlerRegistry();
function tagged(sql, values) { return { sql: sql.reduce((text, part, index) => text + part + (index < values.length ? `$${index + 1}` : ''), ''), values }; }
function transactionClient(client) {
  return {
    $queryRaw: async (sql, ...values) => { const query = tagged(sql, values); return (await client.query(query.sql, query.values)).rows; },
    $executeRaw: async (sql, ...values) => { const query = tagged(sql, values); return (await client.query(query.sql, query.values)).affectedRows ?? 1; },
  };
}
before(async () => {
  pg = new PGlite();
  // Infrastructure subset preserves schema columns/uniqueness/RLS; not the full migration runner.
  await pg.exec(`CREATE SCHEMA app; CREATE FUNCTION app.current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.current_tenant_id',true),'')::uuid $$;
    CREATE TABLE outbox_events(id uuid PRIMARY KEY,tenant_id uuid NOT NULL,aggregate_type text NOT NULL,aggregate_id uuid NOT NULL,event_type text NOT NULL,payload jsonb NOT NULL,occurred_at timestamptz NOT NULL,published_at timestamptz,failed_at timestamptz,publish_attempts integer NOT NULL DEFAULT 0 CHECK(publish_attempts>=0),last_error text);
    CREATE TABLE integration_receipts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,provider_code text NOT NULL,direction text NOT NULL,external_id text NOT NULL,received_at timestamptz NOT NULL DEFAULT now(),processed_at timestamptz,processing_status text NOT NULL,metadata jsonb NOT NULL DEFAULT '{}',UNIQUE(provider_code,direction,external_id));
    ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY; ALTER TABLE outbox_events FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON outbox_events USING(tenant_id=app.current_tenant_id()) WITH CHECK(tenant_id=app.current_tenant_id());
    ALTER TABLE integration_receipts ENABLE ROW LEVEL SECURITY; ALTER TABLE integration_receipts FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON integration_receipts USING(tenant_id=app.current_tenant_id()) WITH CHECK(tenant_id=app.current_tenant_id());
    CREATE ROLE task7_app NOSUPERUSER NOBYPASSRLS; GRANT USAGE ON SCHEMA public,app TO task7_app; GRANT SELECT,INSERT,UPDATE ON outbox_events,integration_receipts TO task7_app; GRANT EXECUTE ON FUNCTION app.current_tenant_id() TO task7_app;`);
  prisma = { $transaction: fn => pg.transaction(async tx => { await tx.query('SET LOCAL ROLE task7_app'); return fn(transactionClient(tx)); }), $disconnect: async () => undefined };
  prisma.$queryRaw = (sql, ...values) => prisma.$transaction(tx => tx.$queryRaw(sql, ...values));
  queue = new Queue('events', { prefix, connection }); dlq = new Queue('dead-letter', { prefix, connection });
  pollQueue = new Queue('poll', { prefix, connection }); scheduleQueue = new Queue('schedules', { prefix, connection });
  events = new QueueEvents('events', { prefix, connection }); await events.waitUntilReady();
  service = new InfrastructureService(pollQueue, queue, queue, scheduleQueue, dlq, authority, handlers);
  Object.defineProperty(service, 'prisma', { value: prisma });
});
after(async () => {
  await worker?.close(); await events?.close();
  for (const item of [queue, dlq, pollQueue, scheduleQueue]) { if (item) { await item.obliterate({ force: true }); await item.close(); } }
  await pg?.close();
});
test('HTTP correlation → transactional outbox → queue → worker; rollback replay does not duplicate side effects', async () => {
  const correlationId = 'http-request-42';
  const event = { id: randomUUID(), tenantId, correlationId: '', type: 'NoticePublished', occurredAt: new Date().toISOString(), payload: { noticeId: randomUUID(), facilityId: randomUUID(), title: 'notice', publishedAt: new Date().toISOString() } };
  // Test-only HTTP producer, not an application business endpoint.
  const server = createServer((request, response) => {
    event.correlationId = correlationFromHttp(request.headers);
    const verified = authority.contextFor(tenantId, event.correlationId);
    void runInTenantTransaction(prisma, verified, tx => appendOutbox(tx, verified, 'Notice', event.payload.noticeId, event)).then(() => { response.statusCode = 202; response.end(); }, () => { response.statusCode = 500; response.end(); });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { assert.equal((await fetch(`http://127.0.0.1:${server.address().port}`, { method: 'POST', headers: { 'X-Correlation-Id': correlationId } })).status, 202); }
  finally { await new Promise(resolve => server.close(resolve)); }
  assert.equal((await pg.query('SELECT payload FROM outbox_events WHERE id=$1', [event.id])).rows[0].payload.correlationId, correlationId);
  const envelope = { tenantId, correlationId, event, idempotencyKey: event.id };
  // Simulate Redis success followed by PostgreSQL crash/rollback before published_at.
  await queue.add(event.type, envelope, { ...RETRY_POLICY, jobId: event.id });
  const repository = new OutboxRepository(prisma);
  await repository.publishBatch(context, async value => { await queue.add(value.type, envelope, { ...RETRY_POLICY, jobId: value.id }); });
  assert.equal(await queue.getWaitingCount(), 1);
  assert.ok((await pg.query('SELECT published_at FROM outbox_events WHERE id=$1', [event.id])).rows[0].published_at);
  const calls = [];
  handlers.register('NoticePublished', 'audit-test', async (job, receivedContext) => { calls.push({ job, receivedContext }); });
  worker = new Worker('events', job => service.execute(job.data), { prefix, connection });
  const job = await queue.getJob(event.id); await job.waitUntilFinished(events, 10000);
  await service.execute(envelope); // Consumer receipt dedup survives another delivery.
  assert.equal(calls.length, 1); assert.equal(calls[0].receivedContext.correlationId, correlationId);
  assert.equal(calls[0].job.event.correlationId, correlationId);
  assert.equal((await pg.query("SELECT metadata FROM integration_receipts WHERE processing_status='processed'")).rows[0].metadata.correlationId, correlationId);
  await worker.close(); worker = undefined;
  await repository.publishBatch(context, async () => assert.fail('Published outbox should not replay'));
  // Retained completed job also deduplicates a later operational outbox replay.
  await pg.query('UPDATE outbox_events SET published_at=NULL WHERE id=$1', [event.id]);
  await repository.publishBatch(context, async value => { await queue.add(value.type, envelope, { ...RETRY_POLICY, jobId: value.id }); });
  assert.equal(await queue.getWaitingCount(), 0);
  assert.deepEqual(await prisma.$transaction(tx => tx.$queryRaw`SELECT id FROM outbox_events`), []);
  assert.throws(() => authority.contextFor(randomUUID(), 'http-42'), /authority/);
});
test('outbox reaches terminal failed_at after five enqueue failures and is no longer polled', async () => {
  const event = { id: randomUUID(), tenantId, correlationId: 'http-request-42', type: 'NoticePublished', occurredAt: new Date().toISOString(), payload: { noticeId: randomUUID(), facilityId: randomUUID(), title: 'terminal', publishedAt: new Date().toISOString() } };
  await runInTenantTransaction(prisma, context, tx => appendOutbox(tx, context, 'Notice', event.payload.noticeId, event));
  const repository = new OutboxRepository(prisma); let calls = 0;
  for (let attempt = 0; attempt < 6; attempt++) await repository.publishBatch(context, async () => { calls++; throw new Error('unavailable'); }, 100000 * (attempt + 1));
  const row = (await pg.query('SELECT publish_attempts,failed_at,published_at FROM outbox_events WHERE id=$1', [event.id])).rows[0];
  assert.equal(calls, 5); assert.equal(row.publish_attempts, 5); assert.ok(row.failed_at); assert.equal(row.published_at, null);
});
test('real BullMQ retries the mock adapter with stable correlation/idempotency key', async () => {
  const behavior = new MockBehavior(() => undefined); behavior.failNext('notification.send', 1);
  const provider = new MockNotificationProvider(behavior); const requests = [];
  handlers.register('notification.send', 'notification-test', async (job, verified) => {
    requests.push(job); await provider.send({ context: verified, idempotencyKey: job.idempotencyKey }, { channel: 'email', recipientReference: 'opaque-user', template: 'notice', parameters: {} });
  });
  worker = new Worker('events', job => service.execute(job.data), { prefix, connection });
  const id = randomUUID();
  const job = await queue.add('notification.send', { tenantId, correlationId: 'http-request-42', operation: 'notification.send', idempotencyKey: id }, { ...RETRY_POLICY, jobId: id, backoff: { type: 'exponential', delay: 20 } });
  await job.waitUntilFinished(events, 10000);
  assert.equal(requests.length, 2); assert.ok(requests.every(request => request.correlationId === 'http-request-42' && request.idempotencyKey === id));
  await worker.close(); worker = undefined;
});
test('identical consumer/idempotency keys in two authorized tenants do not collide under forced RLS', async () => {
  const calls = [];
  handlers.register('cross.tenant.idempotency', 'tenant-test', async (_job, verified) => { calls.push(verified.tenantId); });
  const key = randomUUID();
  for (const owner of [tenantId, foreignTenant]) await service.execute({ tenantId: owner, correlationId: 'http-request-42', operation: 'cross.tenant.idempotency', idempotencyKey: key });
  assert.deepEqual(calls, [tenantId, foreignTenant]);
  for (const owner of [tenantId, foreignTenant]) await service.execute({ tenantId: owner, correlationId: 'http-request-42', operation: 'cross.tenant.idempotency', idempotencyKey: key });
  assert.equal(calls.length, 2);
});
test('terminal jobs are retained and reconciled idempotently into dead letter', async () => {
  handlers.register('permanent.failure', 'failure-test', async () => { throw new Error('Sensitive details must not enter DLQ'); });
  worker = new Worker('events', job => service.execute(job.data), { prefix, connection });
  const id = randomUUID();
  const job = await queue.add('permanent.failure', { tenantId, correlationId: 'http-request-42', operation: 'permanent.failure', idempotencyKey: id }, { ...RETRY_POLICY, jobId: id, attempts: 2, backoff: { type: 'exponential', delay: 20 } });
  await assert.rejects(job.waitUntilFinished(events, 10000));
  await service.reconcileDeadLetters(); await service.reconcileDeadLetters();
  const deadLetters = await dlq.getWaiting(); assert.equal(deadLetters.length, 1);
  assert.equal(deadLetters[0].data.attempts, 2); assert.ok(!JSON.stringify(deadLetters[0].data).includes('Sensitive details'));
  assert.equal(await (await queue.getJob(id)).getState(), 'failed');
  await worker.close(); worker = undefined;
});
test('real recurring scheduler jobs preserve identity and can enter dead letter despite generated colon IDs', async () => {
  await service.onModuleInit();
  assert.ok((await pollQueue.getJobSchedulers()).some(scheduler => scheduler.name === 'poll'));
  handlers.register('meter.snapshot.schedule', 'schedule-test', async () => { throw new Error('Terminal schedule failure'); });
  const processor = new ScheduleProcessor(service);
  const scheduledEvents = new QueueEvents('schedules', { prefix, connection });
  await scheduledEvents.waitUntilReady();
  try {
    const failed = new Promise(resolve => scheduledEvents.once('failed', resolve));
    await service.registerRecurring('meter.snapshot.schedule', tenantId, 1000);
    // Make this test bounded rather than waiting the full default retry budget.
    assert.ok((await scheduleQueue.getJobSchedulers()).some(scheduler => scheduler.name === 'meter.snapshot.schedule'));
    await scheduleQueue.removeJobScheduler(`${tenantId}-meter.snapshot.schedule`);
    await scheduleQueue.upsertJobScheduler(`${tenantId}-meter.snapshot.schedule`, { every: 1000 }, { name: 'meter.snapshot.schedule', data: { tenantId, operation: 'meter.snapshot.schedule' }, opts: { ...RETRY_POLICY, attempts: 1 } });
    worker = new Worker('schedules', job => processor.process(job), { prefix, connection });
    let timer;
    let failure;
    try { failure = await Promise.race([failed, new Promise((_resolve, reject) => { timer = setTimeout(() => reject(new Error('Scheduled job did not fail')), 10000); })]); }
    finally { clearTimeout(timer); }
    await scheduleQueue.removeJobScheduler(`${tenantId}-meter.snapshot.schedule`);
    const original = await scheduleQueue.getJob(failure.jobId);
    assert.ok(original.id.includes(':')); assert.ok(original.data.correlationId); assert.equal(original.data.idempotencyKey, original.id);
    await service.reconcileDeadLetters();
    const letter = (await dlq.getWaiting()).find(job => job.data.sourceQueue === 'schedules');
    assert.equal(letter.data.sourceJobId, original.id); assert.equal(letter.data.correlationId, original.data.correlationId);
  } finally { await worker?.close(); worker = undefined; await scheduledEvents.close(); }
});
