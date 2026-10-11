import { Test } from '@nestjs/testing';
import { Inject, Injectable, Module } from '@nestjs/common';
import type { Database, Queryable } from '../../src/database';
import type { AuthService } from '../../src/auth.service';
import { IdentityAccess, IdentityModule } from '../../src/modules/identity';

const userId = '11111111-1111-4111-8111-111111111111';
const tenantId = '22222222-2222-4222-8222-222222222222';
const foreignTenantId = '33333333-3333-4333-8333-333333333333';

@Injectable()
class Consumer {
  constructor(@Inject(IdentityAccess) readonly identity: IdentityAccess) {}
}

describe('public IdentityAccess', () => {
  let identity: IdentityAccess;
  let me: jest.Mock;
  let query: jest.Mock;
  let transaction: jest.Mock;
  let auth: AuthService;

  beforeEach(async () => {
    me = jest.fn().mockResolvedValue({
      id: userId,
      email: 'private@example.test',
      memberships: [
        { tenantId, status: 'active', role: 'resident' },
        { tenantId: foreignTenantId, status: 'revoked', role: 'landlord' },
      ],
    });
    query = jest.fn().mockImplementation(async (sql: string) => {
      if (sql.includes('set_config')) return { rows: [] };
      if (sql.includes('FROM public.tenant_memberships')) return { rows: [{ roleId: 'role-id' }] };
      if (sql.includes('FROM public.role_permissions')) {
        return { rows: [{ permissionCode: 'billing.invoice.read' }] };
      }
      throw new Error('Unexpected query');
    });
    transaction = jest.fn(async (callback: (tx: Queryable) => Promise<unknown>) => callback({ query }));
    const db = { transaction, query: jest.fn(), close: jest.fn() } as Database;
    auth = { me, db } as unknown as AuthService;
    const module = await Test.createTestingModule({ imports: [IdentityModule.register(auth)] }).compile();
    identity = module.get(IdentityAccess);
  });

  it('exports only canonical user ID and active tenant IDs, not private data or role authority', async () => {
    expect(await identity.authenticateAccessToken('access-token')).toEqual({ userId, tenantIds: [tenantId] });
    expect(me).toHaveBeenCalledWith('access-token');
  });

  it('rejects missing tokens and preserves existing session rejection', async () => {
    await expect(identity.authenticateAccessToken('')).rejects.toMatchObject({ status: 401 });
    expect(me).not.toHaveBeenCalled();
    const failure = Object.assign(new Error('revoked session'), { status: 401 });
    me.mockRejectedValue(failure);
    await expect(identity.authenticateAccessToken('revoked-token')).rejects.toBe(failure);
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([undefined, '', 'invalid'])('rejects malformed requested tenant %s before tenant transaction', async requestedTenantId => {
    await expect(identity.resolveTenantContext({ accessToken: 'token', requestedTenantId })).rejects.toMatchObject({ status: 400 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects a foreign or inactive membership before tenant transaction', async () => {
    await expect(identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: foreignTenantId })).rejects.toMatchObject({ status: 403 });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('sets verified context before re-reading Identity state and preserves correlation', async () => {
    const context = await identity.resolveTenantContext({
      accessToken: 'token', requestedTenantId: tenantId, correlationId: 'http-request-42',
      requiredPermissionCodes: ['billing.invoice.read'],
    });
    expect(context).toEqual({ userId, tenantId, correlationId: 'http-request-42', permissionCodes: ['billing.invoice.read'] });
    expect(query.mock.calls[0]).toEqual(["SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]]);
    expect(query.mock.calls[1][1]).toEqual([userId, tenantId]);
    expect(Object.isFrozen(context)).toBe(true);
    expect(Object.isFrozen(context.permissionCodes)).toBe(true);
  });

  it('rechecks membership, user verification/status and tenant status after discovery', async () => {
    query.mockResolvedValue({ rows: [] });
    await expect(identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: tenantId })).rejects.toMatchObject({ status: 403 });
    const sql = query.mock.calls[1][0];
    expect(sql).toContain("m.status = 'active'");
    expect(sql).toContain("u.status = 'active'");
    expect(sql).toContain("t.status IN ('trial', 'active')");
    expect(sql).toContain('u.email_verified_at IS NOT NULL OR u.phone_verified_at IS NOT NULL');
  });

  it('does not turn role names into permissions or grant permissions with no configured rows', async () => {
    query.mockImplementation(async (sql: string) => ({ rows: sql.includes('tenant_memberships') ? [{ roleId: 'role-id' }] : [] }));
    const context = await identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: tenantId });
    expect(context.permissionCodes).toEqual([]);
    await expect(identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: tenantId, requiredPermissionCodes: ['billing.invoice.issue'] })).rejects.toMatchObject({ status: 403, code: 'permission-denied' });
  });

  it.each([undefined, 'bad\r\nheader', 'a'.repeat(129)])('replaces unsafe correlation IDs', async correlationId => {
    const context = await identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: tenantId, correlationId });
    expect(context.correlationId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('preserves database errors instead of reporting invalid credentials', async () => {
    const failure = new Error('database unavailable');
    transaction.mockRejectedValue(failure);
    await expect(identity.resolveTenantContext({ accessToken: 'token', requestedTenantId: tenantId })).rejects.toBe(failure);
  });

  it('exports the public interface and legacy AUTH alias to a sibling consumer', async () => {
    @Module({ providers: [Consumer] })
    class ConsumerModule {}
    const module = await Test.createTestingModule({ imports: [IdentityModule.register(auth), ConsumerModule] }).compile();
    expect(module.get(Consumer).identity).toBeInstanceOf(IdentityAccess);
    expect(module.get('AUTH')).toBe(auth);
  });
});
