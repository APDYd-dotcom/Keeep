import { Router } from 'express';
import * as c from '../controllers/collection.controller.js';

export const collectionRouter = Router();

collectionRouter.get('/', c.list);
collectionRouter.post('/', c.create);
collectionRouter.patch('/:id', c.update);
collectionRouter.delete('/:id', c.destroy);
