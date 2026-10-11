import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { QUEUES } from './queue-config';
import { InfrastructureService } from './infrastructure.service';
import { JobEnvelope } from './handler-registry';

@Processor(QUEUES.outbox)
export class OutboxProcessor extends WorkerHost {
  constructor(private readonly infrastructure: InfrastructureService) { super(); }
  async process(): Promise<void> { await this.infrastructure.poll(); }
}
@Processor(QUEUES.events)
export class DomainEventProcessor extends WorkerHost {
  constructor(protected readonly infrastructure: InfrastructureService) { super(); }
  async process(job: Job<JobEnvelope>): Promise<void> { await this.infrastructure.execute(job.data); }
}
@Processor(QUEUES.integrations)
export class IntegrationProcessor extends DomainEventProcessor {}
@Processor(QUEUES.schedules)
export class ScheduleProcessor extends DomainEventProcessor {
  async process(job: Job<JobEnvelope>): Promise<void> {
    if (!job.data.correlationId) await job.updateData({ ...job.data, correlationId: randomUUID(), idempotencyKey: job.id! });
    await this.infrastructure.execute(job.data);
  }
}
