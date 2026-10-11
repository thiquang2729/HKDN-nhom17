import { Injectable } from '@nestjs/common';
import type { VerifiedTenantContext } from '@hkdn/contracts';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
@Injectable()
export class WorkerAuthority {
  readonly tenantIds: readonly string[];
  constructor(tenantIds = (process.env.WORKER_TENANT_IDS ?? '').split(',').filter(Boolean)) {
    if (tenantIds.some(id => !UUID.test(id))) throw new Error('Invalid WORKER_TENANT_IDS deployment allowlist');
    this.tenantIds = Object.freeze([...new Set(tenantIds.map(id => id.toLowerCase()))]);
  }
  contextFor(tenantId: string, correlationId: string): VerifiedTenantContext {
    if (!this.tenantIds.includes(tenantId)) throw new Error('Tenant is outside worker deployment authority');
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(correlationId)) throw new Error('Invalid correlation ID');
    return { tenantId, correlationId, userId: '00000000-0000-4000-8000-000000000007', permissionCodes: ['infrastructure.outbox.publish'] };
  }
}
