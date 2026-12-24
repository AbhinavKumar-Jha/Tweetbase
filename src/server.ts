import { createServer } from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { logger } from './observability/logger.js';
import { fatalExit } from './observability/fatalExit.js';

type ShutdownReason = NodeJS.Signals | 'unhandledRejection';

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error, origin) => {
  logger.fatal(
    {
      errorName: error.name,
      origin,
    },
    'Uncaught exception detected',
  );
  fatalExit('Process terminated due to an uncaught exception');
});

// Creating HTTP server
const server = createServer(app);

// Track shutdown state
let isShuttingDown = false;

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

// Graceful shutdown
const shutdown = (reason: ShutdownReason, exitCode: 0 | 1 = 0): void => {
  // Preserve fatal exit status, even during an existing shutdown
  if (exitCode === 1) {
    process.exitCode = 1;
  }
  // Prevent duplicate shutdown executions
  if (isShuttingDown) {
    logger.warn({ reason }, 'Shutdown already in progress');
    return;
  }

  isShuttingDown = true;

  logger.info({ reason, exitCode }, 'Graceful shutdown initiated');

  // Enforce maximum shutdown duration
  const shutdownTimer = setTimeout(() => {
    logger.fatal(
      {
        reason,
        timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
      },
      'Graceful shutdown timeout exceeded',
    );

    server.closeAllConnections();

    fatalExit('Process terminated because graceful shutdown timed out');
  }, env.SHUTDOWN_TIMEOUT_MS);

  // Gracefully close HTTP server
  server.close((error) => {
    clearTimeout(shutdownTimer);

    if (error) {
      logger.error({ code: (error as NodeJS.ErrnoException).code }, 'Failed to close HTTP server');

      process.exitCode = 1;
      return;
    }

    logger.info('HTTP server closed successfully');

    process.exitCode ??= exitCode;
  });
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: unknown) => {
  logger.fatal(
    {
      errorName: reason instanceof Error ? reason.name : 'UnknownError',
      reasonType: typeof reason,
    },
    'Unhandled promise rejection detected',
  );
  shutdown('unhandledRejection', 1);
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

// Handle process signals
process.on('SIGINT', () => {
  shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
