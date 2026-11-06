import type { VerifiedTenantContext } from '@hkdn/contracts';

/** Identity only: tenant membership is not facility, room or resource authorization. */
export type AuthenticatedIdentity = Readonly<{
  userId: string;
  tenantIds: readonly string[];
}>;

export type ResolveTenantContextRequest = {
  accessToken: string;
  requestedTenantId: string | undefined;
  correlationId?: string;
  /** Permission requirements are supplied by server application code, never the client. */
  requiredPermissionCodes?: readonly string[];
};

/** Public injection token; consumers must not import Identity implementation or tables. */
export abstract class IdentityAccess {
  abstract authenticateAccessToken(accessToken: string): Promise<AuthenticatedIdentity>;
  abstract resolveTenantContext(request: ResolveTenantContextRequest): Promise<VerifiedTenantContext>;
}
