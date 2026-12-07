import { Route, Routes, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChartBar,
  BookOpen,
  Users,
  Receipt,
  CalendarCheck,
  Exam,
  VideoCamera,
  Megaphone,
  Palette,
  ShieldCheck,
} from '@phosphor-icons/react';
import { AppShell, type NavItem } from '@/shared/layout/AppShell';
import { useAuth } from '@/features/auth/AuthContext';
import { AdminOverviewPage } from './AdminOverviewPage';
import { AdminCoursesPage } from './AdminCoursesPage';
import { AdminStudentsPage } from './AdminStudentsPage';
import { AdminFeesPage } from '@/features/fees/AdminFeesPage';
import { AdminAttendancePage } from '@/features/attendance/AdminAttendancePage';
import { AdminQuizzesPage } from '@/features/quizzes/AdminQuizzesPage';
import {
  AdminLiveClassesPage,
  AdminNoticesPage,
  AdminSessionsPage,
} from './AdminOperationsPages';
import { AdminBrandingPage } from './AdminBrandingPage';

export function AdminRoutes() {
  const { teacherSlug } = useParams<{ teacherSlug: string }>();
  const { t } = useTranslation();
  const { tenant, profile, signOut } = useAuth();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/admin`;

  const navItems: NavItem[] = [
    { to: base, label: t('nav.overview'), icon: <ChartBar className="w-5 h-5" />, end: true },
    { to: `${base}/courses`, label: t('nav.courses'), icon: <BookOpen className="w-5 h-5" /> },
    { to: `${base}/students`, label: t('nav.students'), icon: <Users className="w-5 h-5" /> },
    { to: `${base}/fees`, label: t('nav.fees'), icon: <Receipt className="w-5 h-5" /> },
    { to: `${base}/attendance`, label: t('nav.attendance'), icon: <CalendarCheck className="w-5 h-5" /> },
    { to: `${base}/quizzes`, label: t('nav.quizzes'), icon: <Exam className="w-5 h-5" />, mobile: false },
    { to: `${base}/live`, label: t('nav.liveClasses'), icon: <VideoCamera className="w-5 h-5" />, mobile: false },
    { to: `${base}/notices`, label: t('nav.notices'), icon: <Megaphone className="w-5 h-5" />, mobile: false },
    { to: `${base}/sessions`, label: t('nav.sessions'), icon: <ShieldCheck className="w-5 h-5" />, mobile: false },
    { to: `${base}/branding`, label: t('nav.branding'), icon: <Palette className="w-5 h-5" />, mobile: false },
  ];

  return (
    <AppShell
      brandName={tenant?.name}
      brandLogoUrl={tenant?.logo_url}
      brandHomePath={base}
      subtitle="Teacher Admin"
      userName={profile?.full_name}
      userRoleLabel="Classroom Admin"
      navItems={navItems}
      onSignOut={signOut}
    >
      <Routes>
        <Route index element={<AdminOverviewPage />} />
        <Route path="courses" element={<AdminCoursesPage />} />
        <Route path="students" element={<AdminStudentsPage />} />
        <Route path="fees" element={<AdminFeesPage />} />
        <Route path="attendance" element={<AdminAttendancePage />} />
        <Route path="quizzes" element={<AdminQuizzesPage />} />
        <Route path="live" element={<AdminLiveClassesPage />} />
        <Route path="notices" element={<AdminNoticesPage />} />
        <Route path="sessions" element={<AdminSessionsPage />} />
        <Route path="branding" element={<AdminBrandingPage />} />
      </Routes>
    </AppShell>
  );
}
