import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SignIn, WhatsappLogo, BookOpen, ArrowRight } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Course, Tenant } from '@/shared/lib/database.types';
import { formatLKR } from '@/config/sriLanka';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { BRAND } from '@/config/brand';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Badge } from '@/shared/ui/Badge';
import { LotusMark } from '@/shared/ui/CeylonMotifs';
import { ThemeToggle } from '@/shared/layout/Controls';
import { TeacherMentorIllustration } from '@/shared/ui/VectorIllustrations';
import { AnimatedVectorBg } from './AnimatedVectorBg';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function TeacherLandingPage() {
  const { teacherSlug } = useParams<{ teacherSlug: string }>();
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['teacher-landing', teacherSlug],
    enabled: Boolean(teacherSlug),
    queryFn: async () => {
      const { data: tenant } = await supabase
        .from('tenants')
        .select('*')
        .eq('slug', teacherSlug!)
        .eq('is_active', true)
        .maybeSingle<Tenant>();

      if (!tenant) return null;

      const { data: courses } = await supabase
        .from('courses')
        .select('*')
        .eq('tenant_id', tenant.id)
        .eq('is_published', true)
        .order('sort_order');

      return { tenant, courses: (courses ?? []) as Course[] };
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-dvh studio-grid-bg p-6 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!data?.tenant) {
    return (
      <div className="min-h-dvh studio-grid-bg flex items-center justify-center p-6">
        <EmptyState
          title="Classroom not found"
          description="Check the link provided by your teacher or return to the main platform."
          action={
            <Link to="/">
              <Button>Back to {BRAND.name}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { tenant, courses } = data;
  const waUrl = buildWhatsAppLink(
    tenant.whatsapp_number,
    `Hi ${tenant.name}, I would like to inquire about joining your online classes.`
  );

  return (
    <div className="min-h-dvh studio-grid-bg text-ink relative">
      <AnimatedVectorBg />
      <header className="sticky top-0 z-30 bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {tenant.logo_url ? (
              <img
                src={tenant.logo_url}
                alt={tenant.name}
                className="w-9 h-9 rounded-xl object-cover border border-hairline"
              />
            ) : (
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm"
                style={{ backgroundColor: tenant.accent_color || '#2D4FA3' }}
              >
                <LotusMark className="w-5 h-5" />
              </div>
            )}
            <span className="font-display font-bold text-base sm:text-lg truncate">
              {tenant.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link to={`/t/${tenant.slug}/login`}>
              <Button size="sm" className="!rounded-full !px-5" leftIcon={<SignIn className="w-4 h-4" />}>
                {t('landing.studentLogin')}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-14">
        {/* Hero */}
        <section className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
          {tenant.subjects.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tenant.subjects.map((sub) => (
                <Badge key={sub} tone="accent">
                  {sub}
                </Badge>
              ))}
            </div>
          )}
          <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight">
            <span className="marker-highlight">{tenant.name}</span>
          </h1>
          {tenant.tagline && <p className="text-lg text-tea font-semibold">{tenant.tagline}</p>}
          {tenant.bio && <p className="text-base text-muted leading-relaxed">{tenant.bio}</p>}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to={`/t/${tenant.slug}/login`}>
              <Button size="lg" className="!rounded-full !px-6" rightIcon={<ArrowRight className="w-4 h-4" />}>
                {t('landing.studentLogin')}
              </Button>
            </Link>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[50px] px-6 rounded-full border border-hairline bg-surface hover:bg-surface-alt inline-flex items-center gap-2 text-base font-medium shadow-sm"
              >
                <WhatsappLogo className="w-5 h-5 text-emerald-600" weight="fill" />
                <span>{t('common.whatsapp')}</span>
              </a>
            )}
          </div>
          </div>
          <div className="lg:col-span-5">
            <Card className="bg-surface/85 backdrop-blur-md">
              <TeacherMentorIllustration className="w-full h-auto" />
            </Card>
          </div>
        </section>

        {/* Published Classes */}
        <section className="space-y-6">
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-tea" weight="duotone" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Available Classes</h2>
          </div>

          {courses.length === 0 ? (
            <EmptyState
              title="Classes coming soon"
              description="Contact the teacher on WhatsApp for the upcoming timetable."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {courses.map((c) => (
                <Card key={c.id} className="flex flex-col justify-between gap-4 hover:border-tea/50 transition-colors">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="success">{c.subject}</Badge>
                      <span className="text-xs font-medium text-muted">{c.grade}</span>
                    </div>
                    <h3 className="font-display text-xl font-bold">{c.title}</h3>
                    <p className="text-xs text-muted capitalize">
                      {c.medium} medium • {c.class_type}
                    </p>
                    {c.description && <p className="text-sm text-muted line-clamp-3">{c.description}</p>}
                  </div>
                  <div className="pt-3 border-t border-hairline flex items-center justify-between">
                    <span className="font-bold text-tea">
                      {formatLKR(c.monthly_fee_lkr)}
                      <span className="text-xs font-normal text-muted"> {t('common.lkrMonth')}</span>
                    </span>
                    <Link
                      to={`/t/${tenant.slug}/login`}
                      className="text-xs font-semibold text-ink hover:text-tea underline"
                    >
                      {t('landing.studentLogin')}
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
