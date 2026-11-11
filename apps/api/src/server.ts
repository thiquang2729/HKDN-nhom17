import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDatabasePool } from './infrastructure/database/pool.js';
import { logger } from './shared/logger.js';

const env = loadEnv();
const pool = createDatabasePool(env.HKDN_INTERNAL_DATABASE_URL);
const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  checkDatabase: async () => { await pool.query('SELECT 1'); },
});
const server = app.listen(env.PORT, '0.0.0.0', () => logger.info({ port: env.PORT }, 'API started'));

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(1), 10_000);
  deadline.unref();
  server.close(() => {
    void pool.end().then(() => { clearTimeout(deadline); }).catch((err: unknown) => {
      logger.error({ err }, 'Shutdown failed');
      process.exitCode = 1;
    });
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
