import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

// Never run regression fixtures against the application's database.
// The owner connection only creates/removes a uniquely named test database.
const database = `hkdn_test_${randomUUID().replaceAll('-', '')}`;
if (!process.env.POSTGRES_PASSWORD) throw new Error('POSTGRES_PASSWORD is required; run tools/init-env.mjs first.');
const url = new URL('postgresql://localhost:5432/postgres');
url.hostname = process.env.DB_HOST || 'localhost';
url.port = process.env.DB_PORT || '5432';
url.username = process.env.POSTGRES_USER || 'hkdn_owner';
url.password = process.env.POSTGRES_PASSWORD;
const admin = new pg.Client({ connectionString: url.href });
await admin.connect();
let created = false;
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  created = true;
  url.pathname = `/${database}`;
  console.log(`Running PostgreSQL regression in isolated database: ${database}`);
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../database/internal/tests/schema.test.cjs', import.meta.url))], {
      stdio: 'inherit',
      env: {
        ...process.env,
        HKDN_INTERNAL_TEST_URL: url.href,
        HKDN_INTERNAL_TEST_RESULTS: fileURLToPath(new URL('../verification/database-postgres.json', import.meta.url)),
      },
    });
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
  process.exitCode = exitCode;
} finally {
  if (created) {
    await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    console.log('Removed isolated test database. Application data left unchanged.');
  }
  await admin.end();
}
