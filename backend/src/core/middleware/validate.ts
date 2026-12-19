import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from '@/core/errors/app-error';

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/** Validate body/query/params with Zod; parsed values land in `req.valid.*` (use those, not req.body). */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(part === 'body' ? (req.body ?? {}) : req[part]);
      if (!result.success) {
        throw new AppError('VALIDATION_ERROR', {
          details: {
            in: part,
            issues: result.error.issues.map((i) => ({
              path: i.path.join('.'),
              message: i.message,
            })),
          },
        });
      }
      req.valid[part] = result.data;
    }
    next();
  };
}

/** Typed accessor: `const { phone } = valid<typeof otpRequestSchema>(req, 'body')`. */
export function valid<S extends z.ZodType>(
  req: { valid: Record<string, unknown> },
  part: 'body' | 'query' | 'params',
): z.infer<S> {
  return req.valid[part] as z.infer<S>;
}
