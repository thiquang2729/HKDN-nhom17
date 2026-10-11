import { PrismaClient, Prisma } from '@prisma/client';
import { VerifiedTenantContext } from '@hkdn/contracts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class TenantContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantContextError';
  }
}

/**
 * Validates the requested header against a context already resolved from the
 * authenticated user's active membership. Controllers/guards must call this
 * before opening a database transaction.
 */
export function requireRequestedTenantContext(
  requestedTenantId: string | undefined,
  verifiedContext: VerifiedTenantContext | undefined,
): VerifiedTenantContext {
  if (!requestedTenantId || !UUID_PATTERN.test(requestedTenantId)) {
    throw new TenantContextError('A valid X-Tenant-Id is required');
  }

  if (!verifiedContext || requestedTenantId !== verifiedContext.tenantId) {
    throw new TenantContextError('Requested tenant is not authorized');
  }

  return verifiedContext;
}

/**
 * Executes a callback within a database transaction with app.current_tenant_id set.
 * Ensures PostgreSQL Row-Level Security (RLS) policies evaluate against the verified tenant.
 */
export async function runInTenantTransaction<T>(
  prisma: PrismaClient,
  context: VerifiedTenantContext,
  callback: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  if (!context || !UUID_PATTERN.test(context.tenantId)) {
    throw new TenantContextError('Tenant context is missing or invalid');
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${context.tenantId}, true)`;

    return callback(tx);
  });
}
