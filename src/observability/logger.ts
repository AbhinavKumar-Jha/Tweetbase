import pino from 'pino';
import type { LoggerOptions } from 'pino';
import { env } from '../config/env.js';

const loggerOptions: LoggerOptions = {
  level: env.LOG_LEVEL,

  base: {
    service: env.APP_NAME,
    environment: env.NODE_ENV,
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  redact: {
    paths: [
      // Top-level sensitive fields
      'password',
      'token',
      'passwordHash',
      'accessToken',
      'refreshToken',
      'apiKey',
      'secret',

      // Nested sensitive fields
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
      '*.apiKey',
      '*.secret',

      // HTTP request headers
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',

      // HTTP response headers
      'res.headers["set-cookie"]',

      // HTTP request body
      'req.body.password',
      'req.body.passwordHash',
      'req.body.token',
      'req.body.accessToken',
      'req.body.refreshToken',
      'req.body.apiKey',
      'req.body.secret',
    ],
    censor: '[REDACTED]',
  },

  ...(env.NODE_ENV === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
};

export const logger = pino(loggerOptions);
