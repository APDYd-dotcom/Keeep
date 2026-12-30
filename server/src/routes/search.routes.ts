import { Router } from 'express';
import { searchResources } from '../controllers/search.controller.js';

export const searchRouter = Router();

searchRouter.get('/', searchResources);
