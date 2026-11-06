import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePortal, portalDestination, authPath } from '../lib/portal-navigation.ts';

test('only exact known portal identifiers are accepted', () => {
  assert.equal(parsePortal('admin'), 'admin');
  assert.equal(parsePortal('resident'), 'resident');
  for (const value of [null, '', 'Admin', '//evil.test', 'https://evil.test', 'admin&next=evil']) {
    assert.equal(parsePortal(value), null);
  }
});

test('destinations are fixed and cannot consume a query return URL', () => {
  assert.equal(portalDestination('admin'), 'http://localhost:3000/energy');
  assert.equal(portalDestination('resident'), 'http://localhost:3001/energy');
  assert.equal(authPath('/dang-nhap', 'admin'), '/dang-nhap?portal=admin');
  assert.equal(authPath('/dang-nhap', null), '/dang-nhap');
  const query = new URLSearchParams('portal=resident&next=https://evil.test');
  assert.equal(portalDestination(parsePortal(query.get('portal'))), 'http://localhost:3001/energy');
});

test('configured portal origins reject credentials, paths and unsafe protocols', () => {
  const previous = process.env.NEXT_PUBLIC_ADMIN_ORIGIN;
  try {
    for (const origin of ['javascript:alert(1)', 'https://user:pass@hkdn.test', 'https://hkdn.test/path', 'https://hkdn.test?next=evil']) {
      process.env.NEXT_PUBLIC_ADMIN_ORIGIN = origin;
      assert.throws(() => portalDestination('admin'));
    }
    process.env.NEXT_PUBLIC_ADMIN_ORIGIN = 'https://admin.hkdn.test';
    assert.equal(portalDestination('admin'), 'https://admin.hkdn.test/energy');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_ADMIN_ORIGIN;
    else process.env.NEXT_PUBLIC_ADMIN_ORIGIN = previous;
  }
});
