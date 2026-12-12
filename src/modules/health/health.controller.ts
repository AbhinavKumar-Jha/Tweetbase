import type { Request, Response } from 'express';
import { env } from '../../config/env.js';

export const getHealth = (_req: Request, res: Response): void => {
  // Implementing the health check response
  res.status(200).json({
    success: true,
    status: 'healthy',
    service: env.APP_NAME,
    version: env.API_VERSION,
    uptime: Number(process.uptime().toFixed(2)),
    timestamp: new Date().toISOString(),
  });
};
