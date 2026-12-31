import pg from 'pg';
import { env } from './env.js';
import { logger } from '../observability/logger.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  min: env.DB_POOL_MIN,
  max: env.DB_POOL_MAX,
  connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
  idleTimeoutMillis: env.DB_IDLE_TIMEOUT_MS,
  application_name: env.APP_NAME,
});

// Reusable pool statistics
export const getPoolStats = () => {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    maxConnections: env.DB_POOL_MAX,
  };
};

// Handle new database connections
pool.on('error', (error) => {
  logger.error(
    {
      errorName: error.name,
      ...getPoolStats(),
    },
    'Unexpected PostgreSQL idle client error',
  );
});

// Monitor new database connections
pool.on('connect', () => {
  logger.debug(getPoolStats(), 'New PostgreSQL connection established');
});

// Monitor client acquisition
pool.on('acquire', () => {
  logger.debug(getPoolStats(), 'PostgreSQL client acquired from pool');
});

// Monitor client release
pool.on('release', () => {
  logger.debug(getPoolStats(), 'PostgreSQL client released to pool');
});

// Monitor client removal
pool.on('remove', () => {
  logger.debug(getPoolStats(), 'PostgreSQL client removed from pool');
});
