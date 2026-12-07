import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trophy, CheckCircle, XCircle, ArrowLeft } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import type { Quiz, QuizAttempt } from '@/shared/lib/database.types';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { QuizTrophyIllustration } from '@/shared/ui/VectorIllustrations';
import { EmptyState, Skeleton } from '@/shared/ui/States';

interface StudentQuestion {
  id: string;
  quiz_id: string;
  question_text: string;
  options: string[];
  marks: number;
  sort_order: number;
}

interface GradedResult {
  attempt_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  review: Array<{
    question_id: string;
    question_text: string;
    options: string[];
    chosen_index: number | null;
    correct_index: number;
    explanation: string;
    is_correct: boolean;
  }>;
}

export function StudentQuizzesPage() {
  const { profile, tenant } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();

  const [takingQuiz, setTakingQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<GradedResult | null>(null);

  const { data: quizzes = [], isLoading } = useQuery({
    queryKey: ['student-quizzes', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('*, courses(id, title)')
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      return (data ?? []) as unknown as Quiz[];
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ['student-quiz-attempts', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('student_id', profile!.id)
        .order('submitted_at', { ascending: false });
      return (data ?? []) as QuizAttempt[];
    },
  });

  const { data: questions = [], isLoading: loadingQs } = useQuery({
    queryKey: ['student-quiz-qs', takingQuiz?.id],
    enabled: Boolean(takingQuiz?.id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_quiz_questions_for_student', {
        p_quiz_id: takingQuiz!.id,
      });
      if (error) throw error;
      return (data ?? []) as StudentQuestion[];
    },
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ['quiz-leaderboard', takingQuiz?.id, result?.attempt_id],
    enabled: Boolean(takingQuiz?.id && result),
    queryFn: async () => {
      const { data } = await supabase.rpc('get_quiz_leaderboard', {
        p_quiz_id: takingQuiz!.id,
      });
      return (data ?? []) as Array<{
        rank: number;
        student_id: string;
        student_name: string;
        score: number;
        total_marks: number;
        percentage: number;
      }>;
    },
  });

  const submitQuiz = useMutation({
    mutationFn: async () => {
      if (!takingQuiz) return null;
      const { data, error } = await supabase.rpc('submit_quiz_attempt', {
        p_quiz_id: takingQuiz.id,
        p_answers: answers,
      });
      if (error) throw error;
      return data as GradedResult;
    },
    onSuccess: (res) => {
      if (res) {
        setResult(res);
        toast.success(`Submitted! Score: ${res.score}/${res.total_marks} (${res.percentage}%)`);
        qc.invalidateQueries({ queryKey: ['student-quiz-attempts'] });
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Submission failed'),
  });

  if (takingQuiz) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => {
              setTakingQuiz(null);
              setResult(null);
              setAnswers({});
            }}
          >
            Back to Quizzes
          </Button>
          <div>
            <h1 className="font-display text-2xl font-semibold">{takingQuiz.title}</h1>
            <p className="text-xs text-muted">{takingQuiz.courses?.title}</p>
          </div>
        </div>

        {result ? (
          <div className="space-y-6">
            <Card className="text-center py-8 space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted">Your Result</p>
              <p className="stat-numeral text-5xl font-bold text-tea">{result.percentage}%</p>
              <p className="text-sm text-muted">
                {result.score} / {result.total_marks} marks
              </p>
            </Card>

            {/* Detailed review */}
            <div className="space-y-3">
              {result.review.map((item, idx) => (
                <Card key={item.question_id} padding="sm" className="space-y-2">
                  <div className="flex items-start gap-2">
                    {item.is_correct ? (
                      <CheckCircle className="w-5 h-5 text-tea shrink-0 mt-0.5" weight="fill" />
                    ) : (
                      <XCircle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" weight="fill" />
                    )}
                    <p className="font-medium text-sm">
                      {idx + 1}. {item.question_text}
                    </p>
                  </div>
                  <p className="text-xs text-tea pl-7">
                    Correct Answer: ({item.correct_index + 1}) {item.options[item.correct_index]}
                  </p>
                  {item.explanation && (
                    <p className="text-xs text-muted pl-7">Explanation: {item.explanation}</p>
                  )}
                </Card>
              ))}
            </div>

            {/* Leaderboard (only if enabled on tenant & quiz) */}
            {tenant?.settings?.leaderboard_enabled !== false &&
              takingQuiz.show_leaderboard &&
              leaderboard.length > 0 && (
                <Card className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-turmeric" weight="fill" />
                    <h2 className="font-display text-xl font-semibold">Class Leaderboard</h2>
                  </div>
                  <div className="divide-y divide-hairline">
                    {leaderboard.map((row) => (
                      <div
                        key={row.student_id}
                        className="py-2.5 flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-muted w-6">#{row.rank}</span>
                          <span className={row.student_id === profile?.id ? 'font-semibold text-tea' : ''}>
                            {row.student_name}
                          </span>
                        </div>
                        <Badge tone="success">
                          {row.score}/{row.total_marks} ({row.percentage}%)
                        </Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
          </div>
        ) : loadingQs ? (
          <Skeleton className="h-48" />
        ) : (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <Card key={q.id} className="space-y-3">
                <p className="font-medium text-base">
                  {idx + 1}. {q.question_text}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const selected = answers[q.id] === oIdx;
                    return (
                      <label
                        key={oIdx}
                        className={`flex items-center gap-3 p-3 rounded-control border cursor-pointer text-sm transition-colors ${
                          selected
                            ? 'border-tea bg-tea/10 font-medium'
                            : 'border-hairline hover:bg-surface-alt/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={selected}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className="accent-tea w-4 h-4 shrink-0"
                        />
                        <span>
                          ({oIdx + 1}) {opt}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </Card>
            ))}

            <Button
              size="lg"
              loading={submitQuiz.isPending}
              onClick={() => submitQuiz.mutate()}
              className="w-full sm:w-auto"
            >
              Submit & Auto-Grade
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="font-display text-3xl font-semibold">MCQ Quizzes & Tests</h1>

      {isLoading ? (
        <Skeleton className="h-36" />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={<QuizTrophyIllustration className="w-48 h-auto mx-auto" />}
          title="No quizzes available yet"
          description="Your teacher's published MCQ tests will appear here."
        />
      ) : (
        <div className="grid gap-3">
          {quizzes.map((q) => {
            const best = attempts
              .filter((a) => a.quiz_id === q.id)
              .sort((a, b) => b.score - a.score)[0];
            return (
              <Card key={q.id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-base">{q.title}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {q.courses?.title}
                    {q.time_limit_minutes ? ` • ${q.time_limit_minutes} mins` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {best && (
                    <Badge tone="success">
                      Best: {best.score}/{best.total_marks} ({best.percentage}%)
                    </Badge>
                  )}
                  <Button
                    size="sm"
                    onClick={() => {
                      setTakingQuiz(q);
                      setAnswers({});
                      setResult(null);
                    }}
                  >
                    {best ? 'Retake Quiz' : 'Start Quiz'}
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
