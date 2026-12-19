import type { Request, Response } from 'express';
import {
  isTenantUsable,
  type CreateEnquiryInput,
  type EnquiryLearnerRequest,
  type EnquiryListQuery,
  type LogActivityInput,
  type PublicEnquiryInput,
  type UpdateEnquiryInput,
} from '@dsms/shared';
import { withTenant } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { tenantTx } from '@/core/http/tenant-tx';
import { lookupTenantBySlug } from '@/core/tenancy/tenant-directory';
import * as service from './enquiries.service';

const id = (req: Request) => (req.valid.params as { id: string }).id;

export async function list(req: Request, res: Response): Promise<void> {
  const query = req.valid.query as EnquiryListQuery;
  res.json(await tenantTx(req, (tx, actor) => service.list(tx, actor, query)));
}

export async function summary(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.summary(tx, actor)));
}

export async function get(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.get(tx, actor, id(req))));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateEnquiryInput;
  const created = await tenantTx(req, (tx, actor) => service.create(tx, actor, input));
  res.status(201).location(`${req.baseUrl}/${created.id}`).json(created);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateEnquiryInput;
  res.json(await tenantTx(req, (tx, actor) => service.update(tx, actor, id(req), input)));
}

export async function logActivity(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as LogActivityInput;
  res
    .status(201)
    .json(await tenantTx(req, (tx, actor) => service.logActivity(tx, actor, id(req), input)));
}

export async function markLost(req: Request, res: Response): Promise<void> {
  const { reason, notes } = req.valid.body as {
    reason: Parameters<typeof service.markLost>[3];
    notes?: string;
  };
  res.json(await tenantTx(req, (tx, actor) => service.markLost(tx, actor, id(req), reason, notes)));
}

export async function reopen(req: Request, res: Response): Promise<void> {
  const { notes, nextFollowUpAt } = req.valid.body as {
    notes?: string;
    nextFollowUpAt?: string | null;
  };
  res.json(
    await tenantTx(req, (tx, actor) => service.reopen(tx, actor, id(req), notes, nextFollowUpAt)),
  );
}

export async function createLearner(req: Request, res: Response): Promise<void> {
  const { learnerId } = req.valid.body as EnquiryLearnerRequest;
  const link = await tenantTx(req, (tx, actor) =>
    service.createLearner(tx, actor, id(req), learnerId),
  );
  res.status(link.created ? 201 : 200).json(link);
}

/** POST /public/schools/:slug/enquiries: the form on a school's website. No sign-in; the school is chosen by its address. */
export async function createPublic(req: Request, res: Response): Promise<void> {
  const tenant = await lookupTenantBySlug(String(req.params.slug ?? '').toLowerCase());
  if (!tenant || !isTenantUsable(tenant.status))
    throw new AppError('NOT_FOUND', { message: 'School not found.' });
  const { reference } = await withTenant(tenant.id, (tx) =>
    service.createPublic(tx, tenant.id, req.valid.body as PublicEnquiryInput),
  );
  res.status(201).json({ message: `Thank you! ${tenant.name} will contact you soon.`, reference });
}
