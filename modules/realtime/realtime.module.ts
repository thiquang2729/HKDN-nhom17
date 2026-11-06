import { Module } from '@nestjs/common';
import { ConnectionLeases } from './connection-leases';
import { RealtimeGuard } from './realtime.guard';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeAudienceRegistry } from './audience-registry';
@Module({ providers: [ConnectionLeases, RealtimeGuard, RealtimeGateway, RealtimeAudienceRegistry], exports: [RealtimeGateway, RealtimeAudienceRegistry] })
export class RealtimeModule {}
