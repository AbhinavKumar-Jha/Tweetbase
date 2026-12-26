import 'dotenv/config';
import { z } from 'zod';

const postgresUrlSchema = z
  .string()
  .min(1)
  .url()
  .refine((value) => value.startsWith('postgresql://') || value.startsWith('postgres://'), {
    message: 'Must be a valid PostgreSQL connection URL',
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).default('127.0.0.1'),
  APP_NAME: z.string().min(1).default('Tweetbase'),
  API_VERSION: z.string().min(1).default('v1'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default('info'),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  DATABASE_URL: postgresUrlSchema,
  DATABASE_URL_DIRECT: postgresUrlSchema,
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  // Direct stderr output until structured logging is configured.
  process.stderr.write('Invalid environment configuration:\n');

  for (const issue of parsedEnv.error.issues) {
    process.stderr.write(`${issue.path.join('.')}: ${issue.message}\n`);
  }

  process.exit(1);
}

export const env = parsedEnv.data;
