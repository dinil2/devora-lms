import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Play,
  VideoCamera,
  WhatsappLogo,
  PushPin,
  Receipt,
  CheckCircle,
  Trophy,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type {
  Announcement,
  FeeRecord,
  LessonProgress,
  LiveSession,
  QuizAttempt,
} from '@/shared/lib/database.types';
import {
  formatBillingMonth,
  formatColomboDateTime,
  getCurrentBillingMonth,
} from '@/config/sriLanka';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { DashboardStudentIllustration } from '@/shared/ui/VectorIllustrations';
import { Skeleton } from '@/shared/ui/States';

export function StudentDashboardPage() {
  const { teacherSlug } = useParams<{ teacherSlug: string }>();
  const { t } = useTranslation();
  const { profile, tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const base = `/t/${teacherSlug ?? tenant?.slug ?? ''}/learn`;
  const currentMonth = getCurrentBillingMonth();

  const { data, isLoading } = useQuery({
    queryKey: ['student-dashboard', profile?.id, currentMonth],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const uid = profile!.id;
      const [progressRes, liveRes, noticesRes, feesRes, attemptsRes] = await Promise.all([
        supabase
          .from('lesson_progress')
          .select('*, lessons(id, title, course_id), courses(id, title, subject)')
          .eq('student_id', uid)
          .order('last_watched_at', { ascending: false })
          .limit(4),
        supabase
          .from('live_sessions')
          .select('*, courses(id, title, subject)')
          .gte('starts_at', new Date(Date.now() - 3600_000).toISOString())
          .order('starts_at', { ascending: true })
          .limit(3),
        supabase
          .from('announcements')
          .select('*, courses(id, title)')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('fees')
          .select('*, courses:course_id(id, title, monthly_fee_lkr)')
          .eq('student_id', uid)
          .eq('billing_month', currentMonth),
        supabase
          .from('quiz_attempts')
          .select('*, quizzes(id, title, course_id)')
          .eq('student_id', uid)
          .order('submitted_at', { ascending: false })
          .limit(4),
      ]);

      return {
        continueWatching: (progressRes.data ?? []) as unknown as LessonProgress[],
        nextLive: (liveRes.data ?? []) as unknown as LiveSession[],
        notices: (noticesRes.data ?? []) as unknown as Announcement[],
        fees: (feesRes.data ?? []) as unknown as FeeRecord[],
        attempts: (attemptsRes.data ?? []) as unknown as QuizAttempt[],
      };
    },
  });

  const selfCheckIn = useMutation({
    mutationFn: async (session: LiveSession) => {
      const { error } = await supabase.from('attendance').insert({
        tenant_id: tenant!.id,
        course_id: session.course_id,
        student_id: profile!.id,
        live_session_id: session.id,
        session_date: new Date().toISOString().slice(0, 10),
        mode: 'online',
        status: 'present',
        marked_by: profile!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Attendance checked in!');
      qc.invalidateQueries({ queryKey: ['student-dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Check-in failed'),
  });

  const waUrl = buildWhatsAppLink(
    tenant?.whatsapp_number,
    `Hi ${tenant?.name ?? ''}, I am ${profile?.full_name ?? ''} from your online classroom.`
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24" />
        <div className="grid md:grid-cols-2 gap-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  const nextClass = data?.nextLive[0];

  return (
    <div className="space-y-7">
      {/* Header */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface/90">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wider text-muted font-medium">
            {t('student.welcomeBack')}
          </p>
          <h1 className="font-display text-3xl font-semibold">{profile?.full_name}</h1>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-4 rounded-full border border-hairline bg-surface-alt hover:bg-tea/10 inline-flex items-center gap-2 text-sm font-medium"
            >
              <WhatsappLogo className="w-5 h-5 text-emerald-400" weight="fill" />
              <span>{t('common.whatsapp')}</span>
            </a>
          )}
        </div>
        <DashboardStudentIllustration className="w-56 sm:w-64 aspect-[4/3] shrink-0 self-center sm:self-auto" />
      </Card>

      {/* Next Live Class Banner */}
      {nextClass && (
        <Card className="bg-tea text-tea-fg border-transparent">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider opacity-80 flex items-center gap-1.5">
                <VideoCamera className="w-4 h-4" weight="fill" />
                {t('student.nextLiveClass')}
              </p>
              <h2 className="font-display text-2xl font-semibold">{nextClass.title}</h2>
              <p className="text-sm opacity-90">
                {formatColomboDateTime(nextClass.starts_at)} • {nextClass.courses?.title}
                {nextClass.meeting_code ? ` • ID: ${nextClass.meeting_code}` : ''}
                {nextClass.passcode ? ` • Pass: ${nextClass.passcode}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <Button
                variant="accent"
                onClick={() => selfCheckIn.mutate(nextClass)}
                loading={selfCheckIn.isPending}
                leftIcon={<CheckCircle className="w-4 h-4" />}
              >
                {t('student.checkIn')}
              </Button>
              <a
                href={nextClass.join_url}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-4 rounded-control bg-[#FFFBF2] text-[#1B1A17] hover:opacity-95 inline-flex items-center gap-2 text-sm font-semibold"
              >
                {t('student.joinLive')}
              </a>
            </div>
          </div>
        </Card>
      )}

      {/* Continue Watching */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{t('student.continueWatching')}</h2>
          <Link to={`${base}/courses`} className="text-sm font-medium text-tea hover:underline">
            {t('nav.myCourses')}
          </Link>
        </div>
        {data?.continueWatching.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {data.continueWatching.map((p) => (
              <Link
                key={p.id}
                to={`${base}/courses/${p.course_id}/lessons/${p.lesson_id}`}
                className="block"
              >
                <Card padding="sm" className="h-full hover:border-tea/60 transition-colors space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted truncate">{p.courses?.subject}</span>
                    <Badge tone={p.is_completed ? 'success' : 'neutral'}>
                      {p.max_watched_percent}%
                    </Badge>
                  </div>
                  <p className="font-medium text-sm line-clamp-2">{p.lessons?.title}</p>
                  <div className="h-1.5 rounded-full bg-surface-alt overflow-hidden">
                    <div
                      className="h-full bg-tea rounded-full"
                      style={{ width: `${Math.max(6, p.max_watched_percent)}%` }}
                    />
                  </div>
                  <p className="text-xs text-tea font-medium inline-flex items-center gap-1">
                    <Play className="w-3.5 h-3.5" weight="fill" /> Resume
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card padding="sm" className="text-sm text-muted">
            Start a lesson from{' '}
            <Link to={`${base}/courses`} className="text-tea underline font-medium">
              {t('nav.myCourses')}
            </Link>{' '}
            and your progress will appear here.
          </Card>
        )}
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Announcements */}
        <Card className="lg:col-span-2 space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('student.recentNotices')}</h2>
          {data?.notices.length ? (
            <div className="divide-y divide-hairline">
              {data.notices.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {n.is_pinned && <PushPin className="w-4 h-4 text-turmeric" weight="fill" />}
                    <p className="font-semibold text-sm">{n.title}</p>
                  </div>
                  <p className="text-sm text-muted whitespace-pre-wrap">{n.body}</p>
                  <p className="text-xs text-muted/80">{formatColomboDateTime(n.created_at)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No announcements yet.</p>
          )}
        </Card>

        {/* Fee Status + Quiz Results */}
        <div className="space-y-6">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Receipt className="w-5 h-5 text-tea" />
                {formatBillingMonth(currentMonth)}
              </h2>
              <Link to={`${base}/fees`} className="text-xs font-medium text-tea hover:underline">
                Manage
              </Link>
            </div>
            {data?.fees.length ? (
              <div className="space-y-2">
                {data.fees.map((f) => (
                  <div key={f.id} className="flex items-center justify-between text-sm gap-2">
                    <span className="truncate">{f.courses?.title}</span>
                    <Badge
                      tone={
                        f.status === 'paid' || f.status === 'waived'
                          ? 'success'
                          : f.status === 'pending'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {t(`fees.${f.status}`)}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted">No bank slip uploaded for {formatBillingMonth(currentMonth)} yet.</p>
                <Link to={`${base}/fees`}>
                  <Button size="sm" variant="secondary" className="w-full">
                    {t('student.uploadSlip')}
                  </Button>
                </Link>
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-turmeric" />
                {t('student.recentQuizzes')}
              </h2>
              <Link to={`${base}/quizzes`} className="text-xs font-medium text-tea hover:underline">
                All Quizzes
              </Link>
            </div>
            {data?.attempts.length ? (
              <div className="space-y-2">
                {data.attempts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-sm gap-2">
                    <span className="truncate">{a.quizzes?.title}</span>
                    <Badge tone="success">{a.percentage}%</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">Take a quiz to see your scores here.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
