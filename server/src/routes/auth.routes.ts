import { Router } from 'express';
import { me, sync } from '../controllers/auth.controller.js';

export const authRouter = Router();

authRouter.post('/sync', sync);
authRouter.get('/me', me);
