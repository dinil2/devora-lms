import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { VideoCamera, LockKey, UploadSimple } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { LiveSession } from '@/shared/lib/database.types';
import { formatColomboDateTime } from '@/config/sriLanka';
import { compressImageFile } from '@/shared/lib/imageCompress';
import { setAppLanguage } from '@/i18n';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { LiveClassIllustration } from '@/shared/ui/VectorIllustrations';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function StudentTimetablePage() {
  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['student-timetable'],
    queryFn: async () => {
      const { data } = await supabase
        .from('live_sessions')
        .select('*, courses(id, title, subject)')
        .gte('starts_at', new Date(Date.now() - 86400_000).toISOString())
        .order('starts_at', { ascending: true })
        .limit(20);
      return (data ?? []) as unknown as LiveSession[];
    },
  });

  if (isLoading) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Weekly Timetable</h1>
        <p className="text-sm text-muted mt-1">All times shown in Sri Lanka Standard Time (Asia/Colombo).</p>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<LiveClassIllustration className="w-64 h-auto mx-auto" />}
          title="No upcoming classes on your timetable"
          description="When your teacher schedules live sessions, they appear here automatically."
        />
      ) : (
        <div className="grid gap-3">
          {DAYS.map((day) => {
            const daySessions = sessions.filter((s) => {
              const weekday = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Asia/Colombo',
                weekday: 'long',
              }).format(new Date(s.starts_at));
              return weekday === day;
            });
            if (daySessions.length === 0) return null;
            return (
              <Card key={day} padding="sm" className="space-y-2.5">
                <h2 className="font-display text-lg font-semibold text-tea">{day}</h2>
                {daySessions.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-control border border-hairline bg-surface-alt/40 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-medium text-sm">{s.title}</p>
                      <p className="text-xs text-muted">
                        {formatColomboDateTime(s.starts_at)} • {s.duration_minutes} mins • {s.courses?.title}
                      </p>
                    </div>
                    <a
                      href={s.join_url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] px-3 rounded-control bg-tea text-tea-fg inline-flex items-center gap-1.5 text-xs font-medium"
                    >
                      <VideoCamera className="w-4 h-4" />
                      Join
                    </a>
                  </div>
                ))}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudentProfilePage() {
  const { t } = useTranslation();
  const { profile, student, tenant, refreshProfile } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [school, setSchool] = useState(student?.school ?? '');
  const lang = 'en' as const;
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [newPassword, setNewPassword] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenant || !profile) return;
    try {
      const compressed = await compressImageFile(file, 400, 0.82);
      const path = `${tenant.id}/${profile.id}/avatar-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('student-avatars')
        .upload(path, compressed, { upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('student-avatars').getPublicUrl(path);
      setAvatarUrl(pub.publicUrl);
      toast.success('Photo uploaded! Click Save Changes.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!profile) return;
      const { error: pErr } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          preferred_language: lang,
          avatar_url: avatarUrl || null,
        })
        .eq('id', profile.id);
      if (pErr) throw pErr;

      if (student) {
        const { error: sErr } = await supabase
          .from('students')
          .update({ school: school.trim() || null })
          .eq('id', student.id);
        if (sErr) throw sErr;
      }

      if (newPassword.trim()) {
        if (newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
        const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
        if (pwErr) throw pwErr;
      }

      setAppLanguage(lang);
    },
    onSuccess: async () => {
      setNewPassword('');
      await refreshProfile();
      toast.success('Profile updated.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">{t('nav.profile')}</h1>
        <p className="text-sm text-muted mt-1">{t('student.profileNotice')}</p>
      </div>

      {/* Read-only admin-managed academic fields */}
      <Card padding="sm" className="bg-surface-alt/40 flex flex-wrap items-center gap-2 text-sm">
        <Badge>{profile?.email}</Badge>
        {student?.grade && <Badge tone="success">{student.grade}</Badge>}
        {student?.medium && <Badge>{student.medium} medium</Badge>}
        {student?.district && <Badge>{student.district}</Badge>}
      </Card>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile.mutate();
          }}
          className="space-y-4"
        >
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                className="w-16 h-16 rounded-full object-cover border border-hairline"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-tea text-tea-fg flex items-center justify-center font-display text-xl font-bold">
                {fullName.charAt(0).toUpperCase() || 'S'}
              </div>
            )}
            <label className="min-h-[44px] px-4 rounded-control border border-hairline bg-surface hover:bg-surface-alt inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <UploadSimple className="w-4 h-4" />
              Change Photo
              <input type="file" accept="image/*" className="sr-only" onChange={handleAvatarUpload} />
            </label>
          </div>

          <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input label="School" value={school} onChange={(e) => setSchool(e.target.value)} />
          </div>
          <div className="hidden" />
          <Input
            type="password"
            label="New Password (leave blank to keep current)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />

          <Button type="submit" loading={saveProfile.isPending} leftIcon={<LockKey className="w-4 h-4" />}>
            Save Changes
          </Button>
        </form>
      </Card>
    </div>
  );
}
