import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Railway/Render proxy in prod
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // NOTE: the Stripe webhook route must be mounted HERE, before express.json(),
  // with express.raw({ type: 'application/json' }) so the signature can be verified.

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
