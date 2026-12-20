import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactElement } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { SchoolPickerPage } from '@/features/auth/SchoolPickerPage';
import { InstructorHome } from '@/features/home/InstructorHome';
import { LearnerHome } from '@/features/home/LearnerHome';
import { PlatformActivityPage } from '@/features/platform/PlatformActivityPage';
import { PlatformPlansPage } from '@/features/platform/PlatformPlansPage';
import { PlatformSchoolPage } from '@/features/platform/PlatformSchoolPage';
import { PlatformSchoolsPage } from '@/features/platform/PlatformSchoolsPage';
import { ProfilePage } from '@/features/home/ProfilePage';
import { StaffHome } from '@/features/home/StaffHome';
import { BillingPage } from '@/features/billing/BillingPage';
import { InvoicePage } from '@/features/billing/InvoicePage';
import { EnquiriesPage } from '@/features/enquiries/EnquiriesPage';
import { PublicEnquiryPage } from '@/features/public/PublicEnquiryPage';
import { EnrollmentDetailPage } from '@/features/enrollments/EnrollmentDetailPage';
import { EnrollmentsPage } from '@/features/enrollments/EnrollmentsPage';
import { NewEnrollmentPage } from '@/features/enrollments/NewEnrollmentPage';
import { SharedReportPage } from '@/features/public/SharedReportPage';
import { SigningPage } from '@/features/public/SigningPage';
import { SchedulePage } from '@/features/schedule/SchedulePage';
import { VehicleProfilePage } from '@/features/fleet/VehicleProfilePage';
import { LeavePage } from '@/features/leave/LeavePage';
import { DisruptionsPage } from '@/features/disruptions/DisruptionsPage';
import { FleetPage } from '@/features/fleet/FleetPage';
import { InstructorsPage } from '@/features/fleet/InstructorsPage';
import { LicensingPage } from '@/features/licensing/LicensingPage';
import { CoursesPage } from '@/features/settings/CoursesPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { MyBillsPage } from '@/features/home/MyBillsPage';
import { MyLessonsPage } from '@/features/home/MyLessonsPage';
import { MyPayPage } from '@/features/payroll/MyPayPage';
import { PayrollPage } from '@/features/payroll/PayrollPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { PracticePage } from '@/features/practice/PracticePage';
import { LearnerPage } from '@/features/learners/LearnerPage';
import { LearnersPage } from '@/features/learners/LearnersPage';
import { ComingSoon, NotFoundPage } from '@/features/stubs/ComingSoon';
import { useTenant } from '@/features/tenant/TenantContext';
import { TenantRoute } from '@/features/tenant/TenantRoute';
import { bootstrap } from '@/lib/auth';
import { queryClient } from '@/lib/query';
import { Toaster } from '@/components/Toaster';
import { InstallBanner } from '@/pwa/InstallPrompt';
import { UpdateToast } from '@/pwa/UpdateToast';
import { RequireAuth, RequirePermission, RequirePlatformAdmin, RootRedirect } from './guards';
import { PlatformLayout } from './layouts';
import { STAFF_NAV } from './nav';

/** What the person sees at /t/:slug depends on who they are in that school. */
function RoleHome() {
  const { experience } = useTenant();
  if (experience === 'staff') return <StaffHome />;
  if (experience === 'instructor') return <InstructorHome />;
  return <LearnerHome />;
}

/** Screens that are built. Anything in the menu that is not here shows a "coming soon" page. */
const SCREENS: Record<string, ReactElement> = {
  enquiries: <EnquiriesPage />,
  enrollments: <EnrollmentsPage />,
  schedule: <SchedulePage />,
  licensing: <LicensingPage />,
  fleet: <FleetPage />,
  instructors: <InstructorsPage />,
  settings: <SettingsPage />,
  leave: <LeavePage />,
  disruptions: <DisruptionsPage />,
  payroll: <PayrollPage />,
  reports: <ReportsPage />,
  learners: <LearnersPage />,
  billing: <BillingPage />,
};

const MOBILE_STUBS: [string, string][] = [
  ['lessons', 'Lessons'],
  ['bills', 'Bills'],
  ['practice', 'Practice tests'],
  ['pay', 'My pay'],
  ['leave', 'Leave'],
  ['learners', 'Learners'],
];

/** Screens for the phone layout (learner, parent, instructor). */
const MOBILE_SCREENS: Record<string, ReactElement> = {
  lessons: <MyLessonsPage />,
  bills: <MyBillsPage />,
  practice: <PracticePage />,
  leave: <LeavePage />,
  pay: <MyPayPage />,
};

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/" element={<RootRedirect />} />
      <Route path="/r/:slug/:token" element={<SharedReportPage />} />
      <Route path="/enquire/:slug" element={<PublicEnquiryPage />} />
      <Route path="/t/:slug/sign/:token" element={<SigningPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/schools" element={<SchoolPickerPage />} />
        <Route
          path="/platform"
          element={
            <RequirePlatformAdmin>
              <PlatformLayout />
            </RequirePlatformAdmin>
          }
        >
          <Route index element={<PlatformSchoolsPage />} />
          <Route path="schools/:id" element={<PlatformSchoolPage />} />
          <Route path="plans" element={<PlatformPlansPage />} />
          <Route path="activity" element={<PlatformActivityPage />} />
        </Route>
        <Route path="/t/:slug" element={<TenantRoute />}>
          <Route index element={<RoleHome />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          {STAFF_NAV.filter((i) => i.to).map((i) => (
            <Route
              key={i.to}
              path={i.to}
              element={
                i.needs ? (
                  <RequirePermission permission={i.needs}>
                    {SCREENS[i.to!] ?? <ComingSoon title={i.label} />}
                  </RequirePermission>
                ) : (
                  (SCREENS[i.to!] ?? <ComingSoon title={i.label} />)
                )
              }
            />
          ))}
          {MOBILE_STUBS.filter(([p]) => !STAFF_NAV.some((i) => i.to === p)).map(([path, title]) => (
            <Route
              key={path}
              path={path}
              element={MOBILE_SCREENS[path] ?? <ComingSoon title={title} />}
            />
          ))}
          <Route
            path="learners/:id"
            element={
              <RequirePermission permission="learner:read">
                <LearnerPage />
              </RequirePermission>
            }
          />
          <Route
            path="enrollments/new"
            element={
              <RequirePermission permission="enrollment:write">
                <NewEnrollmentPage />
              </RequirePermission>
            }
          />
          <Route
            path="enrollments/:id"
            element={
              <RequirePermission permission="enrollment:read">
                <EnrollmentDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="courses"
            element={
              <RequirePermission permission="course:manage">
                <CoursesPage />
              </RequirePermission>
            }
          />
          <Route
            path="fleet/:id"
            element={
              <RequirePermission permission="fleet:read">
                <VehicleProfilePage />
              </RequirePermission>
            }
          />
          <Route
            path="billing/invoices/:id"
            element={
              <RequirePermission permission="invoice:read">
                <InvoicePage />
              </RequirePermission>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  useEffect(() => {
    void bootstrap();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
        <InstallBanner />
        <UpdateToast />
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
