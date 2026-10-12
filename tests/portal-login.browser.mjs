// Dependency-free Chrome/Edge smoke test. Session responses are mocked: no DB writes or real credentials.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { once } from 'node:events';

const executable = process.env.HKDN_BROWSER_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
if (!executable) throw new Error('Set HKDN_BROWSER_PATH to an installed Chrome/Edge executable.');
const profile = mkdtempSync(join(process.env.LOCALAPPDATA || process.cwd(), 'Temp', 'opencode', 'portal-login-browser-'));
const browser = spawn(executable, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank']);
const endpoint = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Browser startup timeout')), 15000);
  browser.on('error', reject);
  browser.stderr.on('data', chunk => {
    const match = String(chunk).match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (match) { clearTimeout(timeout); resolve(match[1]); }
  });
});
const origin = `http://${new URL(endpoint).host}`;

async function tab(intercept) {
  const target = await (await fetch(`${origin}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await once(socket, 'open');
  let id = 0;
  const waiting = new Map();
  function command(method, params = {}) {
    const messageId = ++id;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { waiting.delete(messageId); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
      waiting.set(messageId, { resolve, reject, timeout });
      socket.send(JSON.stringify({ id: messageId, method, params }));
    });
  }
  socket.addEventListener('message', async event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const pending = waiting.get(message.id);
      if (!pending) return;
      waiting.delete(message.id); clearTimeout(pending.timeout);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    } else if (message.method === 'Fetch.requestPaused') {
      const result = message.params.request.method === 'OPTIONS'
        ? { status: 204 } : await intercept(message.params.request);
      const requestId = message.params.requestId;
      if (!result) void command('Fetch.continueRequest', { requestId });
      else void command('Fetch.fulfillRequest', {
        requestId, responseCode: result.status || 200,
        responseHeaders: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Access-Control-Allow-Origin', value: 'http://localhost:3002' },
          { name: 'Access-Control-Allow-Credentials', value: 'true' },
          { name: 'Access-Control-Allow-Methods', value: 'GET,POST,DELETE,OPTIONS' },
          { name: 'Access-Control-Allow-Headers', value: 'Content-Type' },
        ],
        body: Buffer.from(result.status === 204 ? '' : JSON.stringify(result.body || {})).toString('base64'),
      });
    }
  });
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Fetch.enable', { patterns: [{ urlPattern: '*api/v1/*', requestStage: 'Request' }] });
  const evaluate = async expression => (await command('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  async function wait(expression) {
    const start = Date.now();
    while (Date.now() - start < 15000) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error(`Browser condition timeout: ${expression}\n${await evaluate('document.body.innerText')}`);
  }
  return { command, evaluate, wait, close: async () => { socket.close(); await fetch(`${origin}/json/close/${target.id}`); } };
}

const session = role => ({ data: {
  id: '00000000-0000-4000-8000-000000000001', displayName: 'Nguyễn Kiểm Thử', status: 'active',
  memberships: role ? [{ tenantId: '00000000-0000-4000-8000-000000000002', role, status: 'active' }] : [],
} });

try {
  for (const portal of ['admin', 'resident']) {
    const port = portal === 'admin' ? 3000 : 3001;
    const role = portal === 'admin' ? 'manager' : 'resident';
    const anonymous = await tab(() => ({ status: 401 }));
    await anonymous.command('Page.navigate', { url: `http://localhost:${port}/energy` });
    await anonymous.wait(`location.href.includes('/dang-nhap?portal=${portal}') && document.querySelector('#email') !== null`);
    assert.ok(!(await anonymous.evaluate('document.body.innerText')).includes('Công suất hiện tại'));
    await anonymous.close();
    console.log(`PASS ${portal}: anonymous navigates to central login`);

    let currentRole = role;
    const allowed = await tab(() => ({ body: session(currentRole) }));
    await allowed.command('Page.navigate', { url: `http://localhost:${port}/energy` });
    await allowed.wait(`document.body.innerText.includes('Nguyễn Kiểm Thử') && document.body.innerText.includes('Bản xem thử')`);
    currentRole = portal === 'admin' ? 'resident' : 'manager';
    await allowed.evaluate(`window.dispatchEvent(new Event('focus'))`);
    await allowed.wait(`document.body.innerText.includes('${portal === 'admin' ? 'Không có quyền quản trị' : 'Không có quyền cư dân'}')`);
    assert.ok(!(await allowed.evaluate('document.body.innerText')).includes('Bản xem thử'));
    await allowed.close();
    console.log(`PASS ${portal}: valid role renders verified name, revoked access hides content on focus`);

    const denied = await tab(() => ({ body: session(portal === 'admin' ? 'resident' : 'manager') }));
    await denied.command('Page.navigate', { url: `http://localhost:${port}/energy` });
    await denied.wait(`document.body.innerText.includes('${portal === 'admin' ? 'Không có quyền quản trị' : 'Không có quyền cư dân'}')`);
    await denied.close();
    console.log(`PASS ${portal}: wrong role denied`);

    let signedIn = false, submissions = 0;
    const login = await tab(request => {
      if (request.method === 'POST' && request.url.endsWith('/auth/sessions')) {
        const credentials = JSON.parse(request.postData);
        assert.equal(credentials.login, 'browser-test@example.test');
        assert.equal(credentials.password, 'not-a-real-password');
        signedIn = true; submissions++;
        return { body: session(role) };
      }
      return signedIn ? { body: session(role) } : { status: 401 };
    });
    await login.command('Page.navigate', { url: `http://localhost:${port}/login` });
    await login.wait(`document.querySelector('#email') !== null && Object.keys(document.querySelector('#email')).some(key => key.startsWith('__reactProps$'))`);
    await login.evaluate(`document.querySelector('#email').focus()`);
    await login.command('Input.insertText', { text: 'browser-test@example.test' });
    await login.evaluate(`document.querySelector('#password').focus()`);
    await login.command('Input.insertText', { text: 'not-a-real-password' });
    await login.evaluate(`document.querySelector('form').requestSubmit()`);
    await login.wait(`location.port === '${port}' && document.body.innerText.includes('Nguyễn Kiểm Thử')`);
    assert.equal(submissions, 1);
    await login.close();
    console.log(`PASS ${portal}: login form submits credentials and returns to selected portal`);
  }

  let refreshes = 0, fresh = false;
  const expired = await tab(request => {
    if (request.url.endsWith('/auth/tokens')) { refreshes++; fresh = true; return { body: session('manager') }; }
    return fresh ? { body: session('manager') } : { status: 401 };
  });
  await expired.command('Page.navigate', { url: 'http://localhost:3000/energy' });
  await expired.wait(`location.port === '3000' && document.body.innerText.includes('Nguyễn Kiểm Thử')`);
  assert.equal(refreshes, 1);
  await expired.close();
  console.log('PASS expired access: one refresh then return to portal');

  let rotations = 0, rotated = false;
  const concurrentHandler = async request => {
    if (request.url.endsWith('/auth/tokens')) {
      rotations++;
      await new Promise(resolve => setTimeout(resolve, 100));
      rotated = true;
      return { body: session('manager') };
    }
    return rotated ? { body: session('manager') } : { status: 401 };
  };
  const tabA = await tab(concurrentHandler), tabB = await tab(concurrentHandler);
  await Promise.all([tabA, tabB].map(page => page.command('Page.navigate', { url: 'http://localhost:3002/truy-cap?portal=admin' })));
  await Promise.all([tabA, tabB].map(page => page.wait(`location.port === '3000' && document.body.innerText.includes('Nguyễn Kiểm Thử')`)));
  assert.equal(rotations, 1, 'concurrent tabs must not replay the rotating cookie');
  await Promise.all([tabA.close(), tabB.close()]);
  console.log('PASS simultaneous tabs: exactly one refresh rotation');

  let authChecks = 0;
  const handoff = await tab(request => {
    if (new URL(request.url).port === '4000') { authChecks++; return { body: session('manager') }; }
    return { status: 401 };
  });
  await handoff.command('Page.navigate', { url: 'http://localhost:3000/energy' });
  await handoff.wait(`document.body.innerText.includes('Không nhận được phiên đăng nhập')`);
  const checksBeforeFocus = authChecks;
  await handoff.evaluate(`Date.now = (() => { const original = Date.now; return () => original() + 120000; })(); window.dispatchEvent(new Event('focus'))`);
  await new Promise(resolve => setTimeout(resolve, 750));
  assert.equal(authChecks, checksBeforeFocus, 'failed handoff must remain latched after cooldown');
  assert.equal(await handoff.evaluate('location.port'), '3000');
  await handoff.close();
  console.log('PASS failed cookie handoff: no timed/focus redirect loop');

  const outage = await tab(() => ({ status: 503 }));
  await outage.command('Page.navigate', { url: 'http://localhost:3001/energy' });
  await outage.wait(`document.body.innerText.includes('Không thể kiểm tra phiên')`);
  assert.equal(await outage.evaluate('location.port'), '3001');
  await outage.close();
  console.log('PASS outage: retry UI instead of redirect');

  let logouts = 0;
  const logout = await tab(request => {
    if (request.method === 'DELETE' && request.url.endsWith('/auth/sessions')) { logouts++; return { status: 204 }; }
    return { status: 401 };
  });
  await logout.command('Page.navigate', { url: 'http://localhost:3002/dang-xuat?portal=resident' });
  await logout.wait(`document.querySelector('button.primary') !== null && Object.keys(document.querySelector('button.primary')).some(key => key.startsWith('__reactProps$'))`);
  assert.equal(logouts, 0, 'GET entry must not log out');
  await logout.evaluate(`document.querySelector('button.primary').click()`);
  await logout.wait(`location.pathname === '/dang-nhap' && document.querySelector('#email') !== null`);
  assert.equal(logouts, 1);
  await logout.close();
  console.log('PASS logout: explicit action revokes session before login navigation');
} finally {
  browser.kill();
}
