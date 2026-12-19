import { Router } from 'express';
import { z } from 'zod';
import {
  addGuardianSchema,
  createAddressSchema,
  createLearnerSchema,
  learnerListQuerySchema,
  setLearnerStatusSchema,
  updateAddressSchema,
  updateGuardianLinkSchema,
  updateLearnerSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate } from '@/core/middleware/validate';
import * as controller from './learners.controller';

/** Mounted at /api/v1/t/:tenantSlug/learners */
export const learnersRouter: Router = Router();
/** Mounted at /api/v1/t/:tenantSlug/me/learners: the learner(s) the signed-in person is, or is the guardian of. */
export const myLearnersRouter: Router = Router();

const id = z.object({ id: z.uuid() });
const withAddress = id.extend({ addressId: z.uuid() });
const withGuardian = id.extend({ guardianId: z.uuid() });
const read = requirePermission('learner:read');
const write = requirePermission('learner:write');

myLearnersRouter.get('/', read, controller.mine);

learnersRouter.get('/', read, validate({ query: learnerListQuerySchema }), controller.list);
learnersRouter.post('/', write, validate({ body: createLearnerSchema }), controller.create);
learnersRouter.get('/:id', read, validate({ params: id }), controller.get);
learnersRouter.patch(
  '/:id',
  write,
  validate({ params: id, body: updateLearnerSchema }),
  controller.update,
);
learnersRouter.delete('/:id', write, validate({ params: id }), controller.remove);
learnersRouter.post(
  '/:id/status',
  write,
  validate({ params: id, body: setLearnerStatusSchema }),
  controller.setStatus,
);
learnersRouter.post('/:id/invite', write, validate({ params: id }), controller.invite);
learnersRouter.get('/:id/timeline', read, validate({ params: id }), controller.timeline);

learnersRouter.post(
  '/:id/addresses',
  write,
  validate({ params: id, body: createAddressSchema }),
  controller.createAddress,
);
learnersRouter.patch(
  '/:id/addresses/:addressId',
  write,
  validate({ params: withAddress, body: updateAddressSchema }),
  controller.updateAddress,
);
learnersRouter.delete(
  '/:id/addresses/:addressId',
  write,
  validate({ params: withAddress }),
  controller.deleteAddress,
);

learnersRouter.post(
  '/:id/guardians',
  write,
  validate({ params: id, body: addGuardianSchema }),
  controller.addGuardian,
);
learnersRouter.patch(
  '/:id/guardians/:guardianId',
  write,
  validate({ params: withGuardian, body: updateGuardianLinkSchema }),
  controller.updateGuardian,
);
learnersRouter.delete(
  '/:id/guardians/:guardianId',
  write,
  validate({ params: withGuardian }),
  controller.removeGuardian,
);
learnersRouter.post(
  '/:id/guardians/:guardianId/invite',
  write,
  validate({ params: withGuardian }),
  controller.inviteGuardian,
);
