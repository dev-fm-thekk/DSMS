import { Router } from 'express';
import { limit } from '@/core/middleware/rate-limit';
import * as controller from './files.controller';

/** Public (the signed token is the credential). Mounted at /api/v1/files. */
export const filesRouter: Router = Router();

filesRouter.get('/dl/:token', limit({ windowMs: 60_000, max: 120 }), controller.downloadLocal);
