import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  VideoCamera,
  Megaphone,
  PushPin,
  Trash,
  DeviceMobile,
  Desktop,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { ActiveSession, Announcement, Course, LiveSession } from '@/shared/lib/database.types';
import { formatColomboDateTime } from '@/config/sriLanka';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select, Textarea } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function AdminLiveClassesPage() {
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    course_id: '',
    title: '',
    starts_at: new Date(Date.now() + 86400_000).toISOString().slice(0, 16),
    duration_minutes: 90,
    platform: 'zoom',
    join_url: '',
    meeting_code: '',
    passcode: '',
  });

  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-mini', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase.from('courses').select('id, title').eq('tenant_id', tenant!.id);
      return (data ?? []) as Pick<Course, 'id' | 'title'>[];
    },
  });

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['admin-live-sessions', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('live_sessions')
        .select('*, courses(id, title, subject)')
        .eq('tenant_id', tenant!.id)
        .order('starts_at', { ascending: false });
      return (data ?? []) as unknown as LiveSession[];
    },
  });

  const createLive = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('live_sessions').insert({
        tenant_id: tenant!.id,
        course_id: form.course_id || courses[0]?.id,
        title: form.title.trim(),
        starts_at: new Date(form.starts_at).toISOString(),
        duration_minutes: Number(form.duration_minutes),
        platform: form.platform,
        join_url: form.join_url.trim(),
        meeting_code: form.meeting_code.trim() || null,
        passcode: form.passcode.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Live class scheduled.');
      setOpen(false);
      setForm((f) => ({ ...f, title: '', join_url: '', meeting_code: '', passcode: '' }));
      qc.invalidateQueries({ queryKey: ['admin-live-sessions'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to schedule'),
  });

  const deleteLive = async (id: string) => {
    await supabase.from('live_sessions').delete().eq('id', id);
    qc.invalidateQueries({ queryKey: ['admin-live-sessions'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Live Classes</h1>
          <p className="text-sm text-muted mt-1">
            Schedule Zoom or Google Meet sessions. Shown as "Next Class" on student dashboards.
          </p>
        </div>
        <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setOpen(true)}>
          Schedule Live Class
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-32" />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<VideoCamera className="w-10 h-10" />}
          title="No live sessions scheduled"
          action={<Button onClick={() => setOpen(true)}>Schedule Live Class</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {sessions.map((s) => (
            <Card key={s.id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{s.title}</p>
                  <Badge tone="success">{s.platform === 'google_meet' ? 'Google Meet' : 'Zoom'}</Badge>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {formatColomboDateTime(s.starts_at)} • {s.duration_minutes} mins • {s.courses?.title}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={s.join_url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[38px] px-3 rounded-control border border-hairline text-xs font-medium inline-flex items-center"
                >
                  Open Link
                </a>
                <Button size="sm" variant="ghost" onClick={() => deleteLive(s.id)}>
                  <Trash className="w-4 h-4 text-terracotta" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Live Class">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createLive.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Course"
            value={form.course_id || courses[0]?.id || ''}
            onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Input
            label="Session Title"
            placeholder="e.g. Week 4 Live Past Paper Discussion"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              type="datetime-local"
              label="Start Time (Sri Lanka)"
              value={form.starts_at}
              onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))}
              required
            />
            <Select
              label="Platform"
              value={form.platform}
              onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
            >
              <option value="zoom">Zoom</option>
              <option value="google_meet">Google Meet</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <Input
            type="url"
            label="Join URL"
            placeholder="https://zoom.us/j/..."
            value={form.join_url}
            onChange={(e) => setForm((f) => ({ ...f, join_url: e.target.value }))}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Meeting ID (optional)"
              value={form.meeting_code}
              onChange={(e) => setForm((f) => ({ ...f, meeting_code: e.target.value }))}
            />
            <Input
              label="Passcode (optional)"
              value={form.passcode}
              onChange={(e) => setForm((f) => ({ ...f, passcode: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createLive.isPending}>
              Schedule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminNoticesPage() {
  const { tenant, profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [courseId, setCourseId] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-mini', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase.from('courses').select('id, title').eq('tenant_id', tenant!.id);
      return (data ?? []) as Pick<Course, 'id' | 'title'>[];
    },
  });

  const { data: notices = [], isLoading } = useQuery({
    queryKey: ['admin-notices', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('announcements')
        .select('*, courses(id, title)')
        .eq('tenant_id', tenant!.id)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });
      return (data ?? []) as unknown as Announcement[];
    },
  });

  const postNotice = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('announcements').insert({
        tenant_id: tenant!.id,
        course_id: courseId || null,
        title: title.trim(),
        body: body.trim(),
        is_pinned: isPinned,
        created_by: profile?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Announcement posted.');
      setTitle('');
      setBody('');
      setIsPinned(false);
      qc.invalidateQueries({ queryKey: ['admin-notices'] });
    },
  });

  const removeNotice = async (id: string) => {
    await supabase.from('announcements').delete().eq('id', id);
    qc.invalidateQueries({ queryKey: ['admin-notices'] });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="font-display text-3xl font-semibold">Notices & Announcements</h1>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postNotice.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Announcement Title"
            placeholder="e.g. Saturday Revision Class Time Change"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Textarea
            label="Message"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <Select label="Audience" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">All Students in Classroom</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
            <label className="flex items-center gap-2 text-sm cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="accent-tea w-4 h-4"
              />
              Pin to top of student dashboard
            </label>
          </div>
          <Button type="submit" loading={postNotice.isPending} leftIcon={<Megaphone className="w-4 h-4" />}>
            Post Announcement
          </Button>
        </form>
      </Card>

      {isLoading ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="space-y-3">
          {notices.map((n) => (
            <Card key={n.id} padding="sm" className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {n.is_pinned && <PushPin className="w-4 h-4 text-turmeric" weight="fill" />}
                  <h2 className="font-semibold">{n.title}</h2>
                  <Badge>{n.courses?.title ?? 'All Students'}</Badge>
                </div>
                <button
                  type="button"
                  onClick={() => removeNotice(n.id)}
                  className="text-muted hover:text-terracotta"
                  aria-label="Delete announcement"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-ink/90 whitespace-pre-wrap">{n.body}</p>
              <p className="text-xs text-muted">{formatColomboDateTime(n.created_at)}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminSessionsPage() {
  const { tenant } = useAuth();
  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['admin-active-sessions', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('active_sessions')
        .select('*, profiles(id, full_name, email, role)')
        .eq('tenant_id', tenant!.id)
        .order('last_heartbeat_at', { ascending: false })
        .limit(50);
      return (data ?? []) as unknown as ActiveSession[];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Active Student Sessions</h1>
        <p className="text-sm text-muted mt-1">
          Single-session security monitor. Only one active device is permitted per student account.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : sessions.length === 0 ? (
        <EmptyState title="No session activity yet" description="Student login activity will appear here." />
      ) : (
        <div className="grid gap-3">
          {sessions.map((s) => (
            <Card key={s.id} padding="sm" className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {s.device_label.toLowerCase().includes('phone') ||
                s.device_label.toLowerCase().includes('android') ? (
                  <DeviceMobile className="w-5 h-5 text-tea shrink-0" />
                ) : (
                  <Desktop className="w-5 h-5 text-muted shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">
                    {s.profiles?.full_name ?? 'User'} • {s.device_label}
                  </p>
                  <p className="text-xs text-muted truncate">
                    {s.profiles?.email} • Last active {formatColomboDateTime(s.last_heartbeat_at)}
                  </p>
                </div>
              </div>
              <Badge tone={s.is_active ? 'success' : 'neutral'}>
                {s.is_active ? 'Active' : 'Ended'}
              </Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
