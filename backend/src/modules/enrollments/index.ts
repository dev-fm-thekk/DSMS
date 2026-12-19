/** Public surface of the enrollments module (routes, OpenAPI, and what other modules may call). */
export { enrollmentsRouter } from './enrollments.routes';
export { signingLinkRouter } from './signing-link.routes';
export { registerEnrollmentsOpenApi } from './enrollments.openapi';
export {
  getEnrollmentBilling,
  getEnrollmentCore,
  getInstallmentsOf,
  markInstallmentsDue,
  rescaleInstallments,
  settleInstallments,
  type EnrollmentBilling,
  onEnrollmentEvent,
  registerEnrollmentsTimeline,
  type EnrollmentCore,
  type EnrollmentEvent,
  type EnrollmentEventType,
} from './enrollments.service';
