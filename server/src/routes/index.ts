import { Router } from 'express';
import { healthRouter } from './health.routes.js';

// All JWT-protected feature routers get mounted here (auth middleware added with the auth feature).
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
