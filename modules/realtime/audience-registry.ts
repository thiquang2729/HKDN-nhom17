import { Injectable } from '@nestjs/common';
import type { RealtimeEvent, RealtimeEventType, VerifiedTenantContext } from '@hkdn/contracts';
export type RealtimeSubscription = { type: RealtimeEventType; resourceId: string };
/** Implemented by event/resource owners through public application authorization APIs. */
export interface RealtimeAudienceResolver {
  subscriptions(context: VerifiedTenantContext): Promise<readonly RealtimeSubscription[]>;
  canReceive(context: VerifiedTenantContext, event: RealtimeEvent): Promise<boolean>;
}
@Injectable()
export class RealtimeAudienceRegistry {
  private readonly resolvers = new Set<RealtimeAudienceResolver>();
  register(resolver: RealtimeAudienceResolver): () => void { this.resolvers.add(resolver); return () => { this.resolvers.delete(resolver); }; }
  async subscriptions(context: VerifiedTenantContext): Promise<readonly RealtimeSubscription[]> {
    const scopes = await Promise.all([...this.resolvers].map(resolver => resolver.subscriptions(context)));
    return scopes.flat();
  }
  async canReceive(context: VerifiedTenantContext, event: RealtimeEvent): Promise<boolean> {
    if (context.tenantId !== event.tenantId) return false;
    for (const resolver of this.resolvers) {
      const scopes = await resolver.subscriptions(context);
      if (scopes.some(scope => scope.type === event.type && scope.resourceId === event.resourceId) && await resolver.canReceive(context, event)) return true;
    }
    return false; // Explicit user-approved foundation: no owner resolver means no data delivery.
  }
}
