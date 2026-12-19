import { z } from 'zod';
import {
  activateEnrollmentSchema,
  agreementOtpRequestResponseSchema,
  agreementViewSchema,
  createAgreementResponseSchema,
  createAgreementSchema,
  createEnrollmentSchema,
  enrollmentListQuerySchema,
  enrollmentListSchema,
  enrollmentSchema,
  enrollmentUsageSchema,
  reasonSchema,
  readinessSchema,
  signInAppSchema,
  signInPersonSchema,
  signViaLinkSchema,
  updateEnrollmentSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerEnrollmentsOpenApi(): void {
  const tenantSlug = z.string();
  const base = { tags: ['Enrollments'], security: [{ bearerAuth: [] }] };
  const params = z.object({ tenantSlug, id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (suffix = '') => `/api/v1/t/{tenantSlug}/enrollments${suffix}`;
  const signed = z.object({
    status: z.literal('signed'),
    signedAt: z.iso.datetime({ offset: true }),
  });
  const downloadLink = z.object({
    url: z.string(),
    expiresAt: z.iso.datetime({ offset: true }),
    fileName: z.string(),
    contentType: z.string(),
  });

  registry.registerPath({
    ...base,
    method: 'get',
    path: path(),
    summary: 'Enrollments, newest first. Learners see their own, parents their children’s',
    request: { params: z.object({ tenantSlug }), query: enrollmentListQuerySchema },
    responses: { 200: ok('A page of enrollments', enrollmentListSchema), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path(),
    summary:
      'Start an enrollment (a draft). Copies the course price and lessons, checks minimum age, builds the instalments',
    request: { params: z.object({ tenantSlug }), ...json(createEnrollmentSchema) },
    responses: {
      201: ok('Created', enrollmentSchema),
      403: errors[403],
      404: errors[404],
      409: errors[409],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}'),
    summary: 'One enrollment with its lessons included, instalments and agreement status',
    request: { params },
    responses: { 200: ok('Enrollment', enrollmentSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/{id}'),
    summary:
      'Edit a draft (price, plan, start date) or, once running, only the instructor, vehicle and pickup. Send If-Match: <version>',
    request: { params, ...json(updateEnrollmentSchema) },
    responses: {
      200: ok('Updated', enrollmentSchema),
      404: errors[404],
      412: errors[412],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}/usage'),
    summary: 'The course countdown: lessons used, booked and left',
    request: { params },
    responses: { 200: ok('Usage', enrollmentUsageSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}/readiness'),
    summary: 'What is still missing before this draft can be activated',
    request: { params },
    responses: { 200: ok('Checklist', readinessSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/activate'),
    summary:
      'Activate: needs the signed form (owner/manager may skip with a reason). Makes the learner active and converts the enquiry',
    request: { params, ...json(activateEnrollmentSchema) },
    responses: { 200: ok('Activated', enrollmentSchema), 403: errors[403], 422: errors[422] },
  });
  for (const [action, summary, body] of [
    ['hold', 'Pause an active enrollment (reason required)', reasonSchema],
    [
      'cancel',
      'Cancel an enrollment (reason required). Unpaid instalments are waived; a pending form is voided',
      reasonSchema,
    ],
    ['resume', 'Resume a paused enrollment', undefined],
    ['complete', 'Mark the course completed', undefined],
  ] as const) {
    registry.registerPath({
      ...base,
      method: 'post',
      path: path(`/{id}/${action}`),
      summary,
      request: { params, ...(body ? json(body) : {}) },
      responses: { 200: ok('Updated', enrollmentSchema), 404: errors[404], 422: errors[422] },
    });
  }

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}/agreement'),
    summary: 'The agreement text and its status (the text is empty once signed: use the PDF)',
    request: { params },
    responses: { 200: ok('Agreement', agreementViewSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/agreement'),
    summary:
      'Create or re-send the agreement to the learner or a parent. Returns the signing link (and texts it). A new link replaces the old one',
    request: { params, ...json(createAgreementSchema) },
    responses: {
      201: ok('Created', createAgreementResponseSchema),
      409: errors[409],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}/agreement/pdf'),
    summary: 'A short-lived link to the signed PDF',
    request: { params },
    responses: { 200: ok('Link', downloadLink), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/agreement/sign'),
    summary: 'Sign in your own signed-in app (only the person the form is addressed to)',
    request: { params, ...json(signInAppSchema) },
    responses: { 200: ok('Signed', signed), 403: errors[403], 409: errors[409] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/agreement/sign-in-person'),
    summary: 'Sign at the desk on a staff device. Recorded as not phone-verified',
    request: { params, ...json(signInPersonSchema) },
    responses: { 200: ok('Signed', signed), 409: errors[409] },
  });

  // the link a learner or parent opens on their phone
  const link = z.object({ slug: z.string(), token: z.string() });
  const pub = { tags: ['Agreement signing link (no sign-in)'] };
  const linkPath = '/api/v1/public/schools/{slug}/agreements/{token}';
  registry.registerPath({
    ...pub,
    method: 'get',
    path: linkPath,
    summary: 'Read the agreement behind a signing link',
    request: { params: link },
    responses: { 200: ok('Agreement', agreementViewSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...pub,
    method: 'post',
    path: `${linkPath}/otp`,
    summary: 'Text a one-time code to the signer’s phone',
    request: { params: link },
    responses: { 200: ok('Sent', agreementOtpRequestResponseSchema), 429: errors[429] },
  });
  registry.registerPath({
    ...pub,
    method: 'post',
    path: `${linkPath}/sign`,
    summary: 'Sign with the one-time code and a signature drawn on screen',
    request: { params: link, ...json(signViaLinkSchema) },
    responses: { 200: ok('Signed', signed), 401: errors[401], 409: errors[409] },
  });
}
