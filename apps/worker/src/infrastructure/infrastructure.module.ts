import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QUEUES, redisConnection, RETRY_POLICY } from './queue-config';
import { WorkerAuthority } from './worker-authority';
import { HandlerRegistry } from './handler-registry';
import { InfrastructureService } from './infrastructure.service';
import { OutboxProcessor, DomainEventProcessor, IntegrationProcessor, ScheduleProcessor } from './processors';
@Module({
  imports: [BullModule.forRoot({ connection: redisConnection(), defaultJobOptions: RETRY_POLICY }), BullModule.registerQueue(...Object.values(QUEUES).map(name => ({ name })))],
  providers: [{ provide: WorkerAuthority, useFactory: () => new WorkerAuthority() }, HandlerRegistry, InfrastructureService, OutboxProcessor, DomainEventProcessor, IntegrationProcessor, ScheduleProcessor],
  exports: [HandlerRegistry, InfrastructureService, WorkerAuthority],
})
export class InfrastructureModule {}
