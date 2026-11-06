import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { IntegrationsModule } from './modules/integrations';
import { RealtimeModule } from './modules/realtime';

@Module({
  imports: [HealthModule, IntegrationsModule, RealtimeModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
