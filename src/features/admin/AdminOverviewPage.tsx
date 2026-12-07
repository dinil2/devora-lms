import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WhatsappLogo, VideoCamera, Clock, Warning } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import {
  formatColomboDateTime,
  getCurrentBillingMonth,
  formatBillingMonth,
} from '@/config/sriLanka';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { Card } from '@/shared/ui/Card';
import { Badge } from '@/shared/ui/Badge';
import { TeacherMentorIllustration } from '@/shared/ui/VectorIllustrations';
import { Skeleton } from '@/shared/ui/States';

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const currentMonth = getCurrentBillingMonth();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview', tenant?.id, currentMonth],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const tid = tenant!.id;
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000).toISOString();

      const [studentsRes, feesRes, progressRes, liveRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, phone, is_active, last_seen_at')
          .eq('tenant_id', tid)
          .eq('role', 'student'),
        supabase
          .from('fees')
          .select('id, student_id, status')
          .eq('tenant_id', tid)
          .eq('billing_month', currentMonth),
        supabase
          .from('lesson_progress')
          .select('lesson_id, lessons(title)')
          .eq('tenant_id', tid),
        supabase
          .from('live_sessions')
          .select('id, title, starts_at, platform, courses(title)')
          .eq('tenant_id', tid)
          .gte('starts_at', new Date().toISOString())
          .order('starts_at', { ascending: true })
          .limit(5),
      ]);

      const students = studentsRes.data ?? [];
      const activeStudents = students.filter((s) => s.is_active);
      const fees = feesRes.data ?? [];
      const paidIds = new Set(
        fees.filter((f) => f.status === 'paid' || f.status === 'waived').map((f) => f.student_id)
      );
      const pendingSlips = fees.filter((f) => f.status === 'pending').length;
      const unpaidCount = activeStudents.filter((s) => !paidIds.has(s.id)).length;
      const inactive7d = activeStudents.filter(
        (s) => !s.last_seen_at || s.last_seen_at < sevenDaysAgo
      );

      // Aggregate most-watched lessons
      const lessonCounts = new Map<string, { title: string; views: number }>();
      for (const row of progressRes.data ?? []) {
        const lid = row.lesson_id as string;
        const lObj = row.lessons as unknown as { title: string } | null;
        const prev = lessonCounts.get(lid) ?? { title: lObj?.title ?? 'Lesson', views: 0 };
        prev.views += 1;
        lessonCounts.set(lid, prev);
      }
      const topLessons = Array.from(lessonCounts.values())
        .sort((a, b) => b.views - a.views)
        .slice(0, 5);

      return {
        activeCount: activeStudents.length,
        unpaidCount,
        pendingSlips,
        inactive7d,
        topLessons,
        upcomingLive: liveRes.data ?? [],
      };
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const maxViews = Math.max(1, ...(data?.topLessons.map((l) => l.views) ?? [1]));

  return (
    <div className="space-y-8">
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wider text-muted font-medium">
            {formatBillingMonth(currentMonth)}
          </p>
          <h1 className="font-display text-3xl font-semibold">{tenant?.name}</h1>
          <Badge tone="accent">/t/{tenant?.slug}/login</Badge>
        </div>
        <TeacherMentorIllustration className="w-56 sm:w-64 aspect-[4/3] shrink-0 self-center sm:self-auto" />
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">{t('admin.activeStudents')}</p>
          <p className="stat-numeral text-4xl font-semibold text-tea mt-3">
            {data?.activeCount ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">{t('admin.unpaidThisMonth')}</p>
          <p className="stat-numeral text-4xl font-semibold text-terracotta mt-3">
            {data?.unpaidCount ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">{t('admin.pendingSlips')}</p>
          <p className="stat-numeral text-4xl font-semibold text-turmeric mt-3">
            {data?.pendingSlips ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">{t('admin.inactive7Days')}</p>
          <p className="stat-numeral text-4xl font-semibold text-ink mt-3">
            {data?.inactive7d.length ?? 0}
          </p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Most Watched Lessons Chart (clean mobile-first horizontal bar chart) */}
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('admin.mostWatched')}</h2>
          {data?.topLessons.length ? (
            <div className="space-y-3.5">
              {data.topLessons.map((item) => (
                <div key={item.title} className="space-y-1">
                  <div className="flex items-center justify-between text-sm gap-2">
                    <span className="font-medium truncate">{item.title}</span>
                    <span className="text-xs text-muted shrink-0">{item.views} students</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-surface-alt overflow-hidden">
                    <div
                      className="h-full rounded-full bg-tea transition-all duration-300"
                      style={{ width: `${Math.max(8, (item.views / maxViews) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Lesson watch analytics will appear once students start watching.</p>
          )}
        </Card>

        {/* Upcoming Live Classes */}
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold">{t('admin.upcomingClasses')}</h2>
          {data?.upcomingLive.length ? (
            <div className="space-y-3">
              {data.upcomingLive.map((ls) => {
                const cObj = ls.courses as unknown as { title: string } | null;
                return (
                  <div
                    key={ls.id}
                    className="p-3.5 rounded-control border border-hairline bg-surface-alt/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{ls.title}</p>
                      <p className="text-xs text-muted flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3.5 h-3.5" />
                        {formatColomboDateTime(ls.starts_at)} • {cObj?.title}
                      </p>
                    </div>
                    <Badge tone="success">
                      <VideoCamera className="w-3.5 h-3.5" />
                      {ls.platform === 'google_meet' ? 'Meet' : 'Zoom'}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted">No upcoming live sessions scheduled.</p>
          )}
        </Card>
      </div>

      {/* Inactive 7+ days alert list with 1-tap WhatsApp follow-up */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Warning className="w-5 h-5 text-terracotta" weight="duotone" />
          <h2 className="font-display text-xl font-semibold">{t('admin.inactive7Days')}</h2>
        </div>
        {data?.inactive7d.length ? (
          <div className="divide-y divide-hairline">
            {data.inactive7d.slice(0, 8).map((st) => {
              const wa = buildWhatsAppLink(
                st.phone,
                `Hi ${st.full_name}, we noticed you haven't logged in to ${tenant?.name} recently. Let us know if you need any help catching up!`
              );
              return (
                <div key={st.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm">{st.full_name}</p>
                    <p className="text-xs text-muted">
                      Last seen: {st.last_seen_at ? formatColomboDateTime(st.last_seen_at) : 'Never logged in'}
                    </p>
                  </div>
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] px-3 rounded-control border border-hairline hover:bg-surface-alt inline-flex items-center gap-1.5 text-xs font-medium"
                    >
                      <WhatsappLogo className="w-4 h-4 text-tea" weight="fill" />
                      Follow up
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted">All active students have logged in within the last 7 days.</p>
        )}
      </Card>
    </div>
  );
}
