import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Client } from 'pg';
import { seedDevelopmentOwners } from './default-owner-seed';

// pnpm runs this workspace script from packages/database. CI may override this
// when invoking the compiled runner from another working directory.
const migrationsDirectory = process.env.DATABASE_MIGRATIONS_DIR
  ? resolve(process.env.DATABASE_MIGRATIONS_DIR)
  : resolve(process.cwd(), '../../database/migrations');

async function run(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run database migrations');
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock(73428801)');
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const applied = new Set(
      (await client.query<{ filename: string }>('SELECT filename FROM schema_migrations')).rows.map(
        (row) => row.filename,
      ),
    );
    const migrationFiles = (await readdir(migrationsDirectory))
      .filter((file) => /^\d{4}_.+\.sql$/.test(file))
      .sort();

    for (const filename of migrationFiles) {
      if (applied.has(filename)) continue;
      const sql = await readFile(join(migrationsDirectory, filename), 'utf8');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      console.log(`Applied ${filename}`);
    }

    // Seed verified default landlord accounts only in local development.
    if (process.env.NODE_ENV === 'development') {
      await seedDevelopmentOwners(client);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(73428801)').catch(() => undefined);
    await client.end();
  }
}

void run();
