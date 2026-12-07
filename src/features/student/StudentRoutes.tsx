import { Route, Routes, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  House,
  BookOpen,
  CalendarBlank,
  Receipt,
  Exam,
  UserCircle,
} from '@phosphor-icons/react';
import { AppShell, type NavItem } from '@/shared/layout/AppShell';
import { useAuth } from '@/features/auth/AuthContext';
import { StudentDashboardPage } from './StudentDashboardPage';
import {
  StudentCourseDetailPage,
  StudentCoursesListPage,
  StudentLessonPage,
} from './StudentCoursesPages';
import { StudentTimetablePage, StudentProfilePage } from './StudentTimetableAndProfile';
import { StudentFeesPage } from '@/features/fees/StudentFeesPage';
import { StudentQuizzesPage } from '@/features/quizzes/StudentQuizzesPage';

export function StudentRoutes() {
  const { teacherSlug } = useParams<{ teacherSlug: string }>();
  const { t } = useTranslation();
  const { tenant, profile, signOut } = useAuth();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/learn`;

  const navItems: NavItem[] = [
    { to: base, label: t('nav.dashboard'), icon: <House className="w-5 h-5" />, end: true },
    { to: `${base}/courses`, label: t('nav.myCourses'), icon: <BookOpen className="w-5 h-5" /> },
    { to: `${base}/timetable`, label: t('nav.timetable'), icon: <CalendarBlank className="w-5 h-5" /> },
    { to: `${base}/fees`, label: t('nav.fees'), icon: <Receipt className="w-5 h-5" /> },
    { to: `${base}/quizzes`, label: t('nav.quizzes'), icon: <Exam className="w-5 h-5" />, mobile: false },
    { to: `${base}/profile`, label: t('nav.profile'), icon: <UserCircle className="w-5 h-5" /> },
  ];

  return (
    <AppShell
      brandName={tenant?.name}
      brandLogoUrl={tenant?.logo_url}
      brandHomePath={base}
      subtitle="Student Classroom"
      userName={profile?.full_name}
      userRoleLabel="Student"
      navItems={navItems}
      onSignOut={signOut}
    >
      <Routes>
        <Route index element={<StudentDashboardPage />} />
        <Route path="courses" element={<StudentCoursesListPage />} />
        <Route path="courses/:courseId" element={<StudentCourseDetailPage />} />
        <Route path="courses/:courseId/lessons/:lessonId" element={<StudentLessonPage />} />
        <Route path="timetable" element={<StudentTimetablePage />} />
        <Route path="fees" element={<StudentFeesPage />} />
        <Route path="quizzes" element={<StudentQuizzesPage />} />
        <Route path="profile" element={<StudentProfilePage />} />
      </Routes>
    </AppShell>
  );
}
