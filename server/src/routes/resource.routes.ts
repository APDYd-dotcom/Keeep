import { Router } from 'express';
import * as c from '../controllers/resource.controller.js';
import { enforceResourceLimit } from '../middleware/plan.middleware.js';

export const resourceRouter = Router();

resourceRouter.get('/', c.list);
resourceRouter.post('/', enforceResourceLimit, c.create);
resourceRouter.post('/check-duplicate', c.checkDuplicate);
resourceRouter.delete('/trash', c.emptyTrash); // before /:id

resourceRouter.get('/:id', c.get);
resourceRouter.patch('/:id', c.update);
resourceRouter.delete('/:id', c.trash); // soft delete
resourceRouter.post('/:id/restore', c.restore);
resourceRouter.delete('/:id/permanent', c.destroy);
resourceRouter.post('/:id/open', c.open);
