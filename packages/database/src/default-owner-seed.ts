import { randomBytes, randomUUID, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import type { Client } from 'pg';

const deriveKey = promisify(scrypt) as (password: string, salt: string, keyLength: number) => Promise<Buffer>;
const DEFAULT_PASSWORD = '123456789dev';
const DEFAULT_OWNERS = [
  {
    email: 'quangthi@admin.com', displayName: 'Quang Thi',
    tenantCode: 'hkdn-living', tenantName: 'HKDN Living',
  },
  {
    email: 'vinhquang@admin.com', displayName: 'Vĩnh Quang',
    tenantCode: 'hkdn-vinh-quang', tenantName: 'HKDN Living - Vĩnh Quang',
  },
] as const;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(password, salt, 64);
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

/** Seed the requested development owner credentials once per database. */
export async function seedDevelopmentOwners(client: Client): Promise<void> {
  const marker = 'dev_default_owner_seed_v1';
  const alreadySeeded = await client.query('SELECT 1 FROM schema_migrations WHERE filename=$1', [marker]);
  if (alreadySeeded.rows.length) return;

  await client.query('BEGIN');
  try {
    const landlordRole = (await client.query<{ id: string }>(
      "SELECT id FROM public.roles WHERE code='landlord'",
    )).rows[0];
    if (!landlordRole) throw new Error('Không tìm thấy vai trò Chủ nhà sau migration.');

    for (const owner of DEFAULT_OWNERS) {
      const tenant = (await client.query<{ id: string }>(`
        INSERT INTO public.tenants(code,legal_name,display_name,status)
        VALUES($1,$2,$2,'active')
        ON CONFLICT(code) DO UPDATE SET legal_name=EXCLUDED.legal_name,
          display_name=EXCLUDED.display_name,status='active'
        RETURNING id
      `, [owner.tenantCode, owner.tenantName])).rows[0];
      if (!tenant) throw new Error(`Không thể tạo tổ chức cho ${owner.displayName}.`);

      // Each development landlord gets an isolated tenant and MAIN building.
      await client.query(`
        INSERT INTO public.facilities(tenant_id,code,name,address,status)
        VALUES($1,'MAIN',$2,'Địa chỉ chưa cập nhật','active')
        ON CONFLICT(tenant_id,code) DO UPDATE SET name=EXCLUDED.name,
          status='active',updated_at=now()
      `, [tenant.id, owner.tenantName]);

      const passwordHash = await hashPassword(DEFAULT_PASSWORD);
      const inserted = await client.query<{ id: string }>(`
        INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at)
        VALUES($1,$2,$3,$4,'active',now())
        ON CONFLICT(email) DO UPDATE SET
          display_name=EXCLUDED.display_name,
          password_hash=EXCLUDED.password_hash,
          status='active',
          email_verified_at=COALESCE(public.users.email_verified_at,now())
        RETURNING id
      `, [randomUUID(), owner.email, owner.displayName, passwordHash]);

      const userId = inserted.rows[0]?.id ?? (await client.query<{ id: string }>(
        'SELECT id FROM public.users WHERE email=$1', [owner.email],
      )).rows[0]?.id;
      if (!userId) throw new Error(`Không thể tạo tài khoản mặc định ${owner.email}.`);

      await client.query(`
        INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status)
        VALUES($1,$2,$3,'active')
        ON CONFLICT(tenant_id,user_id) DO UPDATE SET role_id=EXCLUDED.role_id,status='active',updated_at=now()
      `, [tenant.id, userId, landlordRole.id]);
    }

    await client.query('INSERT INTO schema_migrations(filename) VALUES($1) ON CONFLICT(filename) DO NOTHING', [marker]);
    await client.query('COMMIT');
    console.log('Đã kiểm tra tài khoản chủ nhà mặc định cho môi trường development.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
