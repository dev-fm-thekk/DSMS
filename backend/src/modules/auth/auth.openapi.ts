import { z } from 'zod';
import {
  authSessionSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshResponseSchema,
  refreshSchema,
  selectTenantSchema,
  staffLoginSchema,
  tenantSessionSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
const bearer = [{ bearerAuth: [] }];

export function registerAuthOpenApi(): void {
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/otp/request',
    tags: ['Auth'],
    summary: 'Send a login code to a phone (learners, guardians, instructors)',
    description: 'Always answers 202, whether or not the number has an account.',
    request: body(otpRequestSchema),
    responses: {
      202: ok('Code sent if the number is registered', z.object({ message: z.string() })),
      400: errors[400],
      429: errors[429],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/otp/verify',
    tags: ['Auth'],
    summary: 'Verify the code → identity token + the schools this person can open',
    request: body(otpVerifySchema),
    responses: {
      200: ok('Signed in. Sets the httpOnly refresh cookie.', authSessionSchema),
      400: errors[400],
      401: errors[401],
      429: errors[429],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/login',
    tags: ['Auth'],
    summary: 'Staff sign-in with email and password',
    request: body(staffLoginSchema),
    responses: {
      200: ok('Signed in. Sets the httpOnly refresh cookie.', authSessionSchema),
      400: errors[400],
      401: errors[401],
      429: errors[429],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/select-tenant',
    tags: ['Auth'],
    summary: 'Pick a school → token scoped to that school',
    security: bearer,
    request: body(selectTenantSchema),
    responses: {
      200: ok('School-scoped access token', tenantSessionSchema),
      401: errors[401],
      404: errors[404],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/refresh',
    tags: ['Auth'],
    summary: 'Rotate the refresh cookie and get a new access token (optionally school-scoped)',
    request: body(refreshSchema),
    responses: {
      200: ok('New access token; cookie rotated', refreshResponseSchema),
      401: errors[401],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/logout',
    tags: ['Auth'],
    summary: 'Revoke the session',
    responses: { 204: { description: 'Signed out' } },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/auth/me',
    tags: ['Auth'],
    summary: 'Who am I, and which schools can I open',
    security: bearer,
    responses: { 200: ok('Current identity', authSessionSchema), 401: errors[401] },
  });
}
