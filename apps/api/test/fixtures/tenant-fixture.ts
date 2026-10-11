import { PrismaClient } from '@hkdn/database';

export type TenantFixture = {
  tenantId: string;
  facilityId: string;
  userId: string;
};

export async function seedTenantFixture(
  prisma: PrismaClient,
  suffix: string,
): Promise<TenantFixture> {
  const role = await prisma.role.upsert({
    where: { code: `rls-role-${suffix}` },
    update: {},
    create: { code: `rls-role-${suffix}`, name: 'RLS integration role' },
  });
  const user = await prisma.user.create({
    data: {
      email: `rls-${suffix}@example.test`,
      passwordHash: 'fixture-only-not-a-real-password',
      displayName: `RLS User ${suffix}`,
      status: 'active',
    },
  });
  const tenant = await prisma.tenant.create({
    data: {
      code: `rls-${suffix}`,
      legalName: `RLS Tenant ${suffix}`,
      displayName: `RLS Tenant ${suffix}`,
      status: 'active',
    },
  });
  await prisma.tenantMembership.create({
    data: { tenantId: tenant.id, userId: user.id, roleId: role.id, status: 'active' },
  });
  // SQL fixture insert intentionally exercises the authoritative physical schema;
  // normal application reads in the RLS assertions remain Prisma typed queries.
  const [facility] = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO facilities (tenant_id, code, name, address)
    VALUES (${tenant.id}::uuid, ${`FAC-${suffix}`}, ${`RLS Facility ${suffix}`}, 'Test address')
    RETURNING id
  `;

  return { tenantId: tenant.id, facilityId: facility.id, userId: user.id };
}
