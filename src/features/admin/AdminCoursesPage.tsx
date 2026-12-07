import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  DotsSixVertical,
  YoutubeLogo,
  FilePdf,
  Trash,
  Eye,
  EyeSlash,
  ArrowLeft,
  Users,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Course, CourseMonth, Lesson, LessonResource } from '@/shared/lib/database.types';
import {
  CLASS_TYPES,
  COMMON_SUBJECTS,
  GRADES,
  MEDIUMS,
  formatLKR,
  getCurrentBillingMonth,
} from '@/config/sriLanka';
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from '@/shared/lib/youtube';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select, Textarea } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function AdminCoursesPage() {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseForm, setCourseForm] = useState({
    title: '',
    subject: 'Chemistry',
    grade: 'A/L',
    exam_year: '2026',
    medium: 'sinhala',
    class_type: 'theory',
    monthly_fee_lkr: 3500,
    description: '',
    is_published: true,
  });

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ['admin-courses', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('tenant_id', tenant!.id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Course[];
    },
  });

  const createCourse = useMutation({
    mutationFn: async () => {
      const slug =
        courseForm.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') +
        '-' +
        Date.now().toString().slice(-4);

      const { data, error } = await supabase
        .from('courses')
        .insert({
          tenant_id: tenant!.id,
          slug,
          ...courseForm,
        })
        .select()
        .single<Course>();
      if (error) throw error;
      return data;
    },
    onSuccess: (created) => {
      toast.success('Course created.');
      setCourseModalOpen(false);
      qc.invalidateQueries({ queryKey: ['admin-courses'] });
      setSelectedCourse(created);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create course'),
  });

  const togglePublish = useMutation({
    mutationFn: async (c: Course) => {
      const { error } = await supabase
        .from('courses')
        .update({ is_published: !c.is_published })
        .eq('id', c.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-courses'] });
      toast.success('Course publish status updated.');
    },
  });

  if (selectedCourse) {
    return (
      <CourseCurriculumBuilder
        course={selectedCourse}
        onBack={() => setSelectedCourse(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{t('nav.courses')}</h1>
          <p className="text-sm text-muted mt-1">
            Build courses, monthly sections, unlisted YouTube lessons, and gated PDF resources.
          </p>
        </div>
        <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCourseModalOpen(true)}>
          {t('admin.addCourse')}
        </Button>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description="Create your first course to organize monthly tuition lessons."
          action={<Button onClick={() => setCourseModalOpen(true)}>{t('admin.addCourse')}</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((course) => (
            <Card key={course.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={course.is_published ? 'success' : 'neutral'}>
                    {course.is_published ? t('common.published') : t('common.draft')}
                  </Badge>
                  <span className="text-sm font-semibold text-tea">
                    {formatLKR(course.monthly_fee_lkr)}
                    <span className="text-xs font-normal text-muted">/mo</span>
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold leading-snug">{course.title}</h2>
                <p className="text-xs text-muted">
                  {course.subject} • {course.grade} • {course.medium} • {course.class_type}
                </p>
                {course.description && (
                  <p className="text-sm text-muted line-clamp-2">{course.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-hairline">
                <Button size="sm" className="flex-1" onClick={() => setSelectedCourse(course)}>
                  Manage Lessons
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => togglePublish.mutate(course)}
                  title={course.is_published ? 'Move to Draft' : 'Publish'}
                >
                  {course.is_published ? (
                    <EyeSlash className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={t('admin.addCourse')}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCourse.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Course Title"
            placeholder="e.g. 2026 A/L Chemistry — Theory"
            value={courseForm.title}
            onChange={(e) => setCourseForm((f) => ({ ...f, title: e.target.value }))}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Select
              label="Subject"
              value={courseForm.subject}
              onChange={(e) => setCourseForm((f) => ({ ...f, subject: e.target.value }))}
            >
              {COMMON_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              label="Grade"
              value={courseForm.grade}
              onChange={(e) => setCourseForm((f) => ({ ...f, grade: e.target.value }))}
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
            <Select
              label="Medium"
              value={courseForm.medium}
              onChange={(e) => setCourseForm((f) => ({ ...f, medium: e.target.value }))}
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
            <Select
              label="Class Type"
              value={courseForm.class_type}
              onChange={(e) => setCourseForm((f) => ({ ...f, class_type: e.target.value }))}
            >
              {CLASS_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct.charAt(0).toUpperCase() + ct.slice(1)}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              label="Monthly Fee (LKR)"
              min={0}
              value={courseForm.monthly_fee_lkr}
              onChange={(e) =>
                setCourseForm((f) => ({ ...f, monthly_fee_lkr: Number(e.target.value) }))
              }
            />
            <Input
              label="Exam Year / Batch"
              placeholder="2026"
              value={courseForm.exam_year}
              onChange={(e) => setCourseForm((f) => ({ ...f, exam_year: e.target.value }))}
            />
          </div>
          <Textarea
            label="Description"
            value={courseForm.description}
            onChange={(e) => setCourseForm((f) => ({ ...f, description: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={courseForm.is_published}
              onChange={(e) => setCourseForm((f) => ({ ...f, is_published: e.target.checked }))}
              className="accent-tea w-4 h-4"
            />
            Publish immediately
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createCourse.isPending}>
              Create Course
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function CourseCurriculumBuilder({ course, onBack }: { course: Course; onBack: () => void }) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [monthOpen, setMonthOpen] = useState(false);
  const [monthTitle, setMonthTitle] = useState('');
  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());

  const [lessonOpen, setLessonOpen] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    month_id: '',
    title: '',
    description: '',
    youtubeUrl: '',
    is_free_preview: false,
    publish_at: new Date().toISOString().slice(0, 16),
  });

  const [dragLessonId, setDragLessonId] = useState<string | null>(null);
  const [watchersLesson, setWatchersLesson] = useState<Lesson | null>(null);

  const extractedId = extractYouTubeVideoId(lessonForm.youtubeUrl);

  const { data: months = [] } = useQuery({
    queryKey: ['course-months', course.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('course_months')
        .select('*')
        .eq('course_id', course.id)
        .order('sort_order', { ascending: true });
      return (data ?? []) as CourseMonth[];
    },
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ['course-lessons', course.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('lessons')
        .select('*')
        .eq('course_id', course.id)
        .order('sort_order', { ascending: true });
      return (data ?? []) as Lesson[];
    },
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['course-resources', course.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('lesson_resources')
        .select('*')
        .eq('course_id', course.id)
        .order('created_at', { ascending: false });
      return (data ?? []) as LessonResource[];
    },
  });

  const { data: watchers = [] } = useQuery({
    queryKey: ['lesson-watchers', watchersLesson?.id],
    enabled: Boolean(watchersLesson?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('lesson_progress')
        .select('student_id, max_watched_percent, is_completed, last_watched_at, profiles(full_name, email)')
        .eq('lesson_id', watchersLesson!.id)
        .order('last_watched_at', { ascending: false });
      return data ?? [];
    },
  });

  const addMonth = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('course_months').insert({
        tenant_id: tenant!.id,
        course_id: course.id,
        title: monthTitle.trim(),
        billing_month: billingMonth || null,
        sort_order: months.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Month / section added.');
      setMonthOpen(false);
      setMonthTitle('');
      qc.invalidateQueries({ queryKey: ['course-months', course.id] });
    },
  });

  const addLesson = useMutation({
    mutationFn: async () => {
      if (lessonForm.youtubeUrl.trim() && !extractedId) {
        throw new Error('Could not extract a valid 11-character YouTube video ID from that link.');
      }

      const { data: createdLesson, error } = await supabase
        .from('lessons')
        .insert({
          tenant_id: tenant!.id,
          course_id: course.id,
          month_id: lessonForm.month_id || months[0]?.id || null,
          title: lessonForm.title.trim(),
          description: lessonForm.description.trim(),
          is_free_preview: lessonForm.is_free_preview,
          publish_at: new Date(lessonForm.publish_at).toISOString(),
          sort_order: lessons.length,
          has_video: false,
        })
        .select()
        .single<Lesson>();

      if (error || !createdLesson) throw error ?? new Error('Failed to create lesson');

      if (extractedId) {
        const { data: vRes, error: vErr } = await supabase.functions.invoke('save-lesson-video', {
          body: { lessonId: createdLesson.id, videoId: extractedId, provider: 'youtube' },
        });
        if (vErr || vRes?.error) {
          throw new Error(vRes?.error ?? vErr?.message ?? 'Failed to save video ID');
        }
      }
    },
    onSuccess: () => {
      toast.success('Lesson created & video secured.');
      setLessonOpen(false);
      setLessonForm({
        month_id: months[0]?.id ?? '',
        title: '',
        description: '',
        youtubeUrl: '',
        is_free_preview: false,
        publish_at: new Date().toISOString().slice(0, 16),
      });
      qc.invalidateQueries({ queryKey: ['course-lessons', course.id] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create lesson'),
  });

  const handleDropReorder = async (targetLessonId: string) => {
    if (!dragLessonId || dragLessonId === targetLessonId) return;
    const ordered = [...lessons];
    const fromIdx = ordered.findIndex((l) => l.id === dragLessonId);
    const toIdx = ordered.findIndex((l) => l.id === targetLessonId);
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);

    await Promise.all(
      ordered.map((l, idx) =>
        supabase.from('lessons').update({ sort_order: idx }).eq('id', l.id)
      )
    );
    setDragLessonId(null);
    qc.invalidateQueries({ queryKey: ['course-lessons', course.id] });
    toast.info('Lesson order updated.');
  };

  const handlePdfUpload = async (lessonId: string, file: File) => {
    if (!tenant) return;
    const path = `${tenant.id}/${course.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error: upErr } = await supabase.storage.from('lesson-resources').upload(path, file);
    if (upErr) {
      toast.error(upErr.message);
      return;
    }
    const { error: dbErr } = await supabase.from('lesson_resources').insert({
      tenant_id: tenant.id,
      course_id: course.id,
      lesson_id: lessonId,
      title: file.name.replace(/\.pdf$/i, ''),
      resource_type: 'notes',
      storage_path: path,
      file_size_bytes: file.size,
      mime_type: file.type || 'application/pdf',
    });
    if (dbErr) {
      toast.error(dbErr.message);
      return;
    }
    toast.success('PDF attached to lesson.');
    qc.invalidateQueries({ queryKey: ['course-resources', course.id] });
  };

  const deleteLesson = async (id: string) => {
    await supabase.from('lessons').delete().eq('id', id);
    qc.invalidateQueries({ queryKey: ['course-lessons', course.id] });
    toast.info('Lesson deleted.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={onBack}>
            Back
          </Button>
          <div>
            <h1 className="font-display text-2xl font-semibold">{course.title}</h1>
            <p className="text-xs text-muted">
              Drag lessons to reorder • Video IDs are stored in the private table only
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setMonthOpen(true)}>
            {t('admin.addMonth')}
          </Button>
          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setLessonForm((f) => ({ ...f, month_id: months[0]?.id ?? '' }));
              setLessonOpen(true);
            }}
          >
            {t('admin.addLesson')}
          </Button>
        </div>
      </div>

      {months.length === 0 && lessons.length === 0 ? (
        <EmptyState
          title="Start building your curriculum"
          description="Add a month (e.g. December 2026) and attach your Unlisted YouTube lessons."
          action={<Button onClick={() => setMonthOpen(true)}>{t('admin.addMonth')}</Button>}
        />
      ) : (
        <div className="space-y-5">
          {(months.length > 0 ? months : [{ id: '__unassigned', title: 'Lessons', billing_month: null } as CourseMonth]).map(
            (month) => {
              const monthLessons = lessons.filter((l) =>
                month.id === '__unassigned' ? !l.month_id : l.month_id === month.id
              );
              return (
                <Card key={month.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
                    <div>
                      <h2 className="font-display text-lg font-semibold">{month.title}</h2>
                      {month.billing_month && (
                        <p className="text-xs text-muted">Billing Month: {month.billing_month}</p>
                      )}
                    </div>
                    <Badge>{monthLessons.length} lessons</Badge>
                  </div>

                  {monthLessons.length === 0 ? (
                    <p className="text-xs text-muted py-2">No lessons in this section yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {monthLessons.map((lesson) => {
                        const lessonPdfs = resources.filter((r) => r.lesson_id === lesson.id);
                        return (
                          <div
                            key={lesson.id}
                            draggable
                            onDragStart={() => setDragLessonId(lesson.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleDropReorder(lesson.id)}
                            className="p-3 rounded-control border border-hairline bg-surface-alt/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-move"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <DotsSixVertical className="w-5 h-5 text-muted shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-medium text-sm">{lesson.title}</p>
                                  {lesson.has_video && (
                                    <Badge tone="success">
                                      <YoutubeLogo className="w-3.5 h-3.5" weight="fill" />
                                      Secured Video
                                    </Badge>
                                  )}
                                  {lesson.is_free_preview && (
                                    <Badge tone="warning">{t('common.freePreview')}</Badge>
                                  )}
                                  {lessonPdfs.length > 0 && (
                                    <Badge>
                                      <FilePdf className="w-3.5 h-3.5" /> {lessonPdfs.length} PDF
                                    </Badge>
                                  )}
                                </div>
                                {lesson.description && (
                                  <p className="text-xs text-muted truncate mt-0.5">{lesson.description}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <label className="min-h-[34px] px-2.5 rounded-control border border-hairline bg-surface hover:bg-surface-alt inline-flex items-center gap-1 text-xs font-medium cursor-pointer">
                                <FilePdf className="w-3.5 h-3.5 text-terracotta" />
                                Attach PDF
                                <input
                                  type="file"
                                  accept="application/pdf"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handlePdfUpload(lesson.id, f);
                                  }}
                                />
                              </label>
                              <Button
                                size="sm"
                                variant="secondary"
                                leftIcon={<Users className="w-3.5 h-3.5" />}
                                onClick={() => setWatchersLesson(lesson)}
                              >
                                Watchers
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteLesson(lesson.id)}
                                aria-label="Delete lesson"
                              >
                                <Trash className="w-4 h-4 text-terracotta" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            }
          )}
        </div>
      )}

      {/* Add Month Modal */}
      <Modal open={monthOpen} onClose={() => setMonthOpen(false)} title={t('admin.addMonth')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMonth.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Section / Month Title"
            placeholder="e.g. December 2026 — Organic Chemistry"
            value={monthTitle}
            onChange={(e) => setMonthTitle(e.target.value)}
            required
          />
          <Input
            type="month"
            label="Billing Month (for optional fee lock)"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMonthOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addMonth.isPending}>
              Add Section
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Lesson Modal with YouTube ID Extractor + Preview */}
      <Modal open={lessonOpen} onClose={() => setLessonOpen(false)} title={t('admin.addLesson')} size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addLesson.mutate();
          }}
          className="space-y-4"
        >
          {months.length > 0 && (
            <Select
              label="Month / Section"
              value={lessonForm.month_id}
              onChange={(e) => setLessonForm((f) => ({ ...f, month_id: e.target.value }))}
            >
              {months.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          )}

          <Input
            label="Lesson Title"
            placeholder="e.g. Lesson 01 — Nomenclature & Isomerism"
            value={lessonForm.title}
            onChange={(e) => setLessonForm((f) => ({ ...f, title: e.target.value }))}
            required
          />

          <div className="space-y-2">
            <Input
              label="YouTube Link (Unlisted)"
              placeholder="https://youtu.be/... or https://www.youtube.com/watch?v=..."
              value={lessonForm.youtubeUrl}
              onChange={(e) => setLessonForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
              helperText={t('admin.youtubeHelper')}
              error={
                lessonForm.youtubeUrl.trim() && !extractedId
                  ? 'Could not detect a valid 11-character YouTube video ID.'
                  : undefined
              }
            />
            {extractedId && (
              <div className="flex items-center gap-3 p-3 rounded-control border border-tea/30 bg-tea/5">
                <img
                  src={getYouTubeThumbnailUrl(extractedId)}
                  alt="YouTube thumbnail preview"
                  className="w-28 h-16 rounded object-cover border border-hairline shrink-0"
                />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-tea">Valid YouTube ID extracted</p>
                  <p className="font-mono text-muted">ID: {extractedId}</p>
                  <p className="text-muted">Stored privately in lesson_videos (never exposed in lists).</p>
                </div>
              </div>
            )}
          </div>

          <Textarea
            label="Lesson Notes / Summary"
            value={lessonForm.description}
            onChange={(e) => setLessonForm((f) => ({ ...f, description: e.target.value }))}
          />

          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <Input
              type="datetime-local"
              label="Schedule Publish Time"
              value={lessonForm.publish_at}
              onChange={(e) => setLessonForm((f) => ({ ...f, publish_at: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-sm cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={lessonForm.is_free_preview}
                onChange={(e) =>
                  setLessonForm((f) => ({ ...f, is_free_preview: e.target.checked }))
                }
                className="accent-tea w-4 h-4"
              />
              Mark as Free Preview lesson
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLessonOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addLesson.isPending}>
              Save Lesson
            </Button>
          </div>
        </form>
      </Modal>

      {/* Watchers Modal */}
      <Modal
        open={Boolean(watchersLesson)}
        onClose={() => setWatchersLesson(null)}
        title={`Students Who Watched — ${watchersLesson?.title ?? ''}`}
      >
        {watchers.length === 0 ? (
          <p className="text-sm text-muted">No students have watched this lesson yet.</p>
        ) : (
          <div className="divide-y divide-hairline">
            {watchers.map((w) => {
              const p = w.profiles as unknown as { full_name: string; email: string } | null;
              return (
                <div key={w.student_id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium">{p?.full_name ?? 'Student'}</p>
                    <p className="text-xs text-muted">{p?.email}</p>
                  </div>
                  <Badge tone={w.is_completed ? 'success' : 'neutral'}>
                    {w.max_watched_percent}% {w.is_completed ? '• Done' : ''}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
