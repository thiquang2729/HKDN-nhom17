import { PrismaClient } from '@hkdn/database';

export function requireTestDatabaseUrl(name: 'TEST_DATABASE_URL' | 'TEST_DATABASE_ADMIN_URL'): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required for database integration tests`);
  }
  return value;
}

export function createApplicationPrisma(): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: requireTestDatabaseUrl('TEST_DATABASE_URL') } },
  });
}

/** The admin connection is only for migration/fixture setup; never use it in an RLS assertion. */
export function createFixturePrisma(): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: requireTestDatabaseUrl('TEST_DATABASE_ADMIN_URL') } },
  });
}
