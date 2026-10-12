import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifySession, authWebUrl, handoffBlocked } from '../lib/portal-auth';
import { proxySession } from '../lib/session-proxy';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PortalSessionGate } from '../components/auth/PortalSessionGate';

const user = (role: string, status = 'active') => ({ data: {
  id: 'user-id', displayName: 'Nguyễn An', status: 'active',
  memberships: [{ tenantId: 'tenant-id', role, status }],
} });

test('initial rendering never displays protected children before session verification', () => {
  const html = renderToStaticMarkup(createElement(PortalSessionGate, null, 'PROTECTED_ADMIN_CONTENT'));
  assert.ok(html.includes('Đang kiểm tra tài khoản'));
  assert.ok(!html.includes('PROTECTED_ADMIN_CONTENT'));
});

test('failed handoff remains blocked after cooldown until explicit retry', () => {
  assert.equal(handoffBlocked(null, 100000), false);
  assert.equal(handoffBlocked('90000', 100000), true);
  assert.equal(handoffBlocked('blocked', 200000), true);
  assert.equal(handoffBlocked('blocked', 900000), true);
});

test('admin accepts only active operational memberships', () => {
  for (const role of ['landlord', 'manager', 'accountant', 'technician', 'security']) {
    assert.equal(classifySession(user(role)).kind, 'allowed');
    assert.equal(classifySession(user(role, 'revoked')).kind, 'denied');
  }
  assert.equal(classifySession(user('resident')).kind, 'denied');
  assert.equal(classifySession(user('platform-admin')).kind, 'denied');
  assert.equal(classifySession({ data: { ...user('manager').data, memberships: [] } }).kind, 'pending');
  assert.equal(classifySession({ data: { ...user('manager').data, status: 'suspended' } }).kind, 'denied');
  for (const value of [null, {}, { data: {} }, { data: { ...user('manager').data, memberships: null } }]) {
    assert.equal(classifySession(value).kind, 'invalid');
  }
  assert.match(authWebUrl('truy-cap'), /^http:\/\/localhost:3002\/truy-cap\?portal=admin$/);
});

test('proxy rejects absent cookies without accessing upstream', async () => {
  const result = await proxySession(new Request('http://localhost:3000/api/v1/me'), async () => {
    assert.fail('upstream must not be called');
  });
  assert.equal(result.status, 401);
  assert.equal(result.headers.get('cache-control'), 'no-store');
});

test('proxy forwards only access cookie to fixed upstream and never relays Set-Cookie', async () => {
  const result = await proxySession(new Request('http://localhost:3000/api/v1/me?url=https://evil.test', {
    headers: { cookie: 'hkdn_access=abc.def; hkdn_refresh=secret; other=private' },
  }), async (url, options) => {
    assert.equal(String(url), 'http://localhost:4000/api/v1/me');
    assert.equal(new Headers(options?.headers).get('cookie'), 'hkdn_access=abc.def');
    assert.equal(options?.cache, 'no-store');
    assert.ok(options?.signal);
    return Response.json(user('manager'), { headers: { 'Set-Cookie': 'other=secret' } });
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('set-cookie'), null);
  assert.equal(result.headers.get('vary'), 'Cookie');
});

test('upstream authentication failures and outages remain distinct', async () => {
  const request = new Request('http://localhost:3000/api/v1/me', { headers: { cookie: 'hkdn_access=abc' } });
  for (const status of [401, 403, 429, 503]) {
    assert.equal((await proxySession(request, async () => Response.json({}, { status }))).status, status);
  }
  assert.equal((await proxySession(request, async () => { throw new Error('database password'); })).status, 503);
  const invalid = await proxySession(request, async () => new Response('not json'));
  assert.equal(invalid.status, 502);
});
