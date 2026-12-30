import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { webhook } from './controllers/billing.controller.js';
import { errorHandler, notFound } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Railway/Render proxy in prod
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // Stripe webhook: raw body (signature is over the exact bytes), no JWT, before express.json().
  app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '1mb' }), webhook);

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
