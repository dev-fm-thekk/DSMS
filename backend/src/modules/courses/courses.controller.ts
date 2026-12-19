import type { Request, Response } from 'express';
import type { CreateCourseInput, UpdateCourseInput } from '@dsms/shared';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './courses.service';

const idOf = (req: Request) => (req.valid.params as { id: string }).id;

export async function list(req: Request, res: Response): Promise<void> {
  const { includeInactive } = req.valid.query as { includeInactive: boolean };
  res.json({
    courses: await tenantTx(req, (tx, actor) => service.list(tx, actor, { includeInactive })),
  });
}

export async function get(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.get(tx, actor, idOf(req))));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateCourseInput;
  const course = await tenantTx(req, (tx, actor) => service.create(tx, actor, input));
  res.status(201).location(`${req.baseUrl}/${course.id}`).json(course);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateCourseInput;
  res.json(await tenantTx(req, (tx, actor) => service.update(tx, actor, idOf(req), input)));
}

export async function archive(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) => service.archive(tx, actor, idOf(req)));
  res.status(204).end();
}

export async function restore(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.restore(tx, actor, idOf(req))));
}

export async function priceHistory(req: Request, res: Response): Promise<void> {
  res.json({
    history: await tenantTx(req, (tx, actor) => service.priceHistory(tx, actor, idOf(req))),
  });
}
