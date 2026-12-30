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

export const getPoolStats = () => {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    maxConnections: env.DB_POOL_MAX,
  };
};

pool.on('error', (error) => {
  logger.error(
    {
      errorName: error.name,
      ...getPoolStats(),
    },
    'Unexpected PostgreSQL idle client error',
  );
});
