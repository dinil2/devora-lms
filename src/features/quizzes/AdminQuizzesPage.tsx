import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Exam, Trash, Eye, EyeSlash, Trophy } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Course, Quiz, QuizQuestion } from '@/shared/lib/database.types';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input, Select, Textarea } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { EmptyState, Skeleton } from '@/shared/ui/States';

export function AdminQuizzesPage() {
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [quizForm, setQuizForm] = useState({
    course_id: '',
    title: '',
    description: '',
    time_limit_minutes: 30,
    show_leaderboard: true,
    is_published: true,
  });

  const [qText, setQText] = useState('');
  const [options, setOptions] = useState(['', '', '', '', '']);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [explanation, setExplanation] = useState('');

  const { data: courses = [] } = useQuery({
    queryKey: ['admin-courses-mini', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase.from('courses').select('id, title').eq('tenant_id', tenant!.id);
      return (data ?? []) as Pick<Course, 'id' | 'title'>[];
    },
  });

  const { data: quizzes = [], isLoading } = useQuery({
    queryKey: ['admin-quizzes', tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('*, courses(id, title)')
        .eq('tenant_id', tenant!.id)
        .order('created_at', { ascending: false });
      return (data ?? []) as unknown as Quiz[];
    },
  });

  const { data: questions = [] } = useQuery({
    queryKey: ['admin-quiz-questions', activeQuiz?.id],
    enabled: Boolean(activeQuiz?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', activeQuiz!.id)
        .order('sort_order', { ascending: true });
      return (data ?? []) as QuizQuestion[];
    },
  });

  const createQuiz = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('quizzes')
        .insert({
          tenant_id: tenant!.id,
          course_id: quizForm.course_id || courses[0]?.id,
          title: quizForm.title.trim(),
          description: quizForm.description.trim(),
          time_limit_minutes: quizForm.time_limit_minutes || null,
          show_leaderboard: quizForm.show_leaderboard,
          is_published: quizForm.is_published,
        })
        .select()
        .single<Quiz>();
      if (error) throw error;
      return data;
    },
    onSuccess: (created) => {
      toast.success('Quiz created. Now add your MCQ questions.');
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['admin-quizzes'] });
      setActiveQuiz(created);
    },
  });

  const addQuestion = useMutation({
    mutationFn: async () => {
      if (!activeQuiz || !tenant) return;
      const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
      if (cleanOpts.length < 2) throw new Error('Enter at least 2 options.');
      const { error } = await supabase.from('quiz_questions').insert({
        tenant_id: tenant.id,
        quiz_id: activeQuiz.id,
        question_text: qText.trim(),
        options: cleanOpts,
        correct_option_index: Math.min(correctIdx, cleanOpts.length - 1),
        explanation: explanation.trim(),
        marks: 1,
        sort_order: questions.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Question added.');
      setQText('');
      setOptions(['', '', '', '', '']);
      setCorrectIdx(0);
      setExplanation('');
      qc.invalidateQueries({ queryKey: ['admin-quiz-questions', activeQuiz?.id] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to add question'),
  });

  const toggleQuizField = async (q: Quiz, field: 'is_published' | 'show_leaderboard') => {
    await supabase
      .from('quizzes')
      .update({ [field]: !q[field] })
      .eq('id', q.id);
    qc.invalidateQueries({ queryKey: ['admin-quizzes'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">MCQ Quizzes & Tests</h1>
          <p className="text-sm text-muted mt-1">
            Supports 4-option (O/L) and 5-option (A/L) MCQs with auto-marking and optional leaderboard.
          </p>
        </div>
        <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setOpen(true)}>
          New Quiz
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-32" />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={<Exam className="w-10 h-10" />}
          title="No quizzes created yet"
          action={<Button onClick={() => setOpen(true)}>Create First Quiz</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {quizzes.map((q) => (
            <Card key={q.id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold">{q.title}</p>
                  <Badge tone={q.is_published ? 'success' : 'neutral'}>
                    {q.is_published ? 'Published' : 'Draft'}
                  </Badge>
                  <Badge tone={q.show_leaderboard ? 'warning' : 'neutral'}>
                    <Trophy className="w-3.5 h-3.5" />
                    {q.show_leaderboard ? 'Leaderboard ON' : 'Leaderboard OFF'}
                  </Badge>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {q.courses?.title} {q.time_limit_minutes ? `• ${q.time_limit_minutes} mins` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => setActiveQuiz(q)}>
                  Manage Questions
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleQuizField(q, 'show_leaderboard')}
                  title="Toggle Leaderboard"
                >
                  <Trophy className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleQuizField(q, 'is_published')}
                  title="Toggle Publish"
                >
                  {q.is_published ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Quiz Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="Create MCQ Quiz">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createQuiz.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Course"
            value={quizForm.course_id || courses[0]?.id || ''}
            onChange={(e) => setQuizForm((f) => ({ ...f, course_id: e.target.value }))}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Input
            label="Quiz Title"
            placeholder="e.g. Organic Chemistry — MCQ Paper 01"
            value={quizForm.title}
            onChange={(e) => setQuizForm((f) => ({ ...f, title: e.target.value }))}
            required
          />
          <Textarea
            label="Instructions (optional)"
            value={quizForm.description}
            onChange={(e) => setQuizForm((f) => ({ ...f, description: e.target.value }))}
          />
          <Input
            type="number"
            label="Time Limit (minutes)"
            min={1}
            value={quizForm.time_limit_minutes}
            onChange={(e) =>
              setQuizForm((f) => ({ ...f, time_limit_minutes: Number(e.target.value) }))
            }
          />
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={quizForm.show_leaderboard}
              onChange={(e) => setQuizForm((f) => ({ ...f, show_leaderboard: e.target.checked }))}
              className="accent-tea w-4 h-4"
            />
            Show class leaderboard
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createQuiz.isPending}>
              Create Quiz
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage Questions Modal */}
      <Modal
        open={Boolean(activeQuiz)}
        onClose={() => setActiveQuiz(null)}
        title={`Questions — ${activeQuiz?.title ?? ''}`}
        size="xl"
      >
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addQuestion.mutate();
            }}
            className="space-y-3 p-4 rounded-card bg-surface-alt/50 border border-hairline"
          >
            <Textarea
              label="Question Text"
              placeholder="Enter question..."
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              required
            />
            <div className="grid sm:grid-cols-2 gap-2.5">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={correctIdx === idx}
                    onChange={() => setCorrectIdx(idx)}
                    aria-label={`Mark option ${idx + 1} correct`}
                    className="accent-tea w-4 h-4 shrink-0"
                  />
                  <Input
                    placeholder={`Option ${idx + 1}${idx === 4 ? ' (optional for 4-opt O/L)' : ''}`}
                    value={opt}
                    onChange={(e) =>
                      setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                  />
                </div>
              ))}
            </div>
            <Input
              label="Explanation (shown after submission)"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
            />
            <Button type="submit" size="sm" loading={addQuestion.isPending}>
              Add Question
            </Button>
          </form>

          <div className="space-y-2.5">
            {questions.map((q, idx) => (
              <div key={q.id} className="p-3 rounded-control border border-hairline space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-sm">
                    {idx + 1}. {q.question_text}
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await supabase.from('quiz_questions').delete().eq('id', q.id);
                      qc.invalidateQueries({ queryKey: ['admin-quiz-questions', activeQuiz?.id] });
                    }}
                    className="text-muted hover:text-terracotta"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-tea">
                  Correct: ({q.correct_option_index + 1}) {q.options[q.correct_option_index]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
