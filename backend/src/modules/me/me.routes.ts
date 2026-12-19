import { Router } from 'express';
import * as controller from './me.controller';

export const meRouter: Router = Router();

/** GET /t/:slug/me: allowed even while the school is suspended, so the owner can see why. */
meRouter.get('/', controller.getMe);
