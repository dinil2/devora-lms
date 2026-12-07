import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForcePasswordChangeModal } from '@/features/auth/ForcePasswordChangeModal';
import { RequireRole } from '@/features/auth/RouteGuards';
import { Skeleton } from '@/shared/ui/States';

const PlatformLandingPage = lazy(() =>
  import('@/features/landing/PlatformLandingPage').then((m) => ({ default: m.PlatformLandingPage }))
);
const TeacherLandingPage = lazy(() =>
  import('@/features/landing/TeacherLandingPage').then((m) => ({ default: m.TeacherLandingPage }))
);
const SuperAdminRoutes = lazy(() =>
  import('@/features/super-admin/SuperAdminRoutes').then((m) => ({ default: m.SuperAdminRoutes }))
);
const AdminRoutes = lazy(() =>
  import('@/features/admin/AdminRoutes').then((m) => ({ default: m.AdminRoutes }))
);
const StudentRoutes = lazy(() =>
  import('@/features/student/StudentRoutes').then((m) => ({ default: m.StudentRoutes }))
);

function RouteFallback() {
  return (
    <div className="min-h-dvh bg-paper p-6 max-w-4xl mx-auto space-y-4">
      <Skeleton className="h-12 w-56" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export function App() {
  return (
    <>
      <ForcePasswordChangeModal />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<PlatformLandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/t/:teacherSlug" element={<TeacherLandingPage />} />
          <Route path="/t/:teacherSlug/login" element={<LoginPage />} />

          <Route
            path="/super-admin/*"
            element={
              <RequireRole roles={['super_admin']} loginPath="/login">
                <SuperAdminRoutes />
              </RequireRole>
            }
          />

          <Route
            path="/t/:teacherSlug/admin/*"
            element={
              <RequireRole roles={['teacher', 'super_admin']} loginPath="/login">
                <AdminRoutes />
              </RequireRole>
            }
          />

          <Route
            path="/t/:teacherSlug/learn/*"
            element={
              <RequireRole roles={['student']} loginPath="/login">
                <StudentRoutes />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
