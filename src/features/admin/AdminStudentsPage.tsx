import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  UploadSimple,
  Key,
  Power,
  WhatsappLogo,
  MagnifyingGlass,
  BookOpen,
  DownloadSimple,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Course, StudentRecord } from '@/shared/lib/database.types';
import { GRADES, MEDIUMS, SRI_LANKA_DISTRICTS } from '@/config/sriLanka';
import { buildWhatsAppLink } from '@/shared/lib/whatsapp';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

interface StudentRow extends Omit<StudentRecord, 'profiles'> {
  profiles: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    is_active: boolean;
    last_seen_at: string | null;
  };
}

export function AdminStudentsPage() {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StudentRow | null>(null);
  const [enrollTarget, setEnrollTarget] = useState<StudentRow | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    grade: 'A/L',
    examYear: '2026',
    medium: 'sinhala',
    school: '',
    phone: '',
    guardianName: '',
    guardianPhone: '',
    district: 'Colombo',
    courseIds: [] as string[],
  });

  const [csvText, setCsvText] = useState('');
  const [csvReport, setCsvReport] = useState<{
    created: Array<{ row: number; email: string; fullName: string }>;
    failed: Array<{ row: number; email: string; reason: string }>;
  } | null>(null);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['admin-students', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('students')
        .select('*, profiles!inner(id, full_name, email, phone, is_active, last_seen_at)')
        .eq('tenant_id', tenant!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as StudentRow[];
    },
  });

  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-mini', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('courses')
        .select('id, title, grade, medium')
        .eq('tenant_id', tenant!.id)
        .order('title');
      return (data ?? []) as Pick<Course, 'id' | 'title' | 'grade' | 'medium'>[];
    },
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ['admin-enrollments', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('enrollments')
        .select('id, course_id, student_id, status, is_free_card')
        .eq('tenant_id', tenant!.id);
      return data ?? [];
    },
  });

  const createStudent = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('create-student', { body: form });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Student account created & saved.');
      setAddOpen(false);
      setForm({
        fullName: '',
        email: '',
        password: '',
        grade: 'A/L',
        examYear: '2026',
        medium: 'sinhala',
        school: '',
        phone: '',
        guardianName: '',
        guardianPhone: '',
        district: 'Colombo',
        courseIds: [],
      });
      qc.invalidateQueries({ queryKey: ['admin-students'] });
      qc.invalidateQueries({ queryKey: ['admin-enrollments'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create student'),
  });

  const manageStudent = useMutation({
    mutationFn: async (payload: {
      action: 'reset_password' | 'set_active';
      studentId: string;
      newPassword?: string;
      isActive?: boolean;
    }) => {
      const { data, error } = await supabase.functions.invoke('manage-student', { body: payload });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.action === 'reset_password'
          ? 'Password reset. Student will be prompted to change it on login.'
          : vars.isActive
            ? 'Student activated.'
            : 'Student deactivated.'
      );
      setResetTarget(null);
      setNewPassword('');
      qc.invalidateQueries({ queryKey: ['admin-students'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Action failed'),
  });

  const toggleEnrollment = useMutation({
    mutationFn: async ({ studentId, courseId, enrolled }: { studentId: string; courseId: string; enrolled: boolean }) => {
      if (enrolled) {
        const { error } = await supabase
          .from('enrollments')
          .delete()
          .eq('student_id', studentId)
          .eq('course_id', courseId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('enrollments').upsert(
          {
            tenant_id: tenant!.id,
            course_id: courseId,
            student_id: studentId,
            status: 'active',
          },
          { onConflict: 'course_id,student_id' }
        );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-enrollments'] });
      toast.success('Enrollment updated.');
    },
  });

  const importCsv = useMutation({
    mutationFn: async () => {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) throw new Error('Provide a header row and at least one student row.');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = cols[idx] ?? '';
        });
        return {
          email: obj.email,
          password: obj.password,
          fullName: obj.fullname || obj.name,
          grade: obj.grade || 'A/L',
          medium: obj.medium || 'sinhala',
          school: obj.school || '',
          phone: obj.phone || '',
          guardianPhone: obj.guardianphone || obj.guardian_phone || '',
          district: obj.district || '',
        };
      });

      const { data, error } = await supabase.functions.invoke('bulk-import-students', {
        body: { rows },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      setCsvReport(data);
      toast.success(`Imported ${data.created?.length ?? 0} students.`);
      qc.invalidateQueries({ queryKey: ['admin-students'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'CSV import failed'),
  });

  const downloadCsvTemplate = () => {
    const sample =
      'email,password,name,grade,medium,school,phone,guardianPhone,district\n' +
      'kavindi@example.com,Pass1234,Kavindi Perera,A/L,sinhala,Visakha Vidyalaya,0771234567,0719876543,Colombo\n';
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devora-students-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      s.profiles.full_name.toLowerCase().includes(q) ||
      s.profiles.email.toLowerCase().includes(q) ||
      (s.school ?? '').toLowerCase().includes(q) ||
      (s.district ?? '').toLowerCase().includes(q);
    const matchGrade = gradeFilter === 'all' || s.grade === gradeFilter;
    return matchSearch && matchGrade;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{t('nav.students')}</h1>
          <p className="text-sm text-muted mt-1">
            Add students manually or via CSV. No public signup is permitted.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<UploadSimple className="w-4 h-4" />}
            onClick={() => {
              setCsvReport(null);
              setCsvOpen(true);
            }}
          >
            {t('admin.importCsv')}
          </Button>
          <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAddOpen(true)}>
            {t('admin.addStudent')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <MagnifyingGlass className="w-4 h-4 text-muted absolute left-3.5 top-3.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, school, or district..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-control bg-surface border border-hairline text-sm"
          />
        </div>
        <Select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
          <option value="all">All Grades</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No students found"
          description="Add your first student or import a CSV batch to get started."
          action={<Button onClick={() => setAddOpen(true)}>{t('admin.addStudent')}</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {filtered.map((st) => {
            const stEnrollments = enrollments.filter(
              (e) => e.student_id === st.id && e.status === 'active'
            );
            const wa = buildWhatsAppLink(st.profiles.phone || st.guardian_phone);
            return (
              <Card key={st.id} padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-base">{st.profiles.full_name}</p>
                    <Badge tone={st.profiles.is_active ? 'success' : 'danger'}>
                      {st.profiles.is_active ? t('common.active') : t('common.inactive')}
                    </Badge>
                    <Badge>{st.grade}</Badge>
                    <Badge>{st.medium}</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {st.profiles.email}
                    {st.profiles.phone ? ` • ${st.profiles.phone}` : ''}
                    {st.school ? ` • ${st.school}` : ''}
                    {st.district ? ` (${st.district})` : ''}
                  </p>
                  <p className="text-xs text-muted">
                    Enrolled in {stEnrollments.length} course(s)
                    {st.guardian_phone ? ` • Guardian: ${st.guardian_phone}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<BookOpen className="w-4 h-4" />}
                    onClick={() => setEnrollTarget(st)}
                  >
                    Courses ({stEnrollments.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Key className="w-4 h-4" />}
                    onClick={() => setResetTarget(st)}
                  >
                    Reset PW
                  </Button>
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] px-3 rounded-control border border-hairline hover:bg-surface-alt inline-flex items-center gap-1.5 text-xs font-medium"
                    >
                      <WhatsappLogo className="w-4 h-4 text-tea" weight="fill" />
                      WhatsApp
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Power className="w-4 h-4" />}
                    onClick={() =>
                      manageStudent.mutate({
                        action: 'set_active',
                        studentId: st.id,
                        isActive: !st.profiles.is_active,
                      })
                    }
                  >
                    {st.profiles.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Student Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('admin.addStudent')}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createStudent.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Full Name"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              required
            />
            <Input
              type="email"
              label="Email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
            <Input
              type="password"
              label="Initial Password (min 6 chars)"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required
              minLength={6}
            />
            <Input
              label="Student Phone"
              placeholder="0771234567"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
            <Select
              label="Grade"
              value={form.grade}
              onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
            <Select
              label="Medium"
              value={form.medium}
              onChange={(e) => setForm((f) => ({ ...f, medium: e.target.value }))}
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
            <Input
              label="School"
              placeholder="Royal College / Visakha Vidyalaya"
              value={form.school}
              onChange={(e) => setForm((f) => ({ ...f, school: e.target.value }))}
            />
            <Select
              label="District"
              value={form.district}
              onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
            >
              {SRI_LANKA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            <Input
              label="Guardian Name"
              value={form.guardianName}
              onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))}
            />
            <Input
              label="Guardian Phone"
              placeholder="0712345678"
              value={form.guardianPhone}
              onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))}
            />
          </div>

          {courses.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Enroll in Courses</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {courses.map((c) => {
                  const checked = form.courseIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-control border border-hairline cursor-pointer text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((f) => ({
                            ...f,
                            courseIds: checked
                              ? f.courseIds.filter((id) => id !== c.id)
                              : [...f.courseIds, c.id],
                          }))
                        }
                        className="accent-tea w-4 h-4"
                      />
                      <span className="truncate">{c.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createStudent.isPending}>
              {t('admin.addStudent')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Enrollments Modal */}
      <Modal
        open={Boolean(enrollTarget)}
        onClose={() => setEnrollTarget(null)}
        title={`Enrollments — ${enrollTarget?.profiles.full_name ?? ''}`}
      >
        <div className="space-y-2.5">
          {courses.map((c) => {
            const isEnrolled = enrollments.some(
              (e) => e.student_id === enrollTarget?.id && e.course_id === c.id && e.status === 'active'
            );
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-3 rounded-control border border-hairline"
              >
                <div>
                  <p className="font-medium text-sm">{c.title}</p>
                  <p className="text-xs text-muted">
                    {c.grade} • {c.medium}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={isEnrolled ? 'secondary' : 'primary'}
                  onClick={() =>
                    enrollTarget &&
                    toggleEnrollment.mutate({
                      studentId: enrollTarget.id,
                      courseId: c.id,
                      enrolled: isEnrolled,
                    })
                  }
                >
                  {isEnrolled ? 'Remove' : 'Enroll'}
                </Button>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.profiles.full_name ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!resetTarget) return;
            manageStudent.mutate({
              action: 'reset_password',
              studentId: resetTarget.id,
              newPassword,
            });
          }}
          className="space-y-4"
        >
          <Input
            type="password"
            label="New Temporary Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={6}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={manageStudent.isPending}>
              Reset Password
            </Button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Bulk Import Students (CSV)"
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Columns: <code>email,password,name,grade,medium,school,phone,guardianPhone,district</code>
            </p>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<DownloadSimple className="w-4 h-4" />}
              onClick={downloadCsvTemplate}
            >
              Template CSV
            </Button>
          </div>

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV rows here..."
            className="w-full p-3 rounded-control bg-surface border border-hairline font-mono text-xs"
          />

          {csvReport && (
            <div className="p-3 rounded-control bg-surface-alt text-xs space-y-1">
              <p className="font-semibold text-tea">Created: {csvReport.created.length}</p>
              {csvReport.failed.length > 0 && (
                <div className="text-terracotta space-y-0.5">
                  <p className="font-semibold">Failed: {csvReport.failed.length}</p>
                  {csvReport.failed.map((f) => (
                    <p key={`${f.row}-${f.email}`}>
                      Row {f.row} ({f.email}): {f.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCsvOpen(false)}>
              Close
            </Button>
            <Button loading={importCsv.isPending} onClick={() => importCsv.mutate()}>
              Run Import
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
