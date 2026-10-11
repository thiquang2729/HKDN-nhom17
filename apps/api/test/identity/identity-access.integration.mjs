import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { fixture } from '../../../../tests/helpers.mjs';
import { hashPassword } from '../../dist/src/crypto.js';
import { IdentityAccess } from '../../dist/src/modules/identity/index.js';

let f, identity, userId, tenantId, roleId, login;
const password = 'InterfaceSafePassword2026!';

before(async () => {
  f = await fixture(0, async db => {
    // Match the authoritative Identity table omitted by the older auth subset fixture.
    await db.query(`CREATE TABLE public.role_permissions (
      role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
      permission_code text NOT NULL, PRIMARY KEY (role_id, permission_code)
    )`);
  });
  await f.db.query('GRANT SELECT ON public.role_permissions TO hkdn_fixture_app');
  identity = f.app.get(IdentityAccess);
});
after(async () => { if (f) await f.close(); });
beforeEach(async () => {
  userId = randomUUID(); tenantId = randomUUID(); roleId = randomUUID();
  const email = `${userId}@example.test`;
  await f.db.query(`INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at)
    VALUES ($1,$2,'Interface User',$3,'active',now())`, [userId, email, await hashPassword(password)]);
  await f.db.query(`INSERT INTO public.tenants(id,code,legal_name,display_name)
    VALUES ($1,$2,'Interface Tenant','Interface Tenant')`, [tenantId, tenantId]);
  await f.db.query("INSERT INTO public.roles(id,code,name) VALUES ($1,$2,'Test Role')", [roleId, roleId]);
  await f.db.query("INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status) VALUES ($1,$2,$3,'active')", [tenantId, userId, roleId]);
  await f.db.query("INSERT INTO public.role_permissions(role_id,permission_code) VALUES ($1,'billing.invoice.read')", [roleId]);
  login = await f.auth.login(email, password, userId);
});

const resolve = (overrides = {}) => identity.resolveTenantContext({
  accessToken: login.access, requestedTenantId: tenantId, correlationId: 'http-request-42', ...overrides,
});

test('runtime exports live auth with verified RLS context and current permissions', async () => {
  assert.deepEqual(await identity.authenticateAccessToken(login.access), { userId, tenantIds: [tenantId] });
  assert.deepEqual(await resolve({ requiredPermissionCodes: ['billing.invoice.read'] }), {
    userId, tenantId, correlationId: 'http-request-42', permissionCodes: ['billing.invoice.read'],
  });
  const role = (await f.restrictedDb.query('SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];
  assert.deepEqual(role, { rolsuper: false, rolbypassrls: false });
  assert.deepEqual((await f.restrictedDb.query('SELECT id FROM public.tenant_memberships')).rows, []);
  assert.ok(!(await f.restrictedDb.query("SELECT current_setting('app.current_tenant_id',true) AS id")).rows[0].id);
  assert.ok(!(await f.restrictedDb.query("SELECT current_setting('app.current_user_id',true) AS id")).rows[0].id);
});

test('foreign tenant and missing permissions deny without weakening RLS', async () => {
  await assert.rejects(resolve({ requestedTenantId: randomUUID() }), e => e.status === 403 && e.code === 'tenant-access-denied');
  await assert.rejects(resolve({ requiredPermissionCodes: ['billing.invoice.issue'] }), e => e.status === 403 && e.code === 'permission-denied');
  assert.deepEqual((await f.restrictedDb.query('SELECT id FROM public.tenant_memberships')).rows, []);
  await f.db.query('DELETE FROM public.role_permissions WHERE role_id=$1', [roleId]);
  assert.deepEqual((await resolve()).permissionCodes, []);
});

test('membership revocation and suspended tenant are reflected in the next resolution', async () => {
  await resolve();
  await f.db.query("UPDATE public.tenant_memberships SET status='revoked' WHERE user_id=$1", [userId]);
  await assert.rejects(resolve(), e => e.status === 403);
  await f.db.query("UPDATE public.tenant_memberships SET status='active' WHERE user_id=$1", [userId]);
  await f.db.query("UPDATE public.tenants SET status='suspended' WHERE id=$1", [tenantId]);
  await assert.rejects(resolve(), e => e.status === 403);
});

test('unverified contact cannot receive a tenant context even with an active membership', async () => {
  await f.db.query('UPDATE public.users SET email_verified_at=NULL WHERE id=$1', [userId]);
  await assert.rejects(resolve(), e => e.status === 403);
  await f.db.query('UPDATE public.users SET phone_verified_at=now() WHERE id=$1', [userId]);
  assert.equal((await resolve()).userId, userId);
});

test('logout invalidates the public interface token rather than only JWT expiry', async () => {
  await resolve();
  await f.auth.logout(login.refresh);
  await assert.rejects(identity.authenticateAccessToken(login.access), e => e.status === 401);
  await assert.rejects(resolve(), e => e.status === 401);
});

test('expired, wrong-audience and invalid-signature JWTs fail existing auth validation', async () => {
  const original = JSON.parse(Buffer.from(login.access.split('.')[1], 'base64url').toString());
  for (const change of [{ exp: 1 }, { aud: 'other-app' }, { iss: 'other-issuer' }]) {
    const input = login.access.split('.')[0] + '.' + Buffer.from(JSON.stringify({ ...original, ...change })).toString('base64url');
    const token = input + '.' + createHmac('sha256', f.settings.JWT_SECRET).update(input).digest('base64url');
    await assert.rejects(identity.authenticateAccessToken(token), e => e.status === 401);
  }
  await assert.rejects(identity.authenticateAccessToken(login.access + 'tampered'), e => e.status === 401);
});
