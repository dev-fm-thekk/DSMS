import { z } from 'zod';
import { settingsListSchema, updateSettingsSchema } from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerSettingsOpenApi(): void {
  const common = {
    tags: ['School'],
    security: [{ bearerAuth: [] }],
    request: { params: z.object({ tenantSlug: z.string() }) },
  };
  registry.registerPath({
    ...common,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/settings',
    summary: "All settings with the school's value, the default, and what each one does",
    responses: { 200: ok('Settings', settingsListSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...common,
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/settings',
    summary: 'Change one or more settings; each value is validated against its rule',
    request: {
      params: z.object({ tenantSlug: z.string() }),
      body: { content: { 'application/json': { schema: updateSettingsSchema } } },
    },
    responses: {
      200: ok('Updated settings', settingsListSchema),
      400: errors[400],
      403: errors[403],
      404: errors[404],
    },
  });
}
