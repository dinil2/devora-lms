import { useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle,
  FilePdf,
  PlayCircle,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type {
  Course,
  CourseMonth,
  Enrollment,
  Lesson,
  LessonProgress,
  LessonResource,
} from '@/shared/lib/database.types';
import { formatLKR } from '@/config/sriLanka';
import { useAuth } from '@/features/auth/AuthContext';
import { SecureLessonPlayer } from '@/features/player/SecureLessonPlayer';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function StudentCoursesListPage() {
  const { teacherSlug } = useParams<{ teacherSlug: string }>();
  const { t } = useTranslation();
  const { profile, tenant } = useAuth();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/learn`;

  const { data: enrollments = [], isLoading } = useQuery({
    queryKey: ['student-my-courses', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('enrollments')
        .select('*, courses(*)')
        .eq('student_id', profile!.id)
        .eq('status', 'active');
      return (data ?? []) as unknown as Enrollment[];
    },
  });

  if (isLoading) {
    return (
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-44" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t('nav.myCourses')}</h1>

      {enrollments.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-10 h-10" />}
          title={t('student.noCourses')}
          description={t('student.noCoursesDesc')}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrollments.map((enr) => {
            const c = enr.courses;
            if (!c) return null;
            return (
              <Link key={enr.id} to={`${base}/courses/${c.id}`} className="block">
                <Card className="h-full hover:border-tea/60 transition-colors flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="success">{c.subject}</Badge>
                      <span className="text-xs text-muted">{c.grade}</span>
                    </div>
                    <h2 className="font-display text-xl font-semibold leading-snug">{c.title}</h2>
                    <p className="text-xs text-muted capitalize">
                      {c.medium} medium • {c.class_type}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-hairline flex items-center justify-between text-sm">
                    <span className="text-muted">
                      {enr.is_free_card ? t('fees.waived') : `${formatLKR(enr.fee_override_lkr ?? c.monthly_fee_lkr)}/mo`}
                    </span>
                    <span className="text-tea font-medium inline-flex items-center gap-1">
                      Open <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudentCourseDetailPage() {
  const { teacherSlug, courseId } = useParams<{ teacherSlug: string; courseId: string }>();
  const { profile, tenant } = useAuth();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/learn`;

  const { data, isLoading } = useQuery({
    queryKey: ['student-course-detail', courseId, profile?.id],
    enabled: Boolean(courseId && profile?.id),
    queryFn: async () => {
      const [cRes, mRes, lRes, pRes] = await Promise.all([
        supabase.from('courses').select('*').eq('id', courseId!).single<Course>(),
        supabase
          .from('course_months')
          .select('*')
          .eq('course_id', courseId!)
          .eq('is_published', true)
          .order('sort_order'),
        supabase
          .from('lessons')
          .select('*')
          .eq('course_id', courseId!)
          .order('sort_order'),
        supabase
          .from('lesson_progress')
          .select('*')
          .eq('course_id', courseId!)
          .eq('student_id', profile!.id),
      ]);
      return {
        course: cRes.data,
        months: (mRes.data ?? []) as CourseMonth[],
        lessons: (lRes.data ?? []) as Lesson[],
        progress: (pRes.data ?? []) as LessonProgress[],
      };
    },
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (!data?.course) return <EmptyState title="Course not found" />;

  const completedCount = data.progress.filter((p) => p.is_completed).length;
  const totalLessons = data.lessons.length;
  const pct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        to={`${base}/courses`}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="w-4 h-4" /> Back to My Courses
      </Link>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="success">{data.course.subject}</Badge>
          <span className="text-sm font-semibold text-tea">{pct}% completed</span>
        </div>
        <h1 className="font-display text-3xl font-semibold">{data.course.title}</h1>
        {data.course.description && <p className="text-sm text-muted">{data.course.description}</p>}
        <div className="h-2 rounded-full bg-surface-alt overflow-hidden">
          <div className="h-full bg-tea rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </Card>

      <div className="space-y-4">
        {(data.months.length > 0
          ? data.months
          : [{ id: '__all', title: 'Lessons', billing_month: null } as CourseMonth]
        ).map((month) => {
          const items = data.lessons.filter((l) =>
            month.id === '__all' ? true : l.month_id === month.id
          );
          return (
            <Card key={month.id} className="space-y-3">
              <h2 className="font-display text-lg font-semibold border-b border-hairline pb-2">
                {month.title}
              </h2>
              <div className="space-y-2">
                {items.map((lesson) => {
                  const prog = data.progress.find((p) => p.lesson_id === lesson.id);
                  return (
                    <Link
                      key={lesson.id}
                      to={`${base}/courses/${courseId}/lessons/${lesson.id}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-control border border-hairline hover:border-tea/60 hover:bg-surface-alt/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {prog?.is_completed ? (
                          <CheckCircle className="w-5 h-5 text-tea shrink-0" weight="fill" />
                        ) : (
                          <PlayCircle className="w-5 h-5 text-muted shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{lesson.title}</p>
                          {prog && !prog.is_completed && prog.max_watched_percent > 0 && (
                            <p className="text-xs text-muted">{prog.max_watched_percent}% watched</p>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function StudentLessonPage() {
  const { teacherSlug, courseId, lessonId } = useParams<{
    teacherSlug: string;
    courseId: string;
    lessonId: string;
  }>();
  const { t } = useTranslation();
  const { profile, tenant } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/learn`;

  const { data, isLoading } = useQuery({
    queryKey: ['student-lesson', lessonId, profile?.id],
    enabled: Boolean(lessonId && courseId && profile?.id),
    queryFn: async () => {
      const [lRes, allLessonsRes, resRes, progRes] = await Promise.all([
        supabase.from('lessons').select('*').eq('id', lessonId!).single<Lesson>(),
        supabase.from('lessons').select('id, title, sort_order').eq('course_id', courseId!).order('sort_order'),
        supabase.from('lesson_resources').select('*').eq('lesson_id', lessonId!),
        supabase
          .from('lesson_progress')
          .select('*')
          .eq('lesson_id', lessonId!)
          .eq('student_id', profile!.id)
          .maybeSingle<LessonProgress>(),
      ]);
      return {
        lesson: lRes.data,
        allLessons: (allLessonsRes.data ?? []) as Array<{ id: string; title: string }>,
        resources: (resRes.data ?? []) as LessonResource[],
        progress: progRes.data,
      };
    },
  });

  const saveProgress = useCallback(
    async (watchedSeconds: number, percent: number) => {
      if (!profile || !tenant || !courseId || !lessonId) return;
      const isDone = percent >= 90;
      await supabase.from('lesson_progress').upsert(
        {
          tenant_id: tenant.id,
          student_id: profile.id,
          lesson_id: lessonId,
          course_id: courseId,
          watched_seconds: watchedSeconds,
          max_watched_percent: Math.max(percent, data?.progress?.max_watched_percent ?? 0),
          is_completed: isDone || Boolean(data?.progress?.is_completed),
          completed_at: isDone ? new Date().toISOString() : data?.progress?.completed_at ?? null,
          last_watched_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,lesson_id' }
      );

      // Auto-record recorded-class attendance once watched >= 50%
      if (percent >= 50) {
        await supabase.from('attendance').insert({
          tenant_id: tenant.id,
          course_id: courseId,
          student_id: profile.id,
          lesson_id: lessonId,
          session_date: new Date().toISOString().slice(0, 10),
          mode: 'recorded',
          status: 'present',
          marked_by: profile.id,
        });
      }
    },
    [profile, tenant, courseId, lessonId, data?.progress]
  );

  const markComplete = useMutation({
    mutationFn: async () => {
      if (!profile || !tenant || !courseId || !lessonId) return;
      const { error } = await supabase.from('lesson_progress').upsert(
        {
          tenant_id: tenant.id,
          student_id: profile.id,
          lesson_id: lessonId,
          course_id: courseId,
          watched_seconds: data?.progress?.watched_seconds ?? 0,
          max_watched_percent: 100,
          is_completed: true,
          completed_at: new Date().toISOString(),
          last_watched_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,lesson_id' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t('student.markedComplete'));
      qc.invalidateQueries({ queryKey: ['student-lesson', lessonId] });
      qc.invalidateQueries({ queryKey: ['student-course-detail', courseId] });
    },
  });

  const openSignedPdf = async (storagePath: string) => {
    const { data: res, error } = await supabase.functions.invoke('get-signed-resource', {
      body: { bucket: 'lesson-resources', path: storagePath },
    });
    if (error || !res?.url) {
      toast.error('Could not open PDF resource.');
      return;
    }
    window.open(res.url, '_blank', 'noopener,noreferrer');
  };

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data?.lesson) return <EmptyState title="Lesson not found" />;

  const idx = data.allLessons.findIndex((l) => l.id === lessonId);
  const prevLesson = idx > 0 ? data.allLessons[idx - 1] : null;
  const nextLesson = idx >= 0 && idx < data.allLessons.length - 1 ? data.allLessons[idx + 1] : null;

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        to={`${base}/courses/${courseId}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Course
      </Link>

      {/* 8-Layer Secure Lesson Player */}
      <SecureLessonPlayer
        lessonId={lessonId!}
        onProgress={(sec, pct) => void saveProgress(sec, pct)}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{data.lesson.title}</h1>
          {data.lesson.description && (
            <p className="text-sm text-muted whitespace-pre-wrap">{data.lesson.description}</p>
          )}
        </div>
        <Button
          variant={data.progress?.is_completed ? 'secondary' : 'primary'}
          leftIcon={<CheckCircle className="w-4 h-4" weight={data.progress?.is_completed ? 'fill' : 'regular'} />}
          loading={markComplete.isPending}
          onClick={() => markComplete.mutate()}
        >
          {data.progress?.is_completed ? t('student.markedComplete') : t('student.markComplete')}
        </Button>
      </div>

      {/* Gated PDF Resources */}
      {data.resources.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-display text-lg font-semibold">{t('student.resources')}</h2>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {data.resources.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => void openSignedPdf(r.storage_path)}
                className="min-h-[48px] p-3 rounded-control border border-hairline bg-surface-alt/40 hover:bg-surface-alt flex items-center justify-between gap-2 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FilePdf className="w-5 h-5 text-terracotta shrink-0" weight="duotone" />
                  <span className="text-sm font-medium truncate">{r.title}</span>
                </div>
                <span className="text-xs text-tea font-medium shrink-0">{t('student.downloadPdf')}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Previous / Next Navigation */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-hairline">
        {prevLesson ? (
          <Button
            variant="secondary"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(`${base}/courses/${courseId}/lessons/${prevLesson.id}`)}
          >
            {t('common.previous')}
          </Button>
        ) : (
          <span />
        )}
        {nextLesson && (
          <Button
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate(`${base}/courses/${courseId}/lessons/${nextLesson.id}`)}
          >
            {t('common.next')}
          </Button>
        )}
      </div>
    </div>
  );
}
