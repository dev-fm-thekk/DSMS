import { relations } from 'drizzle-orm/relations';
import {
  usersInApp,
  tenantsInApp,
  filesInApp,
  authSessionsInApp,
  accessTokensInApp,
  tenantProfileInApp,
  instructorsInApp,
  instructorPayRatesInApp,
  shiftTemplatesInApp,
  instructorShiftAssignmentsInApp,
  vehicleDocumentsInApp,
  vehiclesInApp,
  vehicleIncidentsInApp,
  lessonsInApp,
  vehicleServiceRecordsInApp,
  fuelLogsInApp,
  instructorLeavesInApp,
  enquiriesInApp,
  enquiryActivitiesInApp,
  coursesInApp,
  learnersInApp,
  vehicleUsageLogsInApp,
  trafficFinesInApp,
  invoiceLinesInApp,
  learnerAddressesInApp,
  guardiansInApp,
  learnerDocumentsInApp,
  coursePriceHistoryInApp,
  enrollmentsInApp,
  enrollmentEntitlementsInApp,
  enrollmentAgreementsInApp,
  enrollmentInstallmentsInApp,
  invoicesInApp,
  rtoTestsInApp,
  courseComponentsInApp,
  classSessionsInApp,
  resourceReservationsInApp,
  lessonEventsInApp,
  disruptionsInApp,
  skillsInApp,
  lessonReportsInApp,
  questionsInApp,
  questionOptionsInApp,
  practiceAttemptsInApp,
  licencesInApp,
  licenceJourneysInApp,
  licenceJourneyEventsInApp,
  paymentAllocationsInApp,
  paymentsInApp,
  creditNotesInApp,
  refundsInApp,
  payrollPeriodsInApp,
  payrollEntriesInApp,
  payrollEntryLinesInApp,
  notificationsInApp,
  pushSubscriptionsInApp,
  reviewsInApp,
  outboxEventsInApp,
  auditLogsInApp,
  platformAdminsInApp,
  plansInApp,
  instructorVehicleQualificationsInApp,
  documentSequencesInApp,
  membershipRolesInApp,
  tenantMembershipsInApp,
  lessonSkillAssessmentsInApp,
  notificationPreferencesInApp,
  settingsInApp,
  classAttendancesInApp,
  practiceAttemptAnswersInApp,
  learnerGuardiansInApp,
  disruptionImpactsInApp,
  idempotencyKeysInApp,
} from './schema';

export const usersInAppRelations = relations(usersInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [usersInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'usersInApp_createdBy_usersInApp_id',
  }),
  usersInApps_createdBy: many(usersInApp, {
    relationName: 'usersInApp_createdBy_usersInApp_id',
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [usersInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'usersInApp_updatedBy_usersInApp_id',
  }),
  usersInApps_updatedBy: many(usersInApp, {
    relationName: 'usersInApp_updatedBy_usersInApp_id',
  }),
  filesInApps: many(filesInApp),
  authSessionsInApps: many(authSessionsInApp),
  accessTokensInApps: many(accessTokensInApp),
  tenantProfileInApps: many(tenantProfileInApp),
  instructorsInApps_createdBy: many(instructorsInApp, {
    relationName: 'instructorsInApp_createdBy_usersInApp_id',
  }),
  instructorsInApps_updatedBy: many(instructorsInApp, {
    relationName: 'instructorsInApp_updatedBy_usersInApp_id',
  }),
  instructorsInApps_userId: many(instructorsInApp, {
    relationName: 'instructorsInApp_userId_usersInApp_id',
  }),
  instructorPayRatesInApps_createdBy: many(instructorPayRatesInApp, {
    relationName: 'instructorPayRatesInApp_createdBy_usersInApp_id',
  }),
  instructorPayRatesInApps_updatedBy: many(instructorPayRatesInApp, {
    relationName: 'instructorPayRatesInApp_updatedBy_usersInApp_id',
  }),
  instructorShiftAssignmentsInApps_createdBy: many(instructorShiftAssignmentsInApp, {
    relationName: 'instructorShiftAssignmentsInApp_createdBy_usersInApp_id',
  }),
  instructorShiftAssignmentsInApps_updatedBy: many(instructorShiftAssignmentsInApp, {
    relationName: 'instructorShiftAssignmentsInApp_updatedBy_usersInApp_id',
  }),
  vehicleDocumentsInApps_createdBy: many(vehicleDocumentsInApp, {
    relationName: 'vehicleDocumentsInApp_createdBy_usersInApp_id',
  }),
  vehicleDocumentsInApps_updatedBy: many(vehicleDocumentsInApp, {
    relationName: 'vehicleDocumentsInApp_updatedBy_usersInApp_id',
  }),
  vehicleIncidentsInApps_acknowledgedBy: many(vehicleIncidentsInApp, {
    relationName: 'vehicleIncidentsInApp_acknowledgedBy_usersInApp_id',
  }),
  vehicleIncidentsInApps_createdBy: many(vehicleIncidentsInApp, {
    relationName: 'vehicleIncidentsInApp_createdBy_usersInApp_id',
  }),
  vehicleIncidentsInApps_reportedBy: many(vehicleIncidentsInApp, {
    relationName: 'vehicleIncidentsInApp_reportedBy_usersInApp_id',
  }),
  vehicleIncidentsInApps_updatedBy: many(vehicleIncidentsInApp, {
    relationName: 'vehicleIncidentsInApp_updatedBy_usersInApp_id',
  }),
  vehicleServiceRecordsInApps_createdBy: many(vehicleServiceRecordsInApp, {
    relationName: 'vehicleServiceRecordsInApp_createdBy_usersInApp_id',
  }),
  vehicleServiceRecordsInApps_updatedBy: many(vehicleServiceRecordsInApp, {
    relationName: 'vehicleServiceRecordsInApp_updatedBy_usersInApp_id',
  }),
  fuelLogsInApps_createdBy: many(fuelLogsInApp, {
    relationName: 'fuelLogsInApp_createdBy_usersInApp_id',
  }),
  fuelLogsInApps_filledBy: many(fuelLogsInApp, {
    relationName: 'fuelLogsInApp_filledBy_usersInApp_id',
  }),
  fuelLogsInApps_updatedBy: many(fuelLogsInApp, {
    relationName: 'fuelLogsInApp_updatedBy_usersInApp_id',
  }),
  instructorLeavesInApps_createdBy: many(instructorLeavesInApp, {
    relationName: 'instructorLeavesInApp_createdBy_usersInApp_id',
  }),
  instructorLeavesInApps_decidedBy: many(instructorLeavesInApp, {
    relationName: 'instructorLeavesInApp_decidedBy_usersInApp_id',
  }),
  instructorLeavesInApps_requestedBy: many(instructorLeavesInApp, {
    relationName: 'instructorLeavesInApp_requestedBy_usersInApp_id',
  }),
  instructorLeavesInApps_updatedBy: many(instructorLeavesInApp, {
    relationName: 'instructorLeavesInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApps_createdBy: many(vehiclesInApp, {
    relationName: 'vehiclesInApp_createdBy_usersInApp_id',
  }),
  vehiclesInApps_updatedBy: many(vehiclesInApp, {
    relationName: 'vehiclesInApp_updatedBy_usersInApp_id',
  }),
  enquiryActivitiesInApps: many(enquiryActivitiesInApp),
  enquiriesInApps_assignedTo: many(enquiriesInApp, {
    relationName: 'enquiriesInApp_assignedTo_usersInApp_id',
  }),
  enquiriesInApps_createdBy: many(enquiriesInApp, {
    relationName: 'enquiriesInApp_createdBy_usersInApp_id',
  }),
  enquiriesInApps_updatedBy: many(enquiriesInApp, {
    relationName: 'enquiriesInApp_updatedBy_usersInApp_id',
  }),
  learnersInApps_createdBy: many(learnersInApp, {
    relationName: 'learnersInApp_createdBy_usersInApp_id',
  }),
  learnersInApps_updatedBy: many(learnersInApp, {
    relationName: 'learnersInApp_updatedBy_usersInApp_id',
  }),
  learnersInApps_userId: many(learnersInApp, {
    relationName: 'learnersInApp_userId_usersInApp_id',
  }),
  vehicleUsageLogsInApps_createdBy: many(vehicleUsageLogsInApp, {
    relationName: 'vehicleUsageLogsInApp_createdBy_usersInApp_id',
  }),
  vehicleUsageLogsInApps_driverUserId: many(vehicleUsageLogsInApp, {
    relationName: 'vehicleUsageLogsInApp_driverUserId_usersInApp_id',
  }),
  vehicleUsageLogsInApps_updatedBy: many(vehicleUsageLogsInApp, {
    relationName: 'vehicleUsageLogsInApp_updatedBy_usersInApp_id',
  }),
  trafficFinesInApps_attributedUserId: many(trafficFinesInApp, {
    relationName: 'trafficFinesInApp_attributedUserId_usersInApp_id',
  }),
  trafficFinesInApps_createdBy: many(trafficFinesInApp, {
    relationName: 'trafficFinesInApp_createdBy_usersInApp_id',
  }),
  trafficFinesInApps_updatedBy: many(trafficFinesInApp, {
    relationName: 'trafficFinesInApp_updatedBy_usersInApp_id',
  }),
  learnerAddressesInApps_createdBy: many(learnerAddressesInApp, {
    relationName: 'learnerAddressesInApp_createdBy_usersInApp_id',
  }),
  learnerAddressesInApps_updatedBy: many(learnerAddressesInApp, {
    relationName: 'learnerAddressesInApp_updatedBy_usersInApp_id',
  }),
  guardiansInApps_createdBy: many(guardiansInApp, {
    relationName: 'guardiansInApp_createdBy_usersInApp_id',
  }),
  guardiansInApps_updatedBy: many(guardiansInApp, {
    relationName: 'guardiansInApp_updatedBy_usersInApp_id',
  }),
  guardiansInApps_userId: many(guardiansInApp, {
    relationName: 'guardiansInApp_userId_usersInApp_id',
  }),
  learnerDocumentsInApps_createdBy: many(learnerDocumentsInApp, {
    relationName: 'learnerDocumentsInApp_createdBy_usersInApp_id',
  }),
  learnerDocumentsInApps_updatedBy: many(learnerDocumentsInApp, {
    relationName: 'learnerDocumentsInApp_updatedBy_usersInApp_id',
  }),
  learnerDocumentsInApps_verifiedBy: many(learnerDocumentsInApp, {
    relationName: 'learnerDocumentsInApp_verifiedBy_usersInApp_id',
  }),
  coursesInApps_createdBy: many(coursesInApp, {
    relationName: 'coursesInApp_createdBy_usersInApp_id',
  }),
  coursesInApps_updatedBy: many(coursesInApp, {
    relationName: 'coursesInApp_updatedBy_usersInApp_id',
  }),
  coursePriceHistoryInApps: many(coursePriceHistoryInApp),
  enrollmentAgreementsInApps_createdBy: many(enrollmentAgreementsInApp, {
    relationName: 'enrollmentAgreementsInApp_createdBy_usersInApp_id',
  }),
  enrollmentAgreementsInApps_updatedBy: many(enrollmentAgreementsInApp, {
    relationName: 'enrollmentAgreementsInApp_updatedBy_usersInApp_id',
  }),
  enrollmentInstallmentsInApps_createdBy: many(enrollmentInstallmentsInApp, {
    relationName: 'enrollmentInstallmentsInApp_createdBy_usersInApp_id',
  }),
  enrollmentInstallmentsInApps_updatedBy: many(enrollmentInstallmentsInApp, {
    relationName: 'enrollmentInstallmentsInApp_updatedBy_usersInApp_id',
  }),
  lessonsInApps_bookedBy: many(lessonsInApp, {
    relationName: 'lessonsInApp_bookedBy_usersInApp_id',
  }),
  lessonsInApps_cancelledBy: many(lessonsInApp, {
    relationName: 'lessonsInApp_cancelledBy_usersInApp_id',
  }),
  lessonsInApps_createdBy: many(lessonsInApp, {
    relationName: 'lessonsInApp_createdBy_usersInApp_id',
  }),
  lessonsInApps_updatedBy: many(lessonsInApp, {
    relationName: 'lessonsInApp_updatedBy_usersInApp_id',
  }),
  enrollmentsInApps_createdBy: many(enrollmentsInApp, {
    relationName: 'enrollmentsInApp_createdBy_usersInApp_id',
  }),
  enrollmentsInApps_updatedBy: many(enrollmentsInApp, {
    relationName: 'enrollmentsInApp_updatedBy_usersInApp_id',
  }),
  lessonEventsInApps: many(lessonEventsInApp),
  classSessionsInApps_createdBy: many(classSessionsInApp, {
    relationName: 'classSessionsInApp_createdBy_usersInApp_id',
  }),
  classSessionsInApps_updatedBy: many(classSessionsInApp, {
    relationName: 'classSessionsInApp_updatedBy_usersInApp_id',
  }),
  disruptionsInApps_createdBy: many(disruptionsInApp, {
    relationName: 'disruptionsInApp_createdBy_usersInApp_id',
  }),
  disruptionsInApps_updatedBy: many(disruptionsInApp, {
    relationName: 'disruptionsInApp_updatedBy_usersInApp_id',
  }),
  lessonReportsInApps_createdBy: many(lessonReportsInApp, {
    relationName: 'lessonReportsInApp_createdBy_usersInApp_id',
  }),
  lessonReportsInApps_updatedBy: many(lessonReportsInApp, {
    relationName: 'lessonReportsInApp_updatedBy_usersInApp_id',
  }),
  questionsInApps_createdBy: many(questionsInApp, {
    relationName: 'questionsInApp_createdBy_usersInApp_id',
  }),
  questionsInApps_updatedBy: many(questionsInApp, {
    relationName: 'questionsInApp_updatedBy_usersInApp_id',
  }),
  licencesInApps_createdBy: many(licencesInApp, {
    relationName: 'licencesInApp_createdBy_usersInApp_id',
  }),
  licencesInApps_updatedBy: many(licencesInApp, {
    relationName: 'licencesInApp_updatedBy_usersInApp_id',
  }),
  licenceJourneysInApps_assignedStaffId: many(licenceJourneysInApp, {
    relationName: 'licenceJourneysInApp_assignedStaffId_usersInApp_id',
  }),
  licenceJourneysInApps_createdBy: many(licenceJourneysInApp, {
    relationName: 'licenceJourneysInApp_createdBy_usersInApp_id',
  }),
  licenceJourneysInApps_updatedBy: many(licenceJourneysInApp, {
    relationName: 'licenceJourneysInApp_updatedBy_usersInApp_id',
  }),
  licenceJourneyEventsInApps: many(licenceJourneyEventsInApp),
  rtoTestsInApps_createdBy: many(rtoTestsInApp, {
    relationName: 'rtoTestsInApp_createdBy_usersInApp_id',
  }),
  rtoTestsInApps_updatedBy: many(rtoTestsInApp, {
    relationName: 'rtoTestsInApp_updatedBy_usersInApp_id',
  }),
  invoicesInApps_createdBy: many(invoicesInApp, {
    relationName: 'invoicesInApp_createdBy_usersInApp_id',
  }),
  invoicesInApps_issuedBy: many(invoicesInApp, {
    relationName: 'invoicesInApp_issuedBy_usersInApp_id',
  }),
  invoicesInApps_updatedBy: many(invoicesInApp, {
    relationName: 'invoicesInApp_updatedBy_usersInApp_id',
  }),
  paymentAllocationsInApps: many(paymentAllocationsInApp),
  creditNotesInApps: many(creditNotesInApp),
  refundsInApps: many(refundsInApp),
  payrollPeriodsInApps_createdBy: many(payrollPeriodsInApp, {
    relationName: 'payrollPeriodsInApp_createdBy_usersInApp_id',
  }),
  payrollPeriodsInApps_finalizedBy: many(payrollPeriodsInApp, {
    relationName: 'payrollPeriodsInApp_finalizedBy_usersInApp_id',
  }),
  payrollPeriodsInApps_updatedBy: many(payrollPeriodsInApp, {
    relationName: 'payrollPeriodsInApp_updatedBy_usersInApp_id',
  }),
  paymentsInApps_createdBy: many(paymentsInApp, {
    relationName: 'paymentsInApp_createdBy_usersInApp_id',
  }),
  paymentsInApps_receivedBy: many(paymentsInApp, {
    relationName: 'paymentsInApp_receivedBy_usersInApp_id',
  }),
  paymentsInApps_updatedBy: many(paymentsInApp, {
    relationName: 'paymentsInApp_updatedBy_usersInApp_id',
  }),
  payrollEntriesInApps_createdBy: many(payrollEntriesInApp, {
    relationName: 'payrollEntriesInApp_createdBy_usersInApp_id',
  }),
  payrollEntriesInApps_updatedBy: many(payrollEntriesInApp, {
    relationName: 'payrollEntriesInApp_updatedBy_usersInApp_id',
  }),
  notificationsInApps: many(notificationsInApp),
  pushSubscriptionsInApps: many(pushSubscriptionsInApp),
  auditLogsInApps: many(auditLogsInApp),
  platformAdminsInApps_createdBy: many(platformAdminsInApp, {
    relationName: 'platformAdminsInApp_createdBy_usersInApp_id',
  }),
  platformAdminsInApps_userId: many(platformAdminsInApp, {
    relationName: 'platformAdminsInApp_userId_usersInApp_id',
  }),
  tenantsInApps: many(tenantsInApp),
  membershipRolesInApps: many(membershipRolesInApp),
  notificationPreferencesInApps: many(notificationPreferencesInApp),
  settingsInApps: many(settingsInApp),
  classAttendancesInApps: many(classAttendancesInApp),
  disruptionImpactsInApps: many(disruptionImpactsInApp),
  tenantMembershipsInApps_createdBy: many(tenantMembershipsInApp, {
    relationName: 'tenantMembershipsInApp_createdBy_usersInApp_id',
  }),
  tenantMembershipsInApps_invitedBy: many(tenantMembershipsInApp, {
    relationName: 'tenantMembershipsInApp_invitedBy_usersInApp_id',
  }),
  tenantMembershipsInApps_updatedBy: many(tenantMembershipsInApp, {
    relationName: 'tenantMembershipsInApp_updatedBy_usersInApp_id',
  }),
  tenantMembershipsInApps_userId: many(tenantMembershipsInApp, {
    relationName: 'tenantMembershipsInApp_userId_usersInApp_id',
  }),
  idempotencyKeysInApps: many(idempotencyKeysInApp),
}));

export const filesInAppRelations = relations(filesInApp, ({ one, many }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [filesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [filesInApp.uploadedBy],
    references: [usersInApp.id],
  }),
  tenantProfileInApps: many(tenantProfileInApp),
  vehicleDocumentsInApps: many(vehicleDocumentsInApp),
  vehicleServiceRecordsInApps: many(vehicleServiceRecordsInApp),
  fuelLogsInApps: many(fuelLogsInApp),
  trafficFinesInApps: many(trafficFinesInApp),
  learnerDocumentsInApps: many(learnerDocumentsInApp),
  enrollmentAgreementsInApps_tenantId: many(enrollmentAgreementsInApp, {
    relationName: 'enrollmentAgreementsInApp_tenantId_filesInApp_tenantId',
  }),
  enrollmentAgreementsInApps_tenantId: many(enrollmentAgreementsInApp, {
    relationName: 'enrollmentAgreementsInApp_tenantId_filesInApp_tenantId',
  }),
  questionsInApps: many(questionsInApp),
  licencesInApps: many(licencesInApp),
  invoicesInApps: many(invoicesInApp),
  creditNotesInApps: many(creditNotesInApp),
  payrollEntriesInApps: many(payrollEntriesInApp),
}));

export const tenantsInAppRelations = relations(tenantsInApp, ({ one, many }) => ({
  filesInApps: many(filesInApp),
  accessTokensInApps: many(accessTokensInApp),
  tenantProfileInApps: many(tenantProfileInApp),
  instructorsInApps: many(instructorsInApp),
  instructorPayRatesInApps: many(instructorPayRatesInApp),
  shiftTemplatesInApps: many(shiftTemplatesInApp),
  instructorShiftAssignmentsInApps: many(instructorShiftAssignmentsInApp),
  vehicleDocumentsInApps: many(vehicleDocumentsInApp),
  vehicleIncidentsInApps: many(vehicleIncidentsInApp),
  vehicleServiceRecordsInApps: many(vehicleServiceRecordsInApp),
  fuelLogsInApps: many(fuelLogsInApp),
  instructorLeavesInApps: many(instructorLeavesInApp),
  vehiclesInApps: many(vehiclesInApp),
  enquiryActivitiesInApps: many(enquiryActivitiesInApp),
  enquiriesInApps: many(enquiriesInApp),
  learnersInApps: many(learnersInApp),
  vehicleUsageLogsInApps: many(vehicleUsageLogsInApp),
  trafficFinesInApps: many(trafficFinesInApp),
  learnerAddressesInApps: many(learnerAddressesInApp),
  guardiansInApps: many(guardiansInApp),
  learnerDocumentsInApps: many(learnerDocumentsInApp),
  coursesInApps: many(coursesInApp),
  coursePriceHistoryInApps: many(coursePriceHistoryInApp),
  enrollmentEntitlementsInApps: many(enrollmentEntitlementsInApp),
  enrollmentAgreementsInApps: many(enrollmentAgreementsInApp),
  enrollmentInstallmentsInApps: many(enrollmentInstallmentsInApp),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
  courseComponentsInApps: many(courseComponentsInApp),
  resourceReservationsInApps: many(resourceReservationsInApp),
  lessonEventsInApps: many(lessonEventsInApp),
  classSessionsInApps: many(classSessionsInApp),
  disruptionsInApps: many(disruptionsInApp),
  skillsInApps: many(skillsInApp),
  lessonReportsInApps: many(lessonReportsInApp),
  questionsInApps: many(questionsInApp),
  questionOptionsInApps: many(questionOptionsInApp),
  practiceAttemptsInApps: many(practiceAttemptsInApp),
  licencesInApps: many(licencesInApp),
  licenceJourneysInApps: many(licenceJourneysInApp),
  licenceJourneyEventsInApps: many(licenceJourneyEventsInApp),
  rtoTestsInApps: many(rtoTestsInApp),
  invoicesInApps: many(invoicesInApp),
  paymentAllocationsInApps: many(paymentAllocationsInApp),
  creditNotesInApps: many(creditNotesInApp),
  refundsInApps: many(refundsInApp),
  payrollPeriodsInApps: many(payrollPeriodsInApp),
  invoiceLinesInApps: many(invoiceLinesInApp),
  paymentsInApps: many(paymentsInApp),
  payrollEntriesInApps: many(payrollEntriesInApp),
  payrollEntryLinesInApps: many(payrollEntryLinesInApp),
  notificationsInApps: many(notificationsInApp),
  pushSubscriptionsInApps: many(pushSubscriptionsInApp),
  reviewsInApps: many(reviewsInApp),
  outboxEventsInApps: many(outboxEventsInApp),
  auditLogsInApps: many(auditLogsInApp),
  usersInApp: one(usersInApp, {
    fields: [tenantsInApp.createdByUserId],
    references: [usersInApp.id],
  }),
  plansInApp: one(plansInApp, {
    fields: [tenantsInApp.planId],
    references: [plansInApp.id],
  }),
  instructorVehicleQualificationsInApps: many(instructorVehicleQualificationsInApp),
  documentSequencesInApps: many(documentSequencesInApp),
  lessonSkillAssessmentsInApps: many(lessonSkillAssessmentsInApp),
  notificationPreferencesInApps: many(notificationPreferencesInApp),
  settingsInApps: many(settingsInApp),
  classAttendancesInApps: many(classAttendancesInApp),
  practiceAttemptAnswersInApps: many(practiceAttemptAnswersInApp),
  learnerGuardiansInApps: many(learnerGuardiansInApp),
  disruptionImpactsInApps: many(disruptionImpactsInApp),
  tenantMembershipsInApps: many(tenantMembershipsInApp),
  idempotencyKeysInApps: many(idempotencyKeysInApp),
}));

export const authSessionsInAppRelations = relations(authSessionsInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [authSessionsInApp.userId],
    references: [usersInApp.id],
  }),
}));

export const accessTokensInAppRelations = relations(accessTokensInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [accessTokensInApp.createdBy],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [accessTokensInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const tenantProfileInAppRelations = relations(tenantProfileInApp, ({ one }) => ({
  filesInApp: one(filesInApp, {
    fields: [tenantProfileInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [tenantProfileInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [tenantProfileInApp.updatedBy],
    references: [usersInApp.id],
  }),
}));

export const instructorsInAppRelations = relations(instructorsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [instructorsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'instructorsInApp_createdBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [instructorsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [instructorsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'instructorsInApp_updatedBy_usersInApp_id',
  }),
  usersInApp_userId: one(usersInApp, {
    fields: [instructorsInApp.userId],
    references: [usersInApp.id],
    relationName: 'instructorsInApp_userId_usersInApp_id',
  }),
  instructorPayRatesInApps: many(instructorPayRatesInApp),
  instructorShiftAssignmentsInApps: many(instructorShiftAssignmentsInApp),
  instructorLeavesInApps: many(instructorLeavesInApp),
  trafficFinesInApps: many(trafficFinesInApp),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
  resourceReservationsInApps: many(resourceReservationsInApp),
  classSessionsInApps: many(classSessionsInApp),
  lessonReportsInApps: many(lessonReportsInApp),
  payrollEntriesInApps: many(payrollEntriesInApp),
  instructorVehicleQualificationsInApps: many(instructorVehicleQualificationsInApp),
}));

export const instructorPayRatesInAppRelations = relations(instructorPayRatesInApp, ({ one }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [instructorPayRatesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'instructorPayRatesInApp_createdBy_usersInApp_id',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [instructorPayRatesInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [instructorPayRatesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [instructorPayRatesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'instructorPayRatesInApp_updatedBy_usersInApp_id',
  }),
}));

export const shiftTemplatesInAppRelations = relations(shiftTemplatesInApp, ({ one, many }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [shiftTemplatesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  instructorShiftAssignmentsInApps: many(instructorShiftAssignmentsInApp),
}));

export const instructorShiftAssignmentsInAppRelations = relations(
  instructorShiftAssignmentsInApp,
  ({ one }) => ({
    usersInApp_createdBy: one(usersInApp, {
      fields: [instructorShiftAssignmentsInApp.createdBy],
      references: [usersInApp.id],
      relationName: 'instructorShiftAssignmentsInApp_createdBy_usersInApp_id',
    }),
    instructorsInApp: one(instructorsInApp, {
      fields: [instructorShiftAssignmentsInApp.tenantId],
      references: [instructorsInApp.tenantId],
    }),
    shiftTemplatesInApp: one(shiftTemplatesInApp, {
      fields: [instructorShiftAssignmentsInApp.tenantId],
      references: [shiftTemplatesInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [instructorShiftAssignmentsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp_updatedBy: one(usersInApp, {
      fields: [instructorShiftAssignmentsInApp.updatedBy],
      references: [usersInApp.id],
      relationName: 'instructorShiftAssignmentsInApp_updatedBy_usersInApp_id',
    }),
  }),
);

export const vehicleDocumentsInAppRelations = relations(vehicleDocumentsInApp, ({ one }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [vehicleDocumentsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'vehicleDocumentsInApp_createdBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [vehicleDocumentsInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [vehicleDocumentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [vehicleDocumentsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'vehicleDocumentsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [vehicleDocumentsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
}));

export const vehiclesInAppRelations = relations(vehiclesInApp, ({ one, many }) => ({
  vehicleDocumentsInApps: many(vehicleDocumentsInApp),
  vehicleIncidentsInApps: many(vehicleIncidentsInApp),
  vehicleServiceRecordsInApps: many(vehicleServiceRecordsInApp),
  fuelLogsInApps: many(fuelLogsInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [vehiclesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'vehiclesInApp_createdBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [vehiclesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [vehiclesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'vehiclesInApp_updatedBy_usersInApp_id',
  }),
  vehicleUsageLogsInApps: many(vehicleUsageLogsInApp),
  trafficFinesInApps: many(trafficFinesInApp),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
  resourceReservationsInApps: many(resourceReservationsInApp),
  rtoTestsInApps: many(rtoTestsInApp),
}));

export const vehicleIncidentsInAppRelations = relations(vehicleIncidentsInApp, ({ one, many }) => ({
  usersInApp_acknowledgedBy: one(usersInApp, {
    fields: [vehicleIncidentsInApp.acknowledgedBy],
    references: [usersInApp.id],
    relationName: 'vehicleIncidentsInApp_acknowledgedBy_usersInApp_id',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [vehicleIncidentsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'vehicleIncidentsInApp_createdBy_usersInApp_id',
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [vehicleIncidentsInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  usersInApp_reportedBy: one(usersInApp, {
    fields: [vehicleIncidentsInApp.reportedBy],
    references: [usersInApp.id],
    relationName: 'vehicleIncidentsInApp_reportedBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [vehicleIncidentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [vehicleIncidentsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'vehicleIncidentsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [vehicleIncidentsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
  vehicleServiceRecordsInApps: many(vehicleServiceRecordsInApp),
  resourceReservationsInApps: many(resourceReservationsInApp),
  disruptionsInApps: many(disruptionsInApp),
}));

export const lessonsInAppRelations = relations(lessonsInApp, ({ one, many }) => ({
  vehicleIncidentsInApps: many(vehicleIncidentsInApp),
  trafficFinesInApps: many(trafficFinesInApp),
  usersInApp_bookedBy: one(usersInApp, {
    fields: [lessonsInApp.bookedBy],
    references: [usersInApp.id],
    relationName: 'lessonsInApp_bookedBy_usersInApp_id',
  }),
  usersInApp_cancelledBy: one(usersInApp, {
    fields: [lessonsInApp.cancelledBy],
    references: [usersInApp.id],
    relationName: 'lessonsInApp_cancelledBy_usersInApp_id',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [lessonsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'lessonsInApp_createdBy_usersInApp_id',
  }),
  enquiriesInApp: one(enquiriesInApp, {
    fields: [lessonsInApp.tenantId],
    references: [enquiriesInApp.tenantId],
  }),
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [lessonsInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
    relationName: 'lessonsInApp_tenantId_enrollmentsInApp_tenantId',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [lessonsInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [lessonsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  learnerAddressesInApp: one(learnerAddressesInApp, {
    fields: [lessonsInApp.tenantId],
    references: [learnerAddressesInApp.tenantId],
  }),
  rtoTestsInApp: one(rtoTestsInApp, {
    fields: [lessonsInApp.tenantId],
    references: [rtoTestsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [lessonsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [lessonsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'lessonsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [lessonsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
  enrollmentsInApps: many(enrollmentsInApp, {
    relationName: 'enrollmentsInApp_tenantId_lessonsInApp_tenantId',
  }),
  resourceReservationsInApps: many(resourceReservationsInApp),
  lessonEventsInApps: many(lessonEventsInApp),
  lessonReportsInApps: many(lessonReportsInApp),
  invoiceLinesInApps: many(invoiceLinesInApp),
  payrollEntryLinesInApps: many(payrollEntryLinesInApp),
  disruptionImpactsInApps: many(disruptionImpactsInApp),
}));

export const vehicleServiceRecordsInAppRelations = relations(
  vehicleServiceRecordsInApp,
  ({ one, many }) => ({
    filesInApp: one(filesInApp, {
      fields: [vehicleServiceRecordsInApp.tenantId],
      references: [filesInApp.tenantId],
    }),
    usersInApp_createdBy: one(usersInApp, {
      fields: [vehicleServiceRecordsInApp.createdBy],
      references: [usersInApp.id],
      relationName: 'vehicleServiceRecordsInApp_createdBy_usersInApp_id',
    }),
    vehicleIncidentsInApp: one(vehicleIncidentsInApp, {
      fields: [vehicleServiceRecordsInApp.tenantId],
      references: [vehicleIncidentsInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [vehicleServiceRecordsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp_updatedBy: one(usersInApp, {
      fields: [vehicleServiceRecordsInApp.updatedBy],
      references: [usersInApp.id],
      relationName: 'vehicleServiceRecordsInApp_updatedBy_usersInApp_id',
    }),
    vehiclesInApp: one(vehiclesInApp, {
      fields: [vehicleServiceRecordsInApp.tenantId],
      references: [vehiclesInApp.tenantId],
    }),
    resourceReservationsInApps: many(resourceReservationsInApp),
  }),
);

export const fuelLogsInAppRelations = relations(fuelLogsInApp, ({ one }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [fuelLogsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'fuelLogsInApp_createdBy_usersInApp_id',
  }),
  usersInApp_filledBy: one(usersInApp, {
    fields: [fuelLogsInApp.filledBy],
    references: [usersInApp.id],
    relationName: 'fuelLogsInApp_filledBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [fuelLogsInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [fuelLogsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [fuelLogsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'fuelLogsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [fuelLogsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
}));

export const instructorLeavesInAppRelations = relations(instructorLeavesInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [instructorLeavesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'instructorLeavesInApp_createdBy_usersInApp_id',
  }),
  usersInApp_decidedBy: one(usersInApp, {
    fields: [instructorLeavesInApp.decidedBy],
    references: [usersInApp.id],
    relationName: 'instructorLeavesInApp_decidedBy_usersInApp_id',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [instructorLeavesInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  usersInApp_requestedBy: one(usersInApp, {
    fields: [instructorLeavesInApp.requestedBy],
    references: [usersInApp.id],
    relationName: 'instructorLeavesInApp_requestedBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [instructorLeavesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [instructorLeavesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'instructorLeavesInApp_updatedBy_usersInApp_id',
  }),
  resourceReservationsInApps: many(resourceReservationsInApp),
  disruptionsInApps: many(disruptionsInApp),
}));

export const enquiryActivitiesInAppRelations = relations(enquiryActivitiesInApp, ({ one }) => ({
  enquiriesInApp: one(enquiriesInApp, {
    fields: [enquiryActivitiesInApp.tenantId],
    references: [enquiriesInApp.tenantId],
  }),
  usersInApp: one(usersInApp, {
    fields: [enquiryActivitiesInApp.performedBy],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [enquiryActivitiesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const enquiriesInAppRelations = relations(enquiriesInApp, ({ one, many }) => ({
  enquiryActivitiesInApps: many(enquiryActivitiesInApp),
  usersInApp_assignedTo: one(usersInApp, {
    fields: [enquiriesInApp.assignedTo],
    references: [usersInApp.id],
    relationName: 'enquiriesInApp_assignedTo_usersInApp_id',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [enquiriesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'enquiriesInApp_createdBy_usersInApp_id',
  }),
  coursesInApp: one(coursesInApp, {
    fields: [enquiriesInApp.tenantId],
    references: [coursesInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [enquiriesInApp.tenantId],
    references: [learnersInApp.tenantId],
    relationName: 'enquiriesInApp_tenantId_learnersInApp_tenantId',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [enquiriesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [enquiriesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'enquiriesInApp_updatedBy_usersInApp_id',
  }),
  learnersInApps: many(learnersInApp, {
    relationName: 'learnersInApp_tenantId_enquiriesInApp_tenantId',
  }),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
}));

export const coursesInAppRelations = relations(coursesInApp, ({ one, many }) => ({
  enquiriesInApps: many(enquiriesInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [coursesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'coursesInApp_createdBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [coursesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [coursesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'coursesInApp_updatedBy_usersInApp_id',
  }),
  coursePriceHistoryInApps: many(coursePriceHistoryInApp),
  enrollmentsInApps: many(enrollmentsInApp),
  courseComponentsInApps: many(courseComponentsInApp),
}));

export const learnersInAppRelations = relations(learnersInApp, ({ one, many }) => ({
  enquiriesInApps: many(enquiriesInApp, {
    relationName: 'enquiriesInApp_tenantId_learnersInApp_tenantId',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [learnersInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'learnersInApp_createdBy_usersInApp_id',
  }),
  enquiriesInApp: one(enquiriesInApp, {
    fields: [learnersInApp.tenantId],
    references: [enquiriesInApp.tenantId],
    relationName: 'learnersInApp_tenantId_enquiriesInApp_tenantId',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [learnersInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [learnersInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'learnersInApp_updatedBy_usersInApp_id',
  }),
  usersInApp_userId: one(usersInApp, {
    fields: [learnersInApp.userId],
    references: [usersInApp.id],
    relationName: 'learnersInApp_userId_usersInApp_id',
  }),
  trafficFinesInApps: many(trafficFinesInApp),
  learnerAddressesInApps: many(learnerAddressesInApp),
  learnerDocumentsInApps: many(learnerDocumentsInApp),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
  resourceReservationsInApps: many(resourceReservationsInApp),
  practiceAttemptsInApps: many(practiceAttemptsInApp),
  licencesInApps: many(licencesInApp),
  licenceJourneysInApps: many(licenceJourneysInApp),
  invoicesInApps: many(invoicesInApp),
  paymentsInApps: many(paymentsInApp),
  reviewsInApps: many(reviewsInApp),
  classAttendancesInApps: many(classAttendancesInApp),
  learnerGuardiansInApps: many(learnerGuardiansInApp),
}));

export const vehicleUsageLogsInAppRelations = relations(vehicleUsageLogsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [vehicleUsageLogsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'vehicleUsageLogsInApp_createdBy_usersInApp_id',
  }),
  usersInApp_driverUserId: one(usersInApp, {
    fields: [vehicleUsageLogsInApp.driverUserId],
    references: [usersInApp.id],
    relationName: 'vehicleUsageLogsInApp_driverUserId_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [vehicleUsageLogsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [vehicleUsageLogsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'vehicleUsageLogsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [vehicleUsageLogsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
  trafficFinesInApps: many(trafficFinesInApp),
}));

export const trafficFinesInAppRelations = relations(trafficFinesInApp, ({ one, many }) => ({
  instructorsInApp: one(instructorsInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  usersInApp_attributedUserId: one(usersInApp, {
    fields: [trafficFinesInApp.attributedUserId],
    references: [usersInApp.id],
    relationName: 'trafficFinesInApp_attributedUserId_usersInApp_id',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [trafficFinesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'trafficFinesInApp_createdBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  invoiceLinesInApp: one(invoiceLinesInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [invoiceLinesInApp.tenantId],
    relationName: 'trafficFinesInApp_tenantId_invoiceLinesInApp_tenantId',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [trafficFinesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'trafficFinesInApp_updatedBy_usersInApp_id',
  }),
  vehicleUsageLogsInApp: one(vehicleUsageLogsInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [vehicleUsageLogsInApp.tenantId],
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [trafficFinesInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
  invoiceLinesInApps: many(invoiceLinesInApp, {
    relationName: 'invoiceLinesInApp_tenantId_trafficFinesInApp_tenantId',
  }),
}));

export const invoiceLinesInAppRelations = relations(invoiceLinesInApp, ({ one, many }) => ({
  trafficFinesInApps: many(trafficFinesInApp, {
    relationName: 'trafficFinesInApp_tenantId_invoiceLinesInApp_tenantId',
  }),
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
  }),
  invoicesInApp: one(invoicesInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [invoicesInApp.tenantId],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  licenceJourneysInApp: one(licenceJourneysInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [licenceJourneysInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  trafficFinesInApp: one(trafficFinesInApp, {
    fields: [invoiceLinesInApp.tenantId],
    references: [trafficFinesInApp.tenantId],
    relationName: 'invoiceLinesInApp_tenantId_trafficFinesInApp_tenantId',
  }),
}));

export const learnerAddressesInAppRelations = relations(learnerAddressesInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [learnerAddressesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'learnerAddressesInApp_createdBy_usersInApp_id',
  }),
  learnersInApp: one(learnersInApp, {
    fields: [learnerAddressesInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [learnerAddressesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [learnerAddressesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'learnerAddressesInApp_updatedBy_usersInApp_id',
  }),
  lessonsInApps: many(lessonsInApp),
  enrollmentsInApps: many(enrollmentsInApp),
}));

export const guardiansInAppRelations = relations(guardiansInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [guardiansInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'guardiansInApp_createdBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [guardiansInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [guardiansInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'guardiansInApp_updatedBy_usersInApp_id',
  }),
  usersInApp_userId: one(usersInApp, {
    fields: [guardiansInApp.userId],
    references: [usersInApp.id],
    relationName: 'guardiansInApp_userId_usersInApp_id',
  }),
  enrollmentAgreementsInApps: many(enrollmentAgreementsInApp),
  paymentsInApps: many(paymentsInApp),
  learnerGuardiansInApps: many(learnerGuardiansInApp),
}));

export const learnerDocumentsInAppRelations = relations(learnerDocumentsInApp, ({ one }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [learnerDocumentsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'learnerDocumentsInApp_createdBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [learnerDocumentsInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [learnerDocumentsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [learnerDocumentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [learnerDocumentsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'learnerDocumentsInApp_updatedBy_usersInApp_id',
  }),
  usersInApp_verifiedBy: one(usersInApp, {
    fields: [learnerDocumentsInApp.verifiedBy],
    references: [usersInApp.id],
    relationName: 'learnerDocumentsInApp_verifiedBy_usersInApp_id',
  }),
}));

export const coursePriceHistoryInAppRelations = relations(coursePriceHistoryInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [coursePriceHistoryInApp.changedBy],
    references: [usersInApp.id],
  }),
  coursesInApp: one(coursesInApp, {
    fields: [coursePriceHistoryInApp.tenantId],
    references: [coursesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [coursePriceHistoryInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const enrollmentEntitlementsInAppRelations = relations(
  enrollmentEntitlementsInApp,
  ({ one }) => ({
    enrollmentsInApp: one(enrollmentsInApp, {
      fields: [enrollmentEntitlementsInApp.tenantId],
      references: [enrollmentsInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [enrollmentEntitlementsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
  }),
);

export const enrollmentsInAppRelations = relations(enrollmentsInApp, ({ one, many }) => ({
  enrollmentEntitlementsInApps: many(enrollmentEntitlementsInApp),
  enrollmentAgreementsInApps: many(enrollmentAgreementsInApp),
  enrollmentInstallmentsInApps: many(enrollmentInstallmentsInApp),
  lessonsInApps: many(lessonsInApp, {
    relationName: 'lessonsInApp_tenantId_enrollmentsInApp_tenantId',
  }),
  coursesInApp: one(coursesInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [coursesInApp.tenantId],
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [enrollmentsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'enrollmentsInApp_createdBy_usersInApp_id',
  }),
  learnersInApp: one(learnersInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  learnerAddressesInApp: one(learnerAddressesInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [learnerAddressesInApp.tenantId],
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
  enquiriesInApp: one(enquiriesInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [enquiriesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [enrollmentsInApp.tenantId],
    references: [lessonsInApp.tenantId],
    relationName: 'enrollmentsInApp_tenantId_lessonsInApp_tenantId',
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [enrollmentsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'enrollmentsInApp_updatedBy_usersInApp_id',
  }),
  licenceJourneysInApps: many(licenceJourneysInApp),
  invoicesInApps: many(invoicesInApp),
  invoiceLinesInApps: many(invoiceLinesInApp),
  reviewsInApps: many(reviewsInApp),
  classAttendancesInApps: many(classAttendancesInApp),
}));

export const enrollmentAgreementsInAppRelations = relations(
  enrollmentAgreementsInApp,
  ({ one }) => ({
    usersInApp_createdBy: one(usersInApp, {
      fields: [enrollmentAgreementsInApp.createdBy],
      references: [usersInApp.id],
      relationName: 'enrollmentAgreementsInApp_createdBy_usersInApp_id',
    }),
    enrollmentsInApp: one(enrollmentsInApp, {
      fields: [enrollmentAgreementsInApp.tenantId],
      references: [enrollmentsInApp.tenantId],
    }),
    guardiansInApp: one(guardiansInApp, {
      fields: [enrollmentAgreementsInApp.tenantId],
      references: [guardiansInApp.tenantId],
    }),
    filesInApp_tenantId: one(filesInApp, {
      fields: [enrollmentAgreementsInApp.tenantId],
      references: [filesInApp.tenantId],
      relationName: 'enrollmentAgreementsInApp_tenantId_filesInApp_tenantId',
    }),
    filesInApp_tenantId: one(filesInApp, {
      fields: [enrollmentAgreementsInApp.tenantId],
      references: [filesInApp.tenantId],
      relationName: 'enrollmentAgreementsInApp_tenantId_filesInApp_tenantId',
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [enrollmentAgreementsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp_updatedBy: one(usersInApp, {
      fields: [enrollmentAgreementsInApp.updatedBy],
      references: [usersInApp.id],
      relationName: 'enrollmentAgreementsInApp_updatedBy_usersInApp_id',
    }),
  }),
);

export const enrollmentInstallmentsInAppRelations = relations(
  enrollmentInstallmentsInApp,
  ({ one }) => ({
    usersInApp_createdBy: one(usersInApp, {
      fields: [enrollmentInstallmentsInApp.createdBy],
      references: [usersInApp.id],
      relationName: 'enrollmentInstallmentsInApp_createdBy_usersInApp_id',
    }),
    enrollmentsInApp: one(enrollmentsInApp, {
      fields: [enrollmentInstallmentsInApp.tenantId],
      references: [enrollmentsInApp.tenantId],
    }),
    invoicesInApp: one(invoicesInApp, {
      fields: [enrollmentInstallmentsInApp.tenantId],
      references: [invoicesInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [enrollmentInstallmentsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp_updatedBy: one(usersInApp, {
      fields: [enrollmentInstallmentsInApp.updatedBy],
      references: [usersInApp.id],
      relationName: 'enrollmentInstallmentsInApp_updatedBy_usersInApp_id',
    }),
  }),
);

export const invoicesInAppRelations = relations(invoicesInApp, ({ one, many }) => ({
  enrollmentInstallmentsInApps: many(enrollmentInstallmentsInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [invoicesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'invoicesInApp_createdBy_usersInApp_id',
  }),
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [invoicesInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
  }),
  usersInApp_issuedBy: one(usersInApp, {
    fields: [invoicesInApp.issuedBy],
    references: [usersInApp.id],
    relationName: 'invoicesInApp_issuedBy_usersInApp_id',
  }),
  learnersInApp: one(learnersInApp, {
    fields: [invoicesInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  filesInApp: one(filesInApp, {
    fields: [invoicesInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [invoicesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [invoicesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'invoicesInApp_updatedBy_usersInApp_id',
  }),
  paymentAllocationsInApps: many(paymentAllocationsInApp),
  creditNotesInApps: many(creditNotesInApp),
  invoiceLinesInApps: many(invoiceLinesInApp),
}));

export const rtoTestsInAppRelations = relations(rtoTestsInApp, ({ one, many }) => ({
  lessonsInApps: many(lessonsInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [rtoTestsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'rtoTestsInApp_createdBy_usersInApp_id',
  }),
  licenceJourneysInApp: one(licenceJourneysInApp, {
    fields: [rtoTestsInApp.tenantId],
    references: [licenceJourneysInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [rtoTestsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [rtoTestsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'rtoTestsInApp_updatedBy_usersInApp_id',
  }),
  vehiclesInApp: one(vehiclesInApp, {
    fields: [rtoTestsInApp.tenantId],
    references: [vehiclesInApp.tenantId],
  }),
}));

export const courseComponentsInAppRelations = relations(courseComponentsInApp, ({ one }) => ({
  coursesInApp: one(coursesInApp, {
    fields: [courseComponentsInApp.tenantId],
    references: [coursesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [courseComponentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const resourceReservationsInAppRelations = relations(
  resourceReservationsInApp,
  ({ one }) => ({
    classSessionsInApp: one(classSessionsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [classSessionsInApp.tenantId],
    }),
    instructorsInApp: one(instructorsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [instructorsInApp.tenantId],
    }),
    instructorLeavesInApp: one(instructorLeavesInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [instructorLeavesInApp.tenantId],
    }),
    learnersInApp: one(learnersInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [learnersInApp.tenantId],
    }),
    lessonsInApp: one(lessonsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [lessonsInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    vehiclesInApp: one(vehiclesInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [vehiclesInApp.tenantId],
    }),
    vehicleIncidentsInApp: one(vehicleIncidentsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [vehicleIncidentsInApp.tenantId],
    }),
    vehicleServiceRecordsInApp: one(vehicleServiceRecordsInApp, {
      fields: [resourceReservationsInApp.tenantId],
      references: [vehicleServiceRecordsInApp.tenantId],
    }),
  }),
);

export const classSessionsInAppRelations = relations(classSessionsInApp, ({ one, many }) => ({
  resourceReservationsInApps: many(resourceReservationsInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [classSessionsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'classSessionsInApp_createdBy_usersInApp_id',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [classSessionsInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [classSessionsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [classSessionsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'classSessionsInApp_updatedBy_usersInApp_id',
  }),
  payrollEntryLinesInApps: many(payrollEntryLinesInApp),
  classAttendancesInApps: many(classAttendancesInApp),
}));

export const lessonEventsInAppRelations = relations(lessonEventsInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [lessonEventsInApp.actorUserId],
    references: [usersInApp.id],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [lessonEventsInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [lessonEventsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const disruptionsInAppRelations = relations(disruptionsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [disruptionsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'disruptionsInApp_createdBy_usersInApp_id',
  }),
  instructorLeavesInApp: one(instructorLeavesInApp, {
    fields: [disruptionsInApp.tenantId],
    references: [instructorLeavesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [disruptionsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [disruptionsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'disruptionsInApp_updatedBy_usersInApp_id',
  }),
  vehicleIncidentsInApp: one(vehicleIncidentsInApp, {
    fields: [disruptionsInApp.tenantId],
    references: [vehicleIncidentsInApp.tenantId],
  }),
  disruptionImpactsInApps: many(disruptionImpactsInApp),
}));

export const skillsInAppRelations = relations(skillsInApp, ({ one, many }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [skillsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  lessonSkillAssessmentsInApps: many(lessonSkillAssessmentsInApp),
}));

export const lessonReportsInAppRelations = relations(lessonReportsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [lessonReportsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'lessonReportsInApp_createdBy_usersInApp_id',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [lessonReportsInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [lessonReportsInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [lessonReportsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [lessonReportsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'lessonReportsInApp_updatedBy_usersInApp_id',
  }),
  lessonSkillAssessmentsInApps: many(lessonSkillAssessmentsInApp),
}));

export const questionsInAppRelations = relations(questionsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [questionsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'questionsInApp_createdBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [questionsInApp.imageFileId],
    references: [filesInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [questionsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [questionsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'questionsInApp_updatedBy_usersInApp_id',
  }),
  questionOptionsInApps: many(questionOptionsInApp),
  practiceAttemptAnswersInApps: many(practiceAttemptAnswersInApp),
}));

export const questionOptionsInAppRelations = relations(questionOptionsInApp, ({ one, many }) => ({
  questionsInApp: one(questionsInApp, {
    fields: [questionOptionsInApp.questionId],
    references: [questionsInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [questionOptionsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  practiceAttemptAnswersInApps: many(practiceAttemptAnswersInApp),
}));

export const practiceAttemptsInAppRelations = relations(practiceAttemptsInApp, ({ one, many }) => ({
  learnersInApp: one(learnersInApp, {
    fields: [practiceAttemptsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [practiceAttemptsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  practiceAttemptAnswersInApps: many(practiceAttemptAnswersInApp),
}));

export const licencesInAppRelations = relations(licencesInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [licencesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'licencesInApp_createdBy_usersInApp_id',
  }),
  filesInApp: one(filesInApp, {
    fields: [licencesInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [licencesInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [licencesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [licencesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'licencesInApp_updatedBy_usersInApp_id',
  }),
  licenceJourneysInApps_tenantId: many(licenceJourneysInApp, {
    relationName: 'licenceJourneysInApp_tenantId_licencesInApp_tenantId',
  }),
  licenceJourneysInApps_tenantId: many(licenceJourneysInApp, {
    relationName: 'licenceJourneysInApp_tenantId_licencesInApp_tenantId',
  }),
}));

export const licenceJourneysInAppRelations = relations(licenceJourneysInApp, ({ one, many }) => ({
  usersInApp_assignedStaffId: one(usersInApp, {
    fields: [licenceJourneysInApp.assignedStaffId],
    references: [usersInApp.id],
    relationName: 'licenceJourneysInApp_assignedStaffId_usersInApp_id',
  }),
  usersInApp_createdBy: one(usersInApp, {
    fields: [licenceJourneysInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'licenceJourneysInApp_createdBy_usersInApp_id',
  }),
  licencesInApp_tenantId: one(licencesInApp, {
    fields: [licenceJourneysInApp.tenantId],
    references: [licencesInApp.tenantId],
    relationName: 'licenceJourneysInApp_tenantId_licencesInApp_tenantId',
  }),
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [licenceJourneysInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [licenceJourneysInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  licencesInApp_tenantId: one(licencesInApp, {
    fields: [licenceJourneysInApp.tenantId],
    references: [licencesInApp.tenantId],
    relationName: 'licenceJourneysInApp_tenantId_licencesInApp_tenantId',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [licenceJourneysInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [licenceJourneysInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'licenceJourneysInApp_updatedBy_usersInApp_id',
  }),
  licenceJourneyEventsInApps: many(licenceJourneyEventsInApp),
  rtoTestsInApps: many(rtoTestsInApp),
  invoiceLinesInApps: many(invoiceLinesInApp),
}));

export const licenceJourneyEventsInAppRelations = relations(
  licenceJourneyEventsInApp,
  ({ one }) => ({
    usersInApp: one(usersInApp, {
      fields: [licenceJourneyEventsInApp.changedBy],
      references: [usersInApp.id],
    }),
    licenceJourneysInApp: one(licenceJourneysInApp, {
      fields: [licenceJourneyEventsInApp.tenantId],
      references: [licenceJourneysInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [licenceJourneyEventsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
  }),
);

export const paymentAllocationsInAppRelations = relations(paymentAllocationsInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [paymentAllocationsInApp.createdBy],
    references: [usersInApp.id],
  }),
  invoicesInApp: one(invoicesInApp, {
    fields: [paymentAllocationsInApp.tenantId],
    references: [invoicesInApp.tenantId],
  }),
  paymentsInApp: one(paymentsInApp, {
    fields: [paymentAllocationsInApp.tenantId],
    references: [paymentsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [paymentAllocationsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const paymentsInAppRelations = relations(paymentsInApp, ({ one, many }) => ({
  paymentAllocationsInApps: many(paymentAllocationsInApp),
  refundsInApps: many(refundsInApp),
  usersInApp_createdBy: one(usersInApp, {
    fields: [paymentsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'paymentsInApp_createdBy_usersInApp_id',
  }),
  learnersInApp: one(learnersInApp, {
    fields: [paymentsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  guardiansInApp: one(guardiansInApp, {
    fields: [paymentsInApp.tenantId],
    references: [guardiansInApp.tenantId],
  }),
  usersInApp_receivedBy: one(usersInApp, {
    fields: [paymentsInApp.receivedBy],
    references: [usersInApp.id],
    relationName: 'paymentsInApp_receivedBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [paymentsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [paymentsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'paymentsInApp_updatedBy_usersInApp_id',
  }),
}));

export const creditNotesInAppRelations = relations(creditNotesInApp, ({ one, many }) => ({
  invoicesInApp: one(invoicesInApp, {
    fields: [creditNotesInApp.tenantId],
    references: [invoicesInApp.tenantId],
  }),
  usersInApp: one(usersInApp, {
    fields: [creditNotesInApp.issuedBy],
    references: [usersInApp.id],
  }),
  filesInApp: one(filesInApp, {
    fields: [creditNotesInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [creditNotesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  refundsInApps: many(refundsInApp),
}));

export const refundsInAppRelations = relations(refundsInApp, ({ one }) => ({
  creditNotesInApp: one(creditNotesInApp, {
    fields: [refundsInApp.tenantId],
    references: [creditNotesInApp.tenantId],
  }),
  paymentsInApp: one(paymentsInApp, {
    fields: [refundsInApp.tenantId],
    references: [paymentsInApp.tenantId],
  }),
  usersInApp: one(usersInApp, {
    fields: [refundsInApp.processedBy],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [refundsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const payrollPeriodsInAppRelations = relations(payrollPeriodsInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [payrollPeriodsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'payrollPeriodsInApp_createdBy_usersInApp_id',
  }),
  usersInApp_finalizedBy: one(usersInApp, {
    fields: [payrollPeriodsInApp.finalizedBy],
    references: [usersInApp.id],
    relationName: 'payrollPeriodsInApp_finalizedBy_usersInApp_id',
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [payrollPeriodsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [payrollPeriodsInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'payrollPeriodsInApp_updatedBy_usersInApp_id',
  }),
  payrollEntriesInApps: many(payrollEntriesInApp),
}));

export const payrollEntriesInAppRelations = relations(payrollEntriesInApp, ({ one, many }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [payrollEntriesInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'payrollEntriesInApp_createdBy_usersInApp_id',
  }),
  instructorsInApp: one(instructorsInApp, {
    fields: [payrollEntriesInApp.tenantId],
    references: [instructorsInApp.tenantId],
  }),
  filesInApp: one(filesInApp, {
    fields: [payrollEntriesInApp.tenantId],
    references: [filesInApp.tenantId],
  }),
  payrollPeriodsInApp: one(payrollPeriodsInApp, {
    fields: [payrollEntriesInApp.tenantId],
    references: [payrollPeriodsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [payrollEntriesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp_updatedBy: one(usersInApp, {
    fields: [payrollEntriesInApp.updatedBy],
    references: [usersInApp.id],
    relationName: 'payrollEntriesInApp_updatedBy_usersInApp_id',
  }),
  payrollEntryLinesInApps: many(payrollEntryLinesInApp),
}));

export const payrollEntryLinesInAppRelations = relations(payrollEntryLinesInApp, ({ one }) => ({
  classSessionsInApp: one(classSessionsInApp, {
    fields: [payrollEntryLinesInApp.tenantId],
    references: [classSessionsInApp.tenantId],
  }),
  payrollEntriesInApp: one(payrollEntriesInApp, {
    fields: [payrollEntryLinesInApp.tenantId],
    references: [payrollEntriesInApp.tenantId],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [payrollEntryLinesInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [payrollEntryLinesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const notificationsInAppRelations = relations(notificationsInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [notificationsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [notificationsInApp.userId],
    references: [usersInApp.id],
  }),
}));

export const pushSubscriptionsInAppRelations = relations(pushSubscriptionsInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [pushSubscriptionsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [pushSubscriptionsInApp.userId],
    references: [usersInApp.id],
  }),
}));

export const reviewsInAppRelations = relations(reviewsInApp, ({ one }) => ({
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [reviewsInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [reviewsInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [reviewsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const outboxEventsInAppRelations = relations(outboxEventsInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [outboxEventsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const auditLogsInAppRelations = relations(auditLogsInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [auditLogsInApp.actorUserId],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [auditLogsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const platformAdminsInAppRelations = relations(platformAdminsInApp, ({ one }) => ({
  usersInApp_createdBy: one(usersInApp, {
    fields: [platformAdminsInApp.createdBy],
    references: [usersInApp.id],
    relationName: 'platformAdminsInApp_createdBy_usersInApp_id',
  }),
  usersInApp_userId: one(usersInApp, {
    fields: [platformAdminsInApp.userId],
    references: [usersInApp.id],
    relationName: 'platformAdminsInApp_userId_usersInApp_id',
  }),
}));

export const plansInAppRelations = relations(plansInApp, ({ many }) => ({
  tenantsInApps: many(tenantsInApp),
}));

export const instructorVehicleQualificationsInAppRelations = relations(
  instructorVehicleQualificationsInApp,
  ({ one }) => ({
    instructorsInApp: one(instructorsInApp, {
      fields: [instructorVehicleQualificationsInApp.tenantId],
      references: [instructorsInApp.tenantId],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [instructorVehicleQualificationsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
  }),
);

export const documentSequencesInAppRelations = relations(documentSequencesInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [documentSequencesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const membershipRolesInAppRelations = relations(membershipRolesInApp, ({ one }) => ({
  usersInApp: one(usersInApp, {
    fields: [membershipRolesInApp.grantedBy],
    references: [usersInApp.id],
  }),
  tenantMembershipsInApp: one(tenantMembershipsInApp, {
    fields: [membershipRolesInApp.tenantId],
    references: [tenantMembershipsInApp.tenantId],
  }),
}));

export const tenantMembershipsInAppRelations = relations(
  tenantMembershipsInApp,
  ({ one, many }) => ({
    membershipRolesInApps: many(membershipRolesInApp),
    usersInApp_createdBy: one(usersInApp, {
      fields: [tenantMembershipsInApp.createdBy],
      references: [usersInApp.id],
      relationName: 'tenantMembershipsInApp_createdBy_usersInApp_id',
    }),
    usersInApp_invitedBy: one(usersInApp, {
      fields: [tenantMembershipsInApp.invitedBy],
      references: [usersInApp.id],
      relationName: 'tenantMembershipsInApp_invitedBy_usersInApp_id',
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [tenantMembershipsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp_updatedBy: one(usersInApp, {
      fields: [tenantMembershipsInApp.updatedBy],
      references: [usersInApp.id],
      relationName: 'tenantMembershipsInApp_updatedBy_usersInApp_id',
    }),
    usersInApp_userId: one(usersInApp, {
      fields: [tenantMembershipsInApp.userId],
      references: [usersInApp.id],
      relationName: 'tenantMembershipsInApp_userId_usersInApp_id',
    }),
  }),
);

export const lessonSkillAssessmentsInAppRelations = relations(
  lessonSkillAssessmentsInApp,
  ({ one }) => ({
    lessonReportsInApp: one(lessonReportsInApp, {
      fields: [lessonSkillAssessmentsInApp.tenantId],
      references: [lessonReportsInApp.tenantId],
    }),
    skillsInApp: one(skillsInApp, {
      fields: [lessonSkillAssessmentsInApp.skillId],
      references: [skillsInApp.id],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [lessonSkillAssessmentsInApp.tenantId],
      references: [tenantsInApp.id],
    }),
  }),
);

export const notificationPreferencesInAppRelations = relations(
  notificationPreferencesInApp,
  ({ one }) => ({
    tenantsInApp: one(tenantsInApp, {
      fields: [notificationPreferencesInApp.tenantId],
      references: [tenantsInApp.id],
    }),
    usersInApp: one(usersInApp, {
      fields: [notificationPreferencesInApp.userId],
      references: [usersInApp.id],
    }),
  }),
);

export const settingsInAppRelations = relations(settingsInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [settingsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [settingsInApp.updatedBy],
    references: [usersInApp.id],
  }),
}));

export const classAttendancesInAppRelations = relations(classAttendancesInApp, ({ one }) => ({
  classSessionsInApp: one(classSessionsInApp, {
    fields: [classAttendancesInApp.tenantId],
    references: [classSessionsInApp.tenantId],
  }),
  enrollmentsInApp: one(enrollmentsInApp, {
    fields: [classAttendancesInApp.tenantId],
    references: [enrollmentsInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [classAttendancesInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  usersInApp: one(usersInApp, {
    fields: [classAttendancesInApp.markedBy],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [classAttendancesInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const practiceAttemptAnswersInAppRelations = relations(
  practiceAttemptAnswersInApp,
  ({ one }) => ({
    practiceAttemptsInApp: one(practiceAttemptsInApp, {
      fields: [practiceAttemptAnswersInApp.tenantId],
      references: [practiceAttemptsInApp.tenantId],
    }),
    questionsInApp: one(questionsInApp, {
      fields: [practiceAttemptAnswersInApp.questionId],
      references: [questionsInApp.id],
    }),
    questionOptionsInApp: one(questionOptionsInApp, {
      fields: [practiceAttemptAnswersInApp.selectedOptionId],
      references: [questionOptionsInApp.id],
    }),
    tenantsInApp: one(tenantsInApp, {
      fields: [practiceAttemptAnswersInApp.tenantId],
      references: [tenantsInApp.id],
    }),
  }),
);

export const learnerGuardiansInAppRelations = relations(learnerGuardiansInApp, ({ one }) => ({
  guardiansInApp: one(guardiansInApp, {
    fields: [learnerGuardiansInApp.tenantId],
    references: [guardiansInApp.tenantId],
  }),
  learnersInApp: one(learnersInApp, {
    fields: [learnerGuardiansInApp.tenantId],
    references: [learnersInApp.tenantId],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [learnerGuardiansInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const disruptionImpactsInAppRelations = relations(disruptionImpactsInApp, ({ one }) => ({
  disruptionsInApp: one(disruptionsInApp, {
    fields: [disruptionImpactsInApp.tenantId],
    references: [disruptionsInApp.tenantId],
  }),
  lessonsInApp: one(lessonsInApp, {
    fields: [disruptionImpactsInApp.tenantId],
    references: [lessonsInApp.tenantId],
  }),
  usersInApp: one(usersInApp, {
    fields: [disruptionImpactsInApp.resolvedBy],
    references: [usersInApp.id],
  }),
  tenantsInApp: one(tenantsInApp, {
    fields: [disruptionImpactsInApp.tenantId],
    references: [tenantsInApp.id],
  }),
}));

export const idempotencyKeysInAppRelations = relations(idempotencyKeysInApp, ({ one }) => ({
  tenantsInApp: one(tenantsInApp, {
    fields: [idempotencyKeysInApp.tenantId],
    references: [tenantsInApp.id],
  }),
  usersInApp: one(usersInApp, {
    fields: [idempotencyKeysInApp.userId],
    references: [usersInApp.id],
  }),
}));
