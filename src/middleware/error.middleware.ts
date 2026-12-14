import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (res.headersSent) {
    next(err);
    return;
  }

  let statusCode = 500;
  let message = 'Internal Server Error';

  // Classify the error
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

  // Log server-side application errors
  if (statusCode >= 500) {
    req.log.error(
      {
        statusCode,
        isOperational: err instanceof AppError && err.isOperational,
      },
      'Application error',
    );
  }

  // Send the error response
  res.status(statusCode).json({
    success: false,
    message,
    statusCode,
    requestId: req.id,
    ...(env.NODE_ENV === 'development' &&
      err instanceof Error && {
        stack: err.stack,
      }),
  });
};
