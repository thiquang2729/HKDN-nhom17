import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, runInTenantTransaction } from '@hkdn/database';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { QUEUES, RETRY_POLICY } from './queue-config';
import { WorkerAuthority } from './worker-authority';
import { OutboxRepository } from './outbox.repository';
import { HandlerRegistry, JobEnvelope } from './handler-registry';

@Injectable()
export class InfrastructureService implements OnModuleInit, OnModuleDestroy {
  private readonly prisma = new PrismaClient();
  private readonly outbox = new OutboxRepository(this.prisma);
  constructor(
    @InjectQueue(QUEUES.outbox) readonly pollQueue: Queue,
    @InjectQueue(QUEUES.events) readonly eventQueue: Queue,
    @InjectQueue(QUEUES.integrations) readonly integrationQueue: Queue,
    @InjectQueue(QUEUES.schedules) readonly scheduleQueue: Queue,
    @InjectQueue(QUEUES.deadLetter) readonly deadLetterQueue: Queue,
    private readonly authority: WorkerAuthority,
    private readonly handlers: HandlerRegistry,
  ) {}
  async onModuleInit(): Promise<void> {
    if (this.authority.tenantIds.length) {
      const roles = await this.prisma.$queryRaw<{ rolsuper: boolean; rolbypassrls: boolean }[]>`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
      if (!roles.length || roles[0].rolsuper || roles[0].rolbypassrls) throw new Error('Worker runtime role must not bypass RLS');
    }
    await this.pollQueue.upsertJobScheduler('transactional-outbox', { every: 1000 }, { name: 'poll', data: {}, opts: { ...RETRY_POLICY, removeOnComplete: { count: 100 }, removeOnFail: { count: 1000 } } });
  }
  async onModuleDestroy(): Promise<void> { await this.prisma.$disconnect(); }
  async poll(): Promise<void> {
    for (const tenantId of this.authority.tenantIds) {
      await this.outbox.publishBatch(this.authority.contextFor(tenantId, randomUUID()), async event => {
        const job: JobEnvelope = { tenantId, correlationId: event.correlationId, event, idempotencyKey: event.id };
        let timer: NodeJS.Timeout | undefined;
        try {
          await Promise.race([
            this.eventQueue.add(event.type, job, { ...RETRY_POLICY, jobId: event.id }),
            new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('Publish acknowledgement timeout')), 1000); }),
          ]);
        } finally { if (timer) clearTimeout(timer); }
      });
    }
    await this.reconcileDeadLetters();
  }
  /** Schedule definitions only; domain modules must register a consumer before enabling. */
  async registerRecurring(operation: 'meter.snapshot.schedule' | 'notification.reminder', tenantId: string, every: number): Promise<void> {
    this.authority.contextFor(tenantId, randomUUID()); this.handlers.consumers(operation);
    if (!Number.isSafeInteger(every) || every < 1000) throw new Error('Invalid recurrence interval');
    await this.scheduleQueue.upsertJobScheduler(`${tenantId}-${operation}`, { every }, { name: operation, data: { tenantId, operation }, opts: RETRY_POLICY });
  }
  async execute(job: JobEnvelope): Promise<void> {
    const context = this.authority.contextFor(job.tenantId, job.correlationId);
    const operation = job.event?.type ?? job.operation;
    if (!operation || !job.idempotencyKey || (job.event && (job.event.tenantId !== context.tenantId || job.event.correlationId !== job.correlationId || job.event.id !== job.idempotencyKey))) throw new Error('Invalid worker job envelope');
    for (const [consumer, handler] of this.handlers.consumers(operation)) {
      const receiptKey = `${context.tenantId}/${job.idempotencyKey}`;
      await runInTenantTransaction(this.prisma, context, async tx => {
        const receipt = await tx.$queryRaw<{ processing_status: string }[]>`
          INSERT INTO integration_receipts(tenant_id, provider_code, direction, external_id, processing_status, metadata)
          VALUES (${context.tenantId}::uuid, ${'worker.' + consumer}, 'outbound', ${receiptKey}, 'received', ${JSON.stringify({ correlationId: context.correlationId })}::jsonb)
          ON CONFLICT(provider_code, direction, external_id) DO UPDATE SET processing_status = integration_receipts.processing_status
          RETURNING processing_status
        `;
        if (receipt[0]?.processing_status === 'processed') return;
        // Handler must pass idempotencyKey to any external side effect: Redis/DB/provider are not a distributed transaction.
        await handler(job, context);
        await tx.$executeRaw`UPDATE integration_receipts SET processing_status = 'processed', processed_at = now() WHERE tenant_id = ${context.tenantId}::uuid AND provider_code = ${'worker.' + consumer} AND direction = 'outbound' AND external_id = ${receiptKey}`;
      });
    }
  }
  async reconcileDeadLetters(): Promise<void> {
    for (const queue of [this.eventQueue, this.integrationQueue, this.scheduleQueue]) {
      for (let start = 0; ; start += 100) {
        const failed = await queue.getFailed(start, start + 99);
        for (const job of failed) {
        if (job.attemptsMade < (job.opts.attempts ?? 1)) continue;
        await this.deadLetterQueue.add('terminal-failure', { sourceQueue: queue.name, sourceJobId: job.id, tenantId: job.data.tenantId, correlationId: job.data.correlationId, errorCode: 'job-failed', attempts: job.attemptsMade }, { jobId: `${queue.name}-${job.id}`, removeOnComplete: false, removeOnFail: false });
        }
        if (failed.length < 100) break;
      }
    }
  }
}
