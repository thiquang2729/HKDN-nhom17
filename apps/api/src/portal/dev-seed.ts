import type { PrismaClient } from '@prisma/client';
import { hashPassword } from './security.js';

/**
 * Optionally create an initial admin account from environment variables
 * (`SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD`) when absent.
 * Never hardcode credentials in source code.
 */
export async function seedDevelopmentOwners(db: PrismaClient): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    return;
  }

  const displayName = process.env.SEED_ADMIN_NAME?.trim() || 'Admin HKDN';
  const organizationName = process.env.SEED_ORG_NAME?.trim() || 'HKDN';

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) return;

  await db.user.create({
    data: {
      email,
      displayName,
      passwordHash: await hashPassword(password),
      status: 'active',
      emailVerifiedAt: new Date(),
      memberships: {
        create: {
          role: 'landlord',
          status: 'active',
          tenant: {
            create: {
              name: organizationName,
              address: 'Địa chỉ chưa cập nhật',
            },
          },
        },
      },
    },
  });
}
