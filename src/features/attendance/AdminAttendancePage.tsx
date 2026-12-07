import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X, Clock } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { AttendanceMode, AttendanceStatus, Course } from '@/shared/lib/database.types';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function AdminAttendancePage() {
  const { tenant, profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [courseId, setCourseId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [mode, setMode] = useState<AttendanceMode>('physical');

  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-mini', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase.from('courses').select('id, title').eq('tenant_id', tenant!.id);
      return (data ?? []) as Pick<Course, 'id' | 'title'>[];
    },
  });

  const activeCourseId = courseId || courses[0]?.id || '';

  const { data: enrolled = [], isLoading } = useQuery({
    queryKey: ['attendance-roster', activeCourseId],
    enabled: Boolean(activeCourseId),
    queryFn: async () => {
      const { data } = await supabase
        .from('enrollments')
        .select('student_id, profiles:student_id(id, full_name, email)')
        .eq('course_id', activeCourseId)
        .eq('status', 'active');
      return data ?? [];
    },
  });

  const { data: records = [] } = useQuery({
    queryKey: ['attendance-records', activeCourseId, date],
    enabled: Boolean(activeCourseId),
    queryFn: async () => {
      const { data } = await supabase
        .from('attendance')
        .select('*')
        .eq('course_id', activeCourseId)
        .eq('session_date', date);
      return data ?? [];
    },
  });

  const markAttendance = useMutation({
    mutationFn: async ({ studentId, status }: { studentId: string; status: AttendanceStatus }) => {
      const existing = records.find((r) => r.student_id === studentId);
      if (existing) {
        const { error } = await supabase
          .from('attendance')
          .update({ status, mode, marked_by: profile?.id ?? null })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('attendance').insert({
          tenant_id: tenant!.id,
          course_id: activeCourseId,
          student_id: studentId,
          session_date: date,
          mode,
          status,
          marked_by: profile?.id ?? null,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-records', activeCourseId, date] });
      toast.success('Attendance updated.');
    },
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Attendance</h1>
        <p className="text-sm text-muted mt-1">
          Mark physical hall, online live, or recorded class attendance in one tap.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <Select label="Course" value={activeCourseId} onChange={(e) => setCourseId(e.target.value)}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
        <Input type="date" label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value as AttendanceMode)}>
          <option value="physical">Physical Hall</option>
          <option value="online">Online Live</option>
          <option value="recorded">Recorded Lesson</option>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : enrolled.length === 0 ? (
        <EmptyState title="No enrolled students" description="Enroll students in this course to mark attendance." />
      ) : (
        <div className="grid gap-2.5">
          {enrolled.map((row) => {
            const p = row.profiles as unknown as { id: string; full_name: string; email: string } | null;
            const rec = records.find((r) => r.student_id === row.student_id);
            return (
              <Card key={row.student_id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{p?.full_name ?? 'Student'}</p>
                    {rec && (
                      <Badge
                        tone={
                          rec.status === 'present'
                            ? 'success'
                            : rec.status === 'late'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {rec.status} • {rec.mode}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted">{p?.email}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant={rec?.status === 'present' ? 'primary' : 'secondary'}
                    leftIcon={<Check className="w-4 h-4" />}
                    onClick={() => markAttendance.mutate({ studentId: row.student_id, status: 'present' })}
                  >
                    Present
                  </Button>
                  <Button
                    size="sm"
                    variant={rec?.status === 'late' ? 'accent' : 'secondary'}
                    leftIcon={<Clock className="w-4 h-4" />}
                    onClick={() => markAttendance.mutate({ studentId: row.student_id, status: 'late' })}
                  >
                    Late
                  </Button>
                  <Button
                    size="sm"
                    variant={rec?.status === 'absent' ? 'danger' : 'secondary'}
                    leftIcon={<X className="w-4 h-4" />}
                    onClick={() => markAttendance.mutate({ studentId: row.student_id, status: 'absent' })}
                  >
                    Absent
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
