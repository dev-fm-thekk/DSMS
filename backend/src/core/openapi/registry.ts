import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { errorBodySchema } from '@dsms/shared';

extendZodWithOpenApi(z);

/** One registry for the whole API. Each module registers its own routes from its `*.openapi.ts`. */
export const registry = new OpenAPIRegistry();

registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
  description:
    'Access token from /auth/otp/verify or /auth/login. School routes (/t/{tenantSlug}/…) need the token from /auth/select-tenant (it carries the school).',
});

const jsonBody = (schema: z.ZodType) => ({ content: { 'application/json': { schema } } });
export const ok = (description: string, schema: z.ZodType) => ({
  description,
  ...jsonBody(schema),
});
export const errors = {
  400: { description: 'Validation error (VALIDATION_ERROR)', ...jsonBody(errorBodySchema) },
  401: { description: 'Not signed in or wrong credentials', ...jsonBody(errorBodySchema) },
  403: { description: 'Not allowed / school suspended / plan limit', ...jsonBody(errorBodySchema) },
  404: { description: 'Not found, or not a member of this school', ...jsonBody(errorBodySchema) },
  409: {
    description: 'Conflict (e.g. SLUG_TAKEN, code already used, slot taken)',
    ...jsonBody(errorBodySchema),
  },
  412: {
    description: 'The record changed since you loaded it (VERSION_MISMATCH): reload and retry',
    ...jsonBody(errorBodySchema),
  },
  422: { description: 'Not allowed by a business rule', ...jsonBody(errorBodySchema) },
  429: { description: 'Rate limited', ...jsonBody(errorBodySchema) },
} as const;

export function buildOpenApiDocument(serverUrl = '/') {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Driving School SaaS API',
      version: '0.1.0',
      description:
        'Multi-tenant API. Global routes: /api/v1/auth, /api/v1/public. School routes: /api/v1/t/{tenantSlug}/… (every response is isolated to that school).',
    },
    servers: [{ url: serverUrl }],
  });
}
