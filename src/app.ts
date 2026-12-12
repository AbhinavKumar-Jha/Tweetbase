import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRouter from './modules/health/health.routes.js';
import { env } from './config/env.js';
import { notFound } from './middleware/notFound.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();

// Disable framework identification
app.disable('x-powered-by');

// Security middleware
app.use(helmet());

// Cross-origin resource sharing
app.use(cors());

// Request body parsing
app.use(express.json({ limit: '1mb' }));

app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb',
  }),
);

// Root endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Tweetbase API',
  });
});

// API Routes
app.use(`/api/${env.API_VERSION}/health`, healthRouter);

// Handle unmatched routes
app.use(notFound);

// Global error handling
app.use(errorHandler);

export default app;
