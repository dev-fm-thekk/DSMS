import type { Request, Response } from 'express';
import type {
  AddGuardianInput,
  CreateAddressInput,
  CreateLearnerInput,
  LearnerListQuery,
  UpdateAddressInput,
  UpdateGuardianLinkInput,
  UpdateLearnerInput,
} from '@dsms/shared';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './learners.service';

const p = (req: Request) =>
  req.valid.params as { id: string; addressId?: string; guardianId?: string };

export async function list(req: Request, res: Response): Promise<void> {
  const query = req.valid.query as LearnerListQuery;
  res.json(await tenantTx(req, (tx, actor) => service.list(tx, actor, query)));
}

export async function get(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.get(tx, actor, p(req).id)));
}

export async function mine(req: Request, res: Response): Promise<void> {
  res.json({ learners: await tenantTx(req, (tx, actor) => service.mine(tx, actor)) });
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateLearnerInput;
  const learner = await tenantTx(req, (tx, actor) => service.create(tx, actor, input));
  res.status(201).location(`${req.baseUrl}/${learner.id}`).json(learner);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateLearnerInput;
  res.json(await tenantTx(req, (tx, actor) => service.update(tx, actor, p(req).id, input)));
}

export async function setStatus(req: Request, res: Response): Promise<void> {
  const { status } = req.valid.body as { status: 'active' | 'inactive' | 'completed' };
  res.json(await tenantTx(req, (tx, actor) => service.setStatus(tx, actor, p(req).id, status)));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) => service.remove(tx, actor, p(req).id));
  res.status(204).end();
}

export async function timeline(req: Request, res: Response): Promise<void> {
  res.json({ events: await tenantTx(req, (tx, actor) => service.timeline(tx, actor, p(req).id)) });
}

export async function invite(req: Request, res: Response): Promise<void> {
  res.json(
    await tenantTx(req, (tx, actor) => service.inviteLearner(tx, actor, req.tenant!, p(req).id)),
  );
}

export async function createAddress(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateAddressInput;
  res
    .status(201)
    .json(await tenantTx(req, (tx, actor) => service.createAddress(tx, actor, p(req).id, input)));
}

export async function updateAddress(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateAddressInput;
  res.json(
    await tenantTx(req, (tx, actor) =>
      service.updateAddress(tx, actor, p(req).id, p(req).addressId!, input),
    ),
  );
}

export async function deleteAddress(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) =>
    service.deleteAddress(tx, actor, p(req).id, p(req).addressId!),
  );
  res.status(204).end();
}

export async function addGuardian(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as AddGuardianInput;
  res.status(201).json({
    guardians: await tenantTx(req, (tx, actor) => service.addGuardian(tx, actor, p(req).id, input)),
  });
}

export async function updateGuardian(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateGuardianLinkInput;
  res.json({
    guardians: await tenantTx(req, (tx, actor) =>
      service.updateGuardianLink(tx, actor, p(req).id, p(req).guardianId!, input),
    ),
  });
}

export async function removeGuardian(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) =>
    service.removeGuardian(tx, actor, p(req).id, p(req).guardianId!),
  );
  res.status(204).end();
}

export async function inviteGuardian(req: Request, res: Response): Promise<void> {
  res.json(
    await tenantTx(req, (tx, actor) =>
      service.inviteGuardian(tx, actor, req.tenant!, p(req).id, p(req).guardianId!),
    ),
  );
}
