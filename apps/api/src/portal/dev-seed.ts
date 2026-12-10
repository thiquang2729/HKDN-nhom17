import type { PrismaClient } from '@prisma/client';
import { hashPassword } from './security.js';

const DEFAULT_PASSWORD = '123456789dev';
const DEFAULT_OWNERS = [
  { email: 'admin@hkdn.com', displayName: 'Admin HKDN', organizationName: 'HKDN' },
  { email: 'quangthi@admin.com', displayName: 'Quang Thi', organizationName: 'HKDN Living' },
  { email: 'vinhquang@admin.com', displayName: 'Vĩnh Quang', organizationName: 'HKDN Living - Vĩnh Quang' },
] as const;

/** Create the source project’s local demo owners only when their accounts are absent. */
export async function seedDevelopmentOwners(db: PrismaClient): Promise<void> {
  for (const owner of DEFAULT_OWNERS) {
    const existing = await db.user.findUnique({ where: { email: owner.email }, select: { id: true } });
    if (existing) continue;

    await db.user.create({
      data: {
        email: owner.email,
        displayName: owner.displayName,
        passwordHash: await hashPassword(DEFAULT_PASSWORD),
        status: 'active',
        emailVerifiedAt: new Date(),
        memberships: {
          create: {
            role: 'landlord',
            status: 'active',
            tenant: { create: { name: owner.organizationName, address: 'Địa chỉ chưa cập nhật' } },
          },
        },
      },
    });
  }
}
