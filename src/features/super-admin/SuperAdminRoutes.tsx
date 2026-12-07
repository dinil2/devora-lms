import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Buildings,
  ChalkboardTeacher,
  EnvelopeSimple,
  Plus,
  Copy,
  Check,
  WhatsappLogo,
  Power,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { AccessRequest, Tenant } from '@/shared/lib/database.types';
import { BRAND } from '@/config/brand';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { formatColomboDate } from '@/config/sriLanka';
import { AppShell, type NavItem } from '@/shared/layout/AppShell';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

function SuperAdminOverview() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['super-admin-stats'],
    queryFn: async () => {
      const [tenants, students, courses, requests] = await Promise.all([
        supabase.from('tenants').select('id, is_active'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
        supabase.from('courses').select('id', { count: 'exact', head: true }),
        supabase.from('access_requests').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      ]);
      const tList = tenants.data ?? [];
      return {
        totalTenants: tList.length,
        activeTenants: tList.filter((t) => t.is_active).length,
        totalStudents: students.count ?? 0,
        totalCourses: courses.count ?? 0,
        newRequests: requests.count ?? 0,
      };
    },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wider text-muted font-medium">{BRAND.name}</p>
        <h1 className="font-display text-3xl font-semibold mt-1">Platform Overview</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">Active Teachers</p>
          <p className="stat-numeral text-4xl font-semibold text-tea mt-3">
            {stats?.activeTenants ?? 0}
          </p>
          <p className="text-xs text-muted mt-2">{stats?.totalTenants ?? 0} total classrooms</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">Total Students</p>
          <p className="stat-numeral text-4xl font-semibold text-ink mt-3">
            {stats?.totalStudents ?? 0}
          </p>
          <p className="text-xs text-muted mt-2">Across all classrooms</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">Courses</p>
          <p className="stat-numeral text-4xl font-semibold text-ink mt-3">
            {stats?.totalCourses ?? 0}
          </p>
          <p className="text-xs text-muted mt-2">Active & draft</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wider text-muted">New Access Requests</p>
          <p className="stat-numeral text-4xl font-semibold text-turmeric mt-3">
            {stats?.newRequests ?? 0}
          </p>
          <p className="text-xs text-muted mt-2">From landing page</p>
        </Card>
      </div>
    </div>
  );
}

function SuperAdminTeachers() {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    teacherName: '',
    slug: '',
    email: '',
    password: '',
    whatsapp: '',
    subjects: '',
    accentColor: '#1F4D3A',
  });

  const { data: tenants = [], isLoading } = useQuery({
    queryKey: ['super-admin-tenants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Tenant[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('create-teacher', {
        body: {
          ...form,
          subjects: form.subjects
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Teacher classroom created successfully.');
      setOpen(false);
      setForm({
        name: '',
        teacherName: '',
        slug: '',
        email: '',
        password: '',
        whatsapp: '',
        subjects: '',
        accentColor: '#1F4D3A',
      });
      qc.invalidateQueries({ queryKey: ['super-admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['super-admin-stats'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create teacher'),
  });

  const toggleActive = useMutation({
    mutationFn: async (t: Tenant) => {
      const { error } = await supabase
        .from('tenants')
        .update({ is_active: !t.is_active })
        .eq('id', t.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Teacher status updated.');
      qc.invalidateQueries({ queryKey: ['super-admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['super-admin-stats'] });
    },
  });

  const copyPortfolioLink = (slug: string) => {
    const url = `${window.location.origin}/t/${slug}/login`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    toast.info('Login link copied for portfolio button.');
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Teachers & Classrooms</h1>
          <p className="text-sm text-muted mt-1">
            Each teacher gets an isolated classroom at <code>/t/&lt;slug&gt;</code>.
          </p>
        </div>
        <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setOpen(true)}>
          Onboard Teacher
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={<ChalkboardTeacher className="w-10 h-10" />}
          title="No teachers onboarded yet"
          description="Create your first teacher classroom to generate their branded login portal."
          action={<Button onClick={() => setOpen(true)}>Onboard Teacher</Button>}
        />
      ) : (
        <div className="grid gap-4">
          {tenants.map((tenant) => (
            <Card key={tenant.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-control shrink-0 flex items-center justify-center text-[#FFFBF2] font-display font-bold text-lg"
                  style={{ backgroundColor: tenant.accent_color }}
                >
                  {tenant.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg font-semibold truncate">{tenant.name}</h2>
                    <Badge tone={tenant.is_active ? 'success' : 'danger'}>
                      {tenant.is_active ? 'Active' : 'Suspended'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    Slug: <code>/t/{tenant.slug}</code> • Created {formatColomboDate(tenant.created_at)}
                  </p>
                  {tenant.subjects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {tenant.subjects.map((s) => (
                        <Badge key={s}>{s}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={copiedSlug === tenant.slug ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  onClick={() => copyPortfolioLink(tenant.slug)}
                >
                  Copy Login Link
                </Button>
                <Button
                  variant={tenant.is_active ? 'ghost' : 'primary'}
                  size="sm"
                  leftIcon={<Power className="w-4 h-4" />}
                  onClick={() => toggleActive.mutate(tenant)}
                >
                  {tenant.is_active ? 'Suspend' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Onboard New Teacher"
        description="Creates an isolated tenant classroom and teacher admin account."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Classroom / Academy Name"
            placeholder="e.g. A/L Chemistry – Kasun Perera"
            value={form.name}
            onChange={(e) => {
              const name = e.target.value;
              setForm((f) => ({
                ...f,
                name,
                slug:
                  f.slug ||
                  name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '')
                    .slice(0, 32),
              }));
            }}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="URL Slug"
              placeholder="kasun-chemistry"
              helperText="Used in /t/<slug>/login"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))}
              required
            />
            <Input
              label="Teacher Full Name"
              placeholder="Kasun Perera"
              value={form.teacherName}
              onChange={(e) => setForm((f) => ({ ...f, teacherName: e.target.value }))}
              required
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              type="email"
              label="Admin Email"
              placeholder="teacher@example.com"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
            <Input
              type="password"
              label="Initial Password (min 8 chars)"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required
              minLength={8}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="WhatsApp Number"
              placeholder="0771234567"
              value={form.whatsapp}
              onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
            />
            <Input
              label="Subjects (comma separated)"
              placeholder="Chemistry, Organic Chemistry"
              value={form.subjects}
              onChange={(e) => setForm((f) => ({ ...f, subjects: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create Classroom
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function SuperAdminRequests() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['super-admin-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('access_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as AccessRequest[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AccessRequest['status'] }) => {
      const { error } = await supabase.from('access_requests').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Request status updated.');
      qc.invalidateQueries({ queryKey: ['super-admin-requests'] });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">Teacher Access Requests</h1>
      {isLoading ? (
        <Skeleton className="h-32" />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<EnvelopeSimple className="w-10 h-10" />}
          title="No access requests yet"
          description="Leads submitted on the platform landing page will appear here."
        />
      ) : (
        <div className="grid gap-4">
          {requests.map((r) => {
            const wa = buildWhatsAppLink(
              r.whatsapp,
              `Hi ${r.full_name}, thank you for requesting access to ${BRAND.name}!`
            );
            return (
              <Card key={r.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold">{r.full_name}</h2>
                    <p className="text-sm text-muted">
                      {r.email} • {r.whatsapp} • {r.subjects}
                    </p>
                  </div>
                  <Badge tone={r.status === 'onboarded' ? 'success' : r.status === 'new' ? 'warning' : 'neutral'}>
                    {r.status}
                  </Badge>
                </div>
                {r.message && <p className="text-sm text-ink/90">{r.message}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] px-3 rounded-control border border-hairline bg-surface-alt/70 hover:bg-surface-alt inline-flex items-center gap-1.5 text-sm font-medium"
                    >
                      <WhatsappLogo className="w-4 h-4 text-tea" weight="fill" />
                      WhatsApp
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => updateStatus.mutate({ id: r.id, status: 'contacted' })}
                  >
                    Mark Contacted
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ id: r.id, status: 'onboarded' })}
                  >
                    Mark Onboarded
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SuperAdminRoutes() {
  const { t } = useTranslation();
  const { profile, signOut } = useAuth();

  const navItems: NavItem[] = [
    { to: '/super-admin', label: t('nav.overview'), icon: <Buildings className="w-5 h-5" />, end: true },
    { to: '/super-admin/teachers', label: t('nav.teachers'), icon: <ChalkboardTeacher className="w-5 h-5" /> },
    { to: '/super-admin/requests', label: t('nav.requests'), icon: <EnvelopeSimple className="w-5 h-5" /> },
  ];

  return (
    <AppShell
      brandName={BRAND.name}
      brandHomePath="/super-admin"
      subtitle="Platform Super Admin"
      userName={profile?.full_name}
      userRoleLabel="Super Admin"
      navItems={navItems}
      onSignOut={signOut}
    >
      <Routes>
        <Route index element={<SuperAdminOverview />} />
        <Route path="teachers" element={<SuperAdminTeachers />} />
        <Route path="requests" element={<SuperAdminRequests />} />
      </Routes>
    </AppShell>
  );
}
