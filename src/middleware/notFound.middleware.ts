import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';

export const notFound = (req: Request, _res: Response, next: NextFunction): void => {
  // Implement the 404 middleware
  const error = new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404);

  next(error);
};
