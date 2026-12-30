import { Router } from 'express';
import * as c from '../controllers/tag.controller.js';

// Tags are created implicitly when saving resources.
export const tagRouter = Router();

tagRouter.get('/', c.list);
tagRouter.patch('/:id', c.update);
tagRouter.delete('/:id', c.destroy);
