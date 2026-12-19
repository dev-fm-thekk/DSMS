import { z } from 'zod';
import { tenantMeSchema } from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerMeOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/me',
    tags: ['School'],
    summary: "Who am I in this school, with my roles, permissions and the school's plan",
    description: 'Also works while the school is suspended, so the owner can see why.',
    security: [{ bearerAuth: [] }],
    request: { params: z.object({ tenantSlug: z.string() }) },
    responses: {
      200: ok('Profile within the school', tenantMeSchema),
      401: errors[401],
      404: errors[404],
    },
  });
}
