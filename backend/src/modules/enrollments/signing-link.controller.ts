import type { Request, Response } from 'express';
import * as agreements from './agreements.service';

const link = (req: Request) => req.valid.params as { slug: string; token: string };

export async function view(req: Request, res: Response): Promise<void> {
  const { slug, token } = link(req);
  res.set('Cache-Control', 'no-store').json(await agreements.publicView(slug, token));
}

export async function sendCode(req: Request, res: Response): Promise<void> {
  const { slug, token } = link(req);
  res.json(
    await agreements.publicSendCode(slug, token, {
      ip: req.ip,
      userAgent: req.get('user-agent') ?? undefined,
    }),
  );
}

export async function sign(req: Request, res: Response): Promise<void> {
  const { slug, token } = link(req);
  const body = req.valid.body as Parameters<typeof agreements.publicSign>[2];
  res.json(await agreements.publicSign(slug, token, body));
}
