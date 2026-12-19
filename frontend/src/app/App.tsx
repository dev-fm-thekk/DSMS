import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { LoginPage } from '@/features/auth/LoginPage';
import { SchoolPickerPage } from '@/features/auth/SchoolPickerPage';
import { InstructorHome } from '@/features/home/InstructorHome';
import { LearnerHome } from '@/features/home/LearnerHome';
import { PlatformHome } from '@/features/home/PlatformHome';
import { ProfilePage } from '@/features/home/ProfilePage';
import { StaffHome } from '@/features/home/StaffHome';
import { ComingSoon, NotFoundPage } from '@/features/stubs/ComingSoon';
import { useTenant } from '@/features/tenant/TenantContext';
import { TenantRoute } from '@/features/tenant/TenantRoute';
import { bootstrap } from '@/lib/auth';
import { queryClient } from '@/lib/query';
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

const MOBILE_STUBS: [string, string][] = [
  ['lessons', 'Lessons'],
  ['bills', 'Bills'],
  ['practice', 'Practice tests'],
  ['pay', 'My pay'],
  ['learners', 'Learners'],
];

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RootRedirect />} />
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
          <Route index element={<PlatformHome />} />
        </Route>
        <Route path="/t/:slug" element={<TenantRoute />}>
          <Route index element={<RoleHome />} />
          <Route path="profile" element={<ProfilePage />} />
          {STAFF_NAV.filter((i) => i.to).map((i) => (
            <Route
              key={i.to}
              path={i.to}
              element={
                i.needs ? (
                  <RequirePermission permission={i.needs}>
                    <ComingSoon title={i.label} />
                  </RequirePermission>
                ) : (
                  <ComingSoon title={i.label} />
                )
              }
            />
          ))}
          {MOBILE_STUBS.filter(([p]) => !STAFF_NAV.some((i) => i.to === p)).map(([path, title]) => (
            <Route key={path} path={path} element={<ComingSoon title={title} />} />
          ))}
          <Route path="learners/:id" element={<RequirePermission permission="learner:read"><ComingSoon title="Learner" /></RequirePermission>} />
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
      </BrowserRouter>
    </QueryClientProvider>
  );
}

