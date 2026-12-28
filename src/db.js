import pg from 'pg';

const { Pool } = pg;

export function createPool(connectionString) {
  const pool = new Pool({
    connectionString: connectionString || process.env.DATABASE_URL,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err);
  });

  return pool;
}
