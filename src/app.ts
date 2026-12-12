import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRouter from './modules/health/health.routes.js';
import { env } from './config/env.js';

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

export default app;
