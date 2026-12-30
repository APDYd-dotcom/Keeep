import { Router } from 'express';
import { stats } from '../controllers/stats.controller.js';

export const statsRouter = Router();

statsRouter.get('/', stats);
