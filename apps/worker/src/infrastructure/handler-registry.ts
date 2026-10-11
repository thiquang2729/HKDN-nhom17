import { Injectable } from '@nestjs/common';
import type { HkdDomainEvent, VerifiedTenantContext } from '@hkdn/contracts';
export type JobEnvelope = { tenantId: string; correlationId: string; event?: HkdDomainEvent; operation?: string; idempotencyKey: string; payload?: unknown };
export type InfrastructureHandler = (job: JobEnvelope, context: VerifiedTenantContext) => Promise<void>;
@Injectable()
export class HandlerRegistry {
  private readonly handlers = new Map<string, Map<string, InfrastructureHandler>>();
  register(operation: string, consumer: string, handler: InfrastructureHandler): void {
    if (!/^[a-zA-Z0-9._-]{1,80}$/.test(consumer)) throw new Error('Invalid consumer name');
    const consumers = this.handlers.get(operation) ?? new Map();
    if (consumers.has(consumer)) throw new Error('Consumer already registered');
    consumers.set(consumer, handler); this.handlers.set(operation, consumers);
  }
  consumers(operation: string): readonly [string, InfrastructureHandler][] {
    const consumers = this.handlers.get(operation);
    if (!consumers?.size) throw new Error('No registered infrastructure consumer');
    return [...consumers];
  }
}
