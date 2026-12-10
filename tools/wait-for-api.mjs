import { setTimeout as delay } from 'node:timers/promises';

const readyUrl = process.argv[2] ?? 'http://127.0.0.1:3001/health/ready';
const deadline = Date.now() + 60_000;

console.log('Đang chờ API HKDN kết nối MySQL…');
let ready = false;
while (Date.now() < deadline) {
  try {
    const response = await fetch(readyUrl, { signal: AbortSignal.timeout(1500) });
    const status = response.ok ? await response.json() : null;
    if (status?.status === 'ok' && status.database === 'mysql') {
      ready = true;
      break;
    }
  } catch {
    // During startup the API may not be listening yet.
  }
  await delay(500);
}

if (!ready) {
  console.error('API HKDN chưa sẵn sàng sau 60 giây. Kiểm tra log [api] và kết nối MySQL.');
  process.exitCode = 1;
}
