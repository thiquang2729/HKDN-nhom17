import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { requireRequestedTenantContext } from '@hkdn/database';
import type { VerifiedTenantContext } from '@hkdn/contracts';
import type { AuthService } from '../../auth.service';
import { Problem } from '../../errors';
import { IdentityAccess, AuthenticatedIdentity, ResolveTenantContextRequest } from './identity-access';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORRELATION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

@Injectable()
export class IdentityAccessService extends IdentityAccess {
  constructor(@Inject('AUTH') private readonly auth: AuthService) {
    super();
  }

  async authenticateAccessToken(accessToken: string): Promise<AuthenticatedIdentity> {
    if (!accessToken) throw new Problem(401, 'authentication-required', 'An access token is required.');
    // Existing public auth operation verifies signature, issuer, audience, expiry,
    // canonical user status and the live refresh-session family. No new JWT path.
    const user = await this.auth.me(accessToken);
    const tenantIds: string[] = user.memberships
      .filter((membership: { status: string }) => membership.status === 'active')
      .map((membership: { tenantId: string }) => membership.tenantId);
    return Object.freeze({ userId: user.id, tenantIds: Object.freeze([...new Set(tenantIds)]) });
  }

  async resolveTenantContext(request: ResolveTenantContextRequest): Promise<VerifiedTenantContext> {
    const { requestedTenantId } = request;
    if (!requestedTenantId || !UUID_PATTERN.test(requestedTenantId)) {
      throw new Problem(400, 'invalid-tenant-context', 'A valid X-Tenant-Id is required.');
    }
    // Reauthenticate each resolution. A previously returned identity/context is
    // not accepted as authority for a later request or a long-lived connection.
    const identity = await this.authenticateAccessToken(request.accessToken);
    if (!identity.tenantIds.includes(requestedTenantId)) {
      throw new Problem(403, 'tenant-access-denied', 'Requested tenant is not authorized.');
    }
    const correlationId = request.correlationId && CORRELATION_PATTERN.test(request.correlationId)
      ? request.correlationId : randomUUID();
    const verified = requireRequestedTenantContext(requestedTenantId, {
      userId: identity.userId, tenantId: requestedTenantId, correlationId, permissionCodes: [],
    });

    // The existing auth process uses pg, not Prisma. Preserve its transaction
    // boundary with the same parameterized transaction-local RLS setting as
    // runInTenantTransaction; only Identity-owned tables are read here.
    return this.auth.db.transaction(async tx => {
      await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [verified.tenantId]);
      const membership = await tx.query(`
        SELECT m.role_id AS "roleId"
        FROM public.tenant_memberships m
        JOIN public.users u ON u.id = m.user_id
        JOIN public.tenants t ON t.id = m.tenant_id
        WHERE m.user_id = $1 AND m.tenant_id = $2 AND m.status = 'active'
          AND u.status = 'active' AND t.status IN ('trial', 'active')
          AND (u.email_verified_at IS NOT NULL OR u.phone_verified_at IS NOT NULL)
      `, [verified.userId, verified.tenantId]);
      if (!membership.rows.length) {
        throw new Problem(403, 'tenant-access-denied', 'Requested tenant is not authorized.');
      }
      const permissions = await tx.query(`
        SELECT DISTINCT permission_code AS "permissionCode"
        FROM public.role_permissions WHERE role_id = $1 ORDER BY permission_code
      `, [membership.rows[0].roleId]);
      const permissionCodes: string[] = permissions.rows.map(row => row.permissionCode);
      if (request.requiredPermissionCodes?.some(code => !permissionCodes.includes(code))) {
        throw new Problem(403, 'permission-denied', 'Required permission is not granted.');
      }
      return Object.freeze({ ...verified, permissionCodes: Object.freeze(permissionCodes) });
    });
  }
}
