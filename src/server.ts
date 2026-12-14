import { createServer } from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { logger } from './observability/logger.js';

// Creating HTTP server
const server = createServer(app);

// Handle HTTP server errors
server.on('error', (error: NodeJS.ErrnoException) => {
  logger.fatal(
    {
      code: error.code,
      host: env.HOST,
      port: env.PORT,
    },
    'HTTP server encountered a fatal error',
  );

  process.exitCode = 1;
});

// Start HTTP server
server.listen(env.PORT, env.HOST, () => {
  logger.info(
    {
      host: env.HOST,
      port: env.PORT,
      apiVersion: env.API_VERSION,
      url: `http://${env.HOST}:${env.PORT}`,
    },
    'HTTP server started successfully',
  );
});
