import { z } from 'zod';
import {
  publicPlanSchema,
  publicSchoolSchema,
  setupChecklistSchema,
  signupOtpRequestSchema,
  signupResponseSchema,
  signupSchema,
  slugAvailabilityQuerySchema,
  slugAvailabilitySchema,
  tenantProfileSchema,
  updateTenantProfileSchema,
  usageSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantSlug = z.object({ tenantSlug: z.string() });
const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerTenantsOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/public/plans',
    tags: ['Signup'],
    summary: 'Plans a new school can start on',
    responses: { 200: ok('Public plans', z.object({ plans: z.array(publicPlanSchema) })) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/public/schools/{slug}',
    tags: ['Signup'],
    summary:
      "A school's public page: name, brand colour and its active courses with prices (404 for unknown or suspended schools)",
    request: { params: z.object({ slug: z.string() }) },
    responses: { 200: ok('Public school', publicSchoolSchema), 404: errors[404], 429: errors[429] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/public/slug-available',
    tags: ['Signup'],
    summary: 'Is this school address (/t/<slug>) free?',
    request: { query: slugAvailabilityQuerySchema },
    responses: {
      200: ok('Availability', slugAvailabilitySchema),
      400: errors[400],
      429: errors[429],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/public/signup/otp',
    tags: ['Signup'],
    summary: "Step 1: send a code to the owner's phone",
    request: json(signupOtpRequestSchema),
    responses: {
      202: ok('Code sent', z.object({ message: z.string() })),
      400: errors[400],
      429: errors[429],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/public/signup',
    tags: ['Signup'],
    summary: 'Step 2: create the school (starter plan, 14-day trial) and sign the owner in',
    description:
      'Verifies the code, creates the school with starter courses and default settings in one transaction, and returns a token scoped to the new school. Sets the refresh cookie.',
    request: json(signupSchema),
    responses: {
      201: ok('School created', signupResponseSchema),
      400: errors[400],
      401: errors[401],
      409: errors[409],
      429: errors[429],
    },
  });

  const school = { security: bearer, tags: ['School'] };
  registry.registerPath({
    ...school,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/tenant-profile',
    summary: 'School details used on invoices and messages (owner, manager)',
    request: { params: tenantSlug },
    responses: { 200: ok('Profile', tenantProfileSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...school,
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/tenant-profile',
    summary:
      'Edit school details (GSTIN must match the state code; invoice prefix locks after the first invoice)',
    request: { params: tenantSlug, ...json(updateTenantProfileSchema) },
    responses: {
      200: ok('Updated profile', tenantProfileSchema),
      400: errors[400],
      403: errors[403],
      404: errors[404],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...school,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/usage',
    summary: 'Plan, trial and usage against limits (also available while suspended)',
    request: { params: tenantSlug },
    responses: { 200: ok('Usage', usageSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...school,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/setup-checklist',
    summary: 'Get-started checklist, derived from what already exists',
    request: { params: tenantSlug },
    responses: { 200: ok('Checklist', setupChecklistSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...school,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/tenant-profile/logo',
    summary:
      'Set the school logo: send the picture itself as the request body (Content-Type image/jpeg, image/png or image/webp, up to 2 MB). Replaces the old one',
    request: {
      params: tenantSlug,
      body: { content: { 'image/png': { schema: z.string().meta({ format: 'binary' }) } } },
    },
    responses: {
      200: ok('Profile with the new logo address', tenantProfileSchema),
      413: { description: 'The picture is over 2 MB' },
      415: { description: 'Not a JPEG, PNG or WebP picture' },
    },
  });
  registry.registerPath({
    ...school,
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/tenant-profile/logo',
    summary: 'Remove the school logo',
    request: { params: tenantSlug },
    responses: { 200: ok('Profile without a logo', tenantProfileSchema) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/public/schools/{slug}/logo',
    tags: ['Signup'],
    summary:
      'The school logo: redirects to a short-lived picture link (404 when the school has none)',
    request: { params: z.object({ slug: z.string() }) },
    responses: { 302: { description: 'Redirect to the picture' }, 404: errors[404] },
  });
}
