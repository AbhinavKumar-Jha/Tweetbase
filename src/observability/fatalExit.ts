import { writeSync } from 'node:fs';
import { env } from '../config/env.js';

export const fatalExit = (message: string): never => {
  try {
    const logEntry = {
      level: 60,
      time: new Date().toISOString(),
      service: env.APP_NAME,
      environment: env.NODE_ENV,
      msg: message,
    };
    writeSync(process.stderr.fd, `${JSON.stringify(logEntry)}\n`);
  } finally {
    process.exit(1);
  }
};
