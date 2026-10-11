import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';

@Module({
  imports: [HealthModule, InfrastructureModule],
  controllers: [],
  providers: [],
})
export class WorkerModule {}
