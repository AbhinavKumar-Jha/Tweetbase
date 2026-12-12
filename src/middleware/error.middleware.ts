import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Implementing global error handling
  if (res.headersSent) {
    next(err);
    return;
  }
  let statusCode = 500;
  let message = 'Internal Server Error';

  if (
    err instanceof AppError &&
    err.isOperational &&
    Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode <= 599
  ) {
    statusCode = err.statusCode;
    message = err.message;
  }
  res.status(statusCode).json({
    success: false,
    message,
    statusCode,
    ...(env.NODE_ENV === 'development' &&
      err instanceof Error && {
        stack: err.stack,
      }),
  });
};
