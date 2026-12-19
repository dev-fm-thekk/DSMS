import type { Request, Response } from 'express';
import type {
  ActivateEnrollmentInput,
  CreateAgreementInput,
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
} from '@dsms/shared';
import { ifMatchVersion, tenantTx } from '@/core/http/tenant-tx';
import * as agreements from './agreements.service';
import * as service from './enrollments.service';

const idOf = (req: Request) => (req.valid.params as { id: string }).id;
type SignBody = { signerName: string; signatureImage: string; contentHash: string };

export async function list(req: Request, res: Response): Promise<void> {
  const q = req.valid.query as Parameters<typeof service.list>[2];
  res.json(await tenantTx(req, (tx, actor) => service.list(tx, actor, q)));
}

export async function get(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.get(tx, actor, idOf(req))));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateEnrollmentInput;
  const created = await tenantTx(req, (tx, actor) => service.create(tx, actor, input));
  res.status(201).location(`${req.baseUrl}/${created.id}`).json(created);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateEnrollmentInput;
  const version = ifMatchVersion(req);
  res.json(
    await tenantTx(req, (tx, actor) => service.update(tx, actor, idOf(req), input, version)),
  );
}

export async function readiness(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.readiness(tx, actor, idOf(req))));
}

export async function activate(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as ActivateEnrollmentInput;
  res.json(await tenantTx(req, (tx, actor) => service.activate(tx, actor, idOf(req), input)));
}

export async function hold(req: Request, res: Response): Promise<void> {
  const { reason } = req.valid.body as { reason: string };
  res.json(await tenantTx(req, (tx, actor) => service.hold(tx, actor, idOf(req), reason)));
}

export async function resume(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.resume(tx, actor, idOf(req))));
}

export async function complete(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.complete(tx, actor, idOf(req))));
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const { reason } = req.valid.body as { reason: string };
  res.json(await tenantTx(req, (tx, actor) => service.cancel(tx, actor, idOf(req), reason)));
}

export async function usage(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.usage(tx, actor, idOf(req))));
}

// ── agreement ───────────────────────────────────────────────────────────────
export async function agreementView(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => agreements.view(tx, actor, idOf(req))));
}

export async function agreementCreate(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateAgreementInput;
  const out = await tenantTx(req, (tx, actor) => agreements.create(tx, actor, idOf(req), input));
  res.status(201).json(out);
}

export async function agreementPdf(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => agreements.signedPdfLink(tx, actor, idOf(req))));
}

export async function agreementSignInApp(req: Request, res: Response): Promise<void> {
  const body = req.valid.body as SignBody;
  res.json(await tenantTx(req, (tx, actor) => agreements.signInApp(tx, actor, idOf(req), body)));
}

export async function agreementSignInPerson(req: Request, res: Response): Promise<void> {
  const body = req.valid.body as SignBody;
  res.json(await tenantTx(req, (tx, actor) => agreements.signInPerson(tx, actor, idOf(req), body)));
}
