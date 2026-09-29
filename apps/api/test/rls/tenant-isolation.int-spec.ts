import {
  PrismaClient,
  requireRequestedTenantContext,
  runInTenantTransaction,
  TenantContextError,
} from '@hkdn/database';
import { createApplicationPrisma, createFixturePrisma } from '../fixtures/database';
import { seedTenantFixture, TenantFixture } from '../fixtures/tenant-fixture';

describe('PostgreSQL tenant isolation', () => {
  let admin: PrismaClient;
  let application: PrismaClient;
  let tenantA: TenantFixture;
  let tenantB: TenantFixture;

  beforeAll(async () => {
    admin = createFixturePrisma();
    application = createApplicationPrisma();
    await admin.$connect();
    await application.$connect();
    const suffix = Date.now().toString(36);
    tenantA = await seedTenantFixture(admin, `a-${suffix}`);
    tenantB = await seedTenantFixture(admin, `b-${suffix}`);
  });

  afterAll(async () => {
    await application?.$disconnect();
    await admin?.$disconnect();
  });

  const contextFor = (tenant: TenantFixture) => ({
    userId: tenant.userId,
    tenantId: tenant.tenantId,
    permissionCodes: [],
    correlationId: crypto.randomUUID(),
  });

  it('shows Tenant A only its own tenant-owned rows', async () => {
    const facilities = await runInTenantTransaction(application, contextFor(tenantA), (tx) =>
      tx.facility.findMany({ orderBy: { id: 'asc' } }),
    );

    expect(facilities.map((facility) => facility.id)).toContain(tenantA.facilityId);
    expect(facilities.map((facility) => facility.id)).not.toContain(tenantB.facilityId);
    expect(facilities.every((facility) => facility.tenantId === tenantA.tenantId)).toBe(true);
  });

  it('returns no tenant rows without a transaction-local tenant context', async () => {
    const facilities = await application.facility.findMany();
    expect(facilities).toEqual([]);
  });

  it('rejects an unauthorized X-Tenant-Id before a database callback can run', () => {
    let databaseCallbackReached = false;
    expect(() => {
      requireRequestedTenantContext(tenantB.tenantId, contextFor(tenantA));
      databaseCallbackReached = true;
    }).toThrow(TenantContextError);
    expect(databaseCallbackReached).toBe(false);
  });
});
