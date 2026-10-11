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

  it('discovers only the current user memberships before tenant selection without granting facilities access', async () => {
    const [role] = await application.$queryRaw<{ rolsuper: boolean; rolbypassrls: boolean }[]>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user
    `;
    expect(role).toEqual({ rolsuper: false, rolbypassrls: false });
    const [table] = await application.$queryRaw<{ relrowsecurity: boolean; relforcerowsecurity: boolean }[]>`
      SELECT relrowsecurity, relforcerowsecurity FROM pg_class
      WHERE oid = 'public.tenant_memberships'::regclass
    `;
    expect(table).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    expect(await application.tenantMembership.findMany()).toEqual([]);
    for (const tenant of [tenantA, tenantB]) {
      await application.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT set_config('app.current_user_id', ${tenant.userId}, true)`;
        const memberships = await tx.tenantMembership.findMany();
        expect(memberships).toHaveLength(1);
        expect(memberships[0].userId).toBe(tenant.userId);
        expect(memberships[0].tenantId).toBe(tenant.tenantId);
        expect(await tx.facility.findMany()).toEqual([]);
      });
      expect(await application.tenantMembership.findMany()).toEqual([]);
      // This deployment role intentionally has SELECT only. Assert denial in a
      // separate transaction; never continue issuing reads in an aborted one.
      await expect(application.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT set_config('app.current_user_id', ${tenant.userId}, true)`;
        await tx.$executeRaw`
          UPDATE public.tenant_memberships SET status = 'revoked'
          WHERE user_id = ${tenant.userId}::uuid
        `;
      })).rejects.toMatchObject({
        code: 'P2010',
        meta: { code: '42501', message: expect.stringMatching(/permission denied/i) },
      });
      await application.$transaction(async (tx) => {
        const [context] = await tx.$queryRaw<{ user_id: string | null }[]>`
          SELECT nullif(current_setting('app.current_user_id', true), '') AS user_id
        `;
        expect(context.user_id).toBeNull();
        expect(await tx.tenantMembership.findMany()).toEqual([]);
        expect(await tx.facility.findMany()).toEqual([]);
      });
    }
  });

  it('does not leak user discovery context after rollback', async () => {
    const failure = new Error('rollback identity context');
    await expect(application.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.current_user_id', ${tenantA.userId}, true)`;
      expect(await tx.tenantMembership.findMany()).toHaveLength(1);
      throw failure;
    })).rejects.toThrow(failure);
    await application.$transaction(async (tx) => {
      const [context] = await tx.$queryRaw<{ user_id: string | null }[]>`
        SELECT nullif(current_setting('app.current_user_id', true), '') AS user_id
      `;
      expect(context.user_id).toBeNull();
      expect(await tx.tenantMembership.findMany()).toEqual([]);
      expect(await tx.facility.findMany()).toEqual([]);
    });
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
