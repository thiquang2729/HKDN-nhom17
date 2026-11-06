import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recoverSession } from '../lib/session-recovery.ts';

const failure = (status) => Object.assign(new Error('failure'), { status });
test('valid session does not refresh', async () => {
  assert.equal(await recoverSession(async () => 'user', async () => assert.fail('refresh')), 'user');
});
test('expired access refreshes once and verifies the new session', async () => {
  let loads = 0, refreshes = 0;
  assert.equal(await recoverSession(async () => {
    if (++loads === 1) throw failure(401);
    return 'user';
  }, async () => { refreshes++; }), 'user');
  assert.equal(loads, 2);
  assert.equal(refreshes, 1);
});
test('expired refresh and outages propagate without loops', async () => {
  for (const status of [0, 403, 429, 500, 503]) {
    await assert.rejects(recoverSession(async () => { throw failure(status); }, async () => assert.fail('refresh')));
  }
  let refreshes = 0;
  await assert.rejects(recoverSession(async () => { throw failure(401); }, async () => { refreshes++; throw failure(401); }));
  assert.equal(refreshes, 1);
});

test('independent tab recoveries share a lock and recheck before rotating', async () => {
  let queue = Promise.resolve(), fresh = false, refreshes = 0;
  const coordinate = operation => {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  };
  const load = async () => { if (!fresh) throw failure(401); return 'user'; };
  const refresh = async () => {
    refreshes++;
    await new Promise(resolve => setTimeout(resolve, 5));
    fresh = true;
  };
  assert.deepEqual(await Promise.all([
    recoverSession(load, refresh, coordinate),
    recoverSession(load, refresh, coordinate),
  ]), ['user', 'user']);
  assert.equal(refreshes, 1, 'refresh token must not be replayed by the second tab');
});
