import pg from 'pg';

// Business runtime only. Never use the owner or Identity credential here.
export function createDatabasePool(connectionString: string) {
  return new pg.Pool({ connectionString, max: 10, connectionTimeoutMillis: 3000, query_timeout: 5000 });
}
