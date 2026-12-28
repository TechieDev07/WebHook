import pg from 'pg';

const { Pool } = pg;

export function createPool(connectionString) {
  return new Pool({
    connectionString: connectionString || process.env.DATABASE_URL,
  });
}
