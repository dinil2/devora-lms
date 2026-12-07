import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, SignIn, WhatsappLogo, WarningCircle, Sparkle } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/shared/lib/supabase';
import type { Tenant } from '@/shared/lib/database.types';
import { BRAND } from '@/config/brand';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { buildTenantPath } from '@/shared/lib/tenantResolver';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { LotusMark } from '@/shared/ui/CeylonMotifs';
import { ThemeToggle } from '@/shared/layout/Controls';
import { LoginStudentIllustration } from '@/shared/ui/VectorIllustrations';
import { AnimatedVectorBg } from '@/features/landing/AnimatedVectorBg';
import { useAuth } from './AuthContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(4, 'Enter your password'),
});

export function LoginPage() {
  const { teacherSlug } = useParams<{ teacherSlug?: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { signIn, profile, tenant: userTenant, sessionReplaced, clearSessionReplaced } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: slugTenant } = useQuery({
    queryKey: ['tenant-public', teacherSlug],
    enabled: Boolean(teacherSlug),
    queryFn: async () => {
      const { data, error: err } = await supabase
        .from('tenants')
        .select('*')
        .eq('slug', teacherSlug!)
        .eq('is_active', true)
        .maybeSingle<Tenant>();
      if (err) throw err;
      return data;
    },
  });

  useEffect(() => {
    if (!profile) return;
    if (profile.role === 'super_admin') {
      navigate('/super-admin', { replace: true });
    } else if (profile.role === 'teacher' && userTenant) {
      navigate(buildTenantPath(userTenant.slug, '/admin'), { replace: true });
    } else if (profile.role === 'student' && userTenant) {
      navigate(buildTenantPath(userTenant.slug, '/learn'), { replace: true });
    }
  }, [profile, userTenant, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Check your details');
      return;
    }

    setSubmitting(true);
    const res = await signIn(parsed.data.email, parsed.data.password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  const whatsappUrl = buildWhatsAppLink(
    slugTenant?.whatsapp_number,
    `Hi ${slugTenant?.name ?? ''}, I need help signing in to my classroom.`
  );

  const isDemoContext = !teacherSlug || teacherSlug === 'al-chemistry-demo';

  return (
    <div className="min-h-dvh studio-grid-bg text-ink flex flex-col relative">
      <AnimatedVectorBg />
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between border-b border-hairline bg-surface/80 backdrop-blur-md">
        <Link
          to={teacherSlug ? `/t/${teacherSlug}` : '/'}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{slugTenant?.name ?? BRAND.name}</span>
        </Link>
        <ThemeToggle compact />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid md:grid-cols-12 gap-6 items-center">
          {/* Left Studio Info Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-hairline text-[11px] font-bold uppercase tracking-wider text-muted shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{slugTenant ? 'Classroom Portal' : BRAND.name}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
              {slugTenant ? (
                <>
                  Welcome to <span className="marker-highlight">{slugTenant.name}</span>
                </>
              ) : (
                <>
                  Sign in to <span className="marker-highlight">{BRAND.name}</span>
                </>
              )}
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              Access your locked video lessons, monthly LKR fee slips, live Zoom links, and MCQ quizzes.
            </p>
            <LoginStudentIllustration className="w-full max-w-[300px] mx-auto md:mx-0" />

            {isDemoContext && (
              <div className="p-4 rounded-2xl bg-surface border border-hairline shadow-paper space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-tea flex items-center gap-1.5">
                  <Sparkle className="w-3.5 h-3.5" weight="fill" /> Quick Demo Accounts
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('kavindi.demo@devoralms.lk');
                      setPassword('Student123!');
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-surface-alt hover:bg-tea/10 border border-hairline transition-colors"
                  >
                    Fill Demo Student
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('teacher.demo@devoralms.lk');
                      setPassword('DemoTeacher123!');
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-surface-alt hover:bg-tea/10 border border-hairline transition-colors"
                  >
                    Fill Demo Teacher
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Login Card */}
          <div className="md:col-span-7 space-y-4">
            {sessionReplaced && (
              <div
                role="alert"
                className="p-4 rounded-card border border-terracotta/40 bg-terracotta/10 text-sm flex items-start gap-3"
              >
                <WarningCircle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" weight="fill" />
                <div className="flex-1">
                  <p className="font-semibold text-ink">{t('auth.sessionReplacedTitle')}</p>
                  <p className="text-muted mt-0.5">{t('auth.sessionReplacedDesc')}</p>
                </div>
                <button
                  type="button"
                  onClick={clearSessionReplaced}
                  className="text-xs underline text-muted"
                >
                  {t('common.close')}
                </button>
              </div>
            )}

            <Card padding="lg" elevated>
              <div className="flex items-center gap-3 mb-6">
                {slugTenant?.logo_url ? (
                  <img
                    src={slugTenant.logo_url}
                    alt={slugTenant.name}
                    className="w-11 h-11 rounded-xl object-cover border border-hairline"
                  />
                ) : (
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-sm"
                    style={{ backgroundColor: slugTenant?.accent_color || '#2D4FA3' }}
                  >
                    <LotusMark className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted font-semibold">
                    {slugTenant ? slugTenant.name : BRAND.name}
                  </p>
                  <h2 className="font-display text-xl font-bold leading-tight">
                    {slugTenant ? t('auth.loginTitle') : t('auth.platformLoginTitle')}
                  </h2>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  type="email"
                  label={t('auth.email')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  autoComplete="email"
                  required
                />
                <Input
                  type="password"
                  label={t('auth.password')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  error={error}
                />

                <Button
                  type="submit"
                  loading={submitting}
                  leftIcon={<SignIn className="w-4 h-4" />}
                  className="w-full !rounded-full"
                  size="lg"
                >
                  {submitting ? t('auth.signingIn') : t('auth.signIn')}
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-hairline space-y-3">
                <p className="text-xs text-muted leading-relaxed">{t('auth.studentLoginNote')}</p>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-hairline bg-surface-alt/60 hover:bg-surface-alt text-sm font-medium text-ink transition-colors"
                  >
                    <WhatsappLogo className="w-4 h-4 text-emerald-600" weight="fill" />
                    <span>{t('common.whatsapp')}</span>
                  </a>
                )}
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
