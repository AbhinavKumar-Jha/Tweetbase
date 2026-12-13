import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { logger } from '../observability/logger.js';

export const requestLogger = pinoHttp({
  logger,

  genReqId: (_req, res) => {
    // Generate UUID
    const requestId = randomUUID();

    // Set Response header
    res.setHeader('X-Request-ID', requestId);

    // Return request ID
    return requestId;
  },

  customLogLevel: (_req, res, err) => {
    // Server errors
    if (err || res.statusCode >= 500) {
      return 'error';
    }

    // Client errors
    if (res.statusCode >= 400) {
      return 'warn';
    }

    // Successful and other responses
    return 'info';
  },

  serializers: {
    // Serialize only necessary request information
    req: (req) => ({
      // Implement request serialization
      id: req.id,
      method: req.method,
      url: req.url?.split('?')[0],
    }),

    // Serialize only necessary response information
    res: (res) => ({
      // Implement request serialization
      statusCode: res.statusCode,
    }),
  },
});
