-- Devora LMS: Strict Row-Level Security & RPCs
-- Version: 202612070002

-- ============================================================================
-- 1. SECURITY DEFINER HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid() AND is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION current_user_tenant_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT tenant_id FROM profiles WHERE id = auth.uid() AND is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_tenant_teacher(target_tenant_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role = 'teacher'
      AND tenant_id = target_tenant_id
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_enrolled_student(target_course_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM enrollments e
    JOIN profiles p ON p.id = e.student_id
    WHERE e.course_id = target_course_id
      AND e.student_id = auth.uid()
      AND e.status = 'active'
      AND p.is_active = true
      AND e.tenant_id = p.tenant_id
  );
$$;

-- ============================================================================
-- 2. ENABLE & FORCE RLS ON ALL TABLES
-- ============================================================================
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_months ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE active_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE lesson_videos FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. POLICIES
-- ============================================================================

-- 3.1 TENANTS
CREATE POLICY tenants_public_read_active ON tenants
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

CREATE POLICY tenants_super_admin_all ON tenants
  FOR ALL TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

CREATE POLICY tenants_teacher_update_own ON tenants
  FOR UPDATE TO authenticated
  USING (is_tenant_teacher(id))
  WITH CHECK (is_tenant_teacher(id));

-- 3.2 PROFILES
CREATE POLICY profiles_read_own ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

CREATE POLICY profiles_super_admin_all ON profiles
  FOR ALL TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

CREATE POLICY profiles_teacher_read_tenant ON profiles
  FOR SELECT TO authenticated
  USING (is_tenant_teacher(tenant_id));

CREATE POLICY profiles_teacher_update_tenant_students ON profiles
  FOR UPDATE TO authenticated
  USING (is_tenant_teacher(tenant_id) AND role = 'student')
  WITH CHECK (is_tenant_teacher(tenant_id) AND role = 'student');

CREATE POLICY profiles_self_update ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 3.3 STUDENTS
CREATE POLICY students_super_admin_read ON students
  FOR SELECT TO authenticated
  USING (is_super_admin());

CREATE POLICY students_teacher_all ON students
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY students_self_read ON students
  FOR SELECT TO authenticated
  USING (id = auth.uid() AND tenant_id = current_user_tenant_id());

CREATE POLICY students_self_update ON students
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND tenant_id = current_user_tenant_id())
  WITH CHECK (id = auth.uid() AND tenant_id = current_user_tenant_id());

-- 3.4 COURSES
CREATE POLICY courses_super_admin_read ON courses
  FOR SELECT TO authenticated
  USING (is_super_admin());

CREATE POLICY courses_teacher_all ON courses
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

-- Public landing page for a teacher can show published course catalog summary
CREATE POLICY courses_public_published_read ON courses
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND EXISTS (SELECT 1 FROM tenants t WHERE t.id = courses.tenant_id AND t.is_active = true)
  );

-- 3.5 COURSE_MONTHS
CREATE POLICY course_months_teacher_all ON course_months
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY course_months_student_read ON course_months
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND is_published = true
    AND is_enrolled_student(course_id)
  );

-- 3.6 LESSONS (never contains video ID)
CREATE POLICY lessons_teacher_all ON lessons
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY lessons_student_read ON lessons
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND is_published = true
    AND publish_at <= now()
    AND (is_enrolled_student(course_id) OR is_free_preview = true)
  );

-- 3.7 LESSON_VIDEOS: STRICTLY NO CLIENT ACCESS (service_role Edge Functions only)
-- Intentionally zero policies for anon and authenticated.

-- 3.8 LESSON_RESOURCES
CREATE POLICY lesson_resources_teacher_all ON lesson_resources
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY lesson_resources_student_read ON lesson_resources
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND is_enrolled_student(course_id)
  );

-- 3.9 ENROLLMENTS
CREATE POLICY enrollments_super_admin_read ON enrollments
  FOR SELECT TO authenticated
  USING (is_super_admin());

CREATE POLICY enrollments_teacher_all ON enrollments
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY enrollments_student_read_own ON enrollments
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() AND tenant_id = current_user_tenant_id());

-- 3.10 LESSON_PROGRESS
CREATE POLICY lesson_progress_teacher_read ON lesson_progress
  FOR SELECT TO authenticated
  USING (is_tenant_teacher(tenant_id));

CREATE POLICY lesson_progress_student_all_own ON lesson_progress
  FOR ALL TO authenticated
  USING (student_id = auth.uid() AND tenant_id = current_user_tenant_id())
  WITH CHECK (
    student_id = auth.uid()
    AND tenant_id = current_user_tenant_id()
    AND is_enrolled_student(course_id)
  );

-- 3.11 LIVE_SESSIONS
CREATE POLICY live_sessions_teacher_all ON live_sessions
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY live_sessions_student_read ON live_sessions
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND is_enrolled_student(course_id)
  );

-- 3.12 ATTENDANCE
CREATE POLICY attendance_teacher_all ON attendance
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY attendance_student_read_own ON attendance
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() AND tenant_id = current_user_tenant_id());

CREATE POLICY attendance_student_insert_own ON attendance
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND tenant_id = current_user_tenant_id()
    AND is_enrolled_student(course_id)
    AND mode IN ('online', 'recorded')
    AND status = 'present'
  );

-- 3.13 FEES
CREATE POLICY fees_teacher_all ON fees
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY fees_student_read_own ON fees
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() AND tenant_id = current_user_tenant_id());

CREATE POLICY fees_student_submit_slip ON fees
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND tenant_id = current_user_tenant_id()
    AND is_enrolled_student(course_id)
    AND status = 'pending'
    AND payment_method = 'bank_slip'
  );

CREATE POLICY fees_student_resubmit_slip ON fees
  FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid()
    AND tenant_id = current_user_tenant_id()
    AND status IN ('pending', 'rejected', 'overdue')
  )
  WITH CHECK (
    student_id = auth.uid()
    AND tenant_id = current_user_tenant_id()
    AND status = 'pending'
    AND payment_method = 'bank_slip'
  );

-- 3.14 ANNOUNCEMENTS
CREATE POLICY announcements_teacher_all ON announcements
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY announcements_student_read ON announcements
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND (course_id IS NULL OR is_enrolled_student(course_id))
  );

-- 3.15 QUIZZES
CREATE POLICY quizzes_teacher_all ON quizzes
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

CREATE POLICY quizzes_student_read ON quizzes
  FOR SELECT TO authenticated
  USING (
    tenant_id = current_user_tenant_id()
    AND is_published = true
    AND is_enrolled_student(course_id)
  );

-- 3.16 QUIZ_QUESTIONS (Teachers only directly; students use get_quiz_questions_for_student RPC)
CREATE POLICY quiz_questions_teacher_all ON quiz_questions
  FOR ALL TO authenticated
  USING (is_tenant_teacher(tenant_id))
  WITH CHECK (is_tenant_teacher(tenant_id));

-- 3.17 QUIZ_ATTEMPTS
CREATE POLICY quiz_attempts_teacher_read ON quiz_attempts
  FOR SELECT TO authenticated
  USING (is_tenant_teacher(tenant_id));

CREATE POLICY quiz_attempts_student_read_own ON quiz_attempts
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() AND tenant_id = current_user_tenant_id());

-- 3.18 ACTIVE_SESSIONS
CREATE POLICY active_sessions_teacher_read ON active_sessions
  FOR SELECT TO authenticated
  USING (is_tenant_teacher(tenant_id));

CREATE POLICY active_sessions_self_read ON active_sessions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 3.19 AUDIT_LOG
CREATE POLICY audit_log_super_admin_read ON audit_log
  FOR SELECT TO authenticated
  USING (is_super_admin());

CREATE POLICY audit_log_teacher_read ON audit_log
  FOR SELECT TO authenticated
  USING (is_tenant_teacher(tenant_id));

-- 3.20 ACCESS_REQUESTS (Public insert from landing page; super_admin manage)
CREATE POLICY access_requests_public_insert ON access_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new');

CREATE POLICY access_requests_super_admin_all ON access_requests
  FOR ALL TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================================
-- 4. SECURE RPCs FOR QUIZZES & LEADERBOARDS
-- ============================================================================

-- Fetch quiz questions for enrolled student WITHOUT exposing correct_option_index
CREATE OR REPLACE FUNCTION get_quiz_questions_for_student(p_quiz_id uuid)
RETURNS TABLE (
  id uuid,
  quiz_id uuid,
  question_text text,
  options jsonb,
  marks integer,
  sort_order integer
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_quiz quizzes%ROWTYPE;
BEGIN
  SELECT * INTO v_quiz FROM quizzes WHERE quizzes.id = p_quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found'; END IF;

  IF NOT (is_tenant_teacher(v_quiz.tenant_id) OR (
    v_quiz.tenant_id = current_user_tenant_id()
    AND v_quiz.is_published = true
    AND is_enrolled_student(v_quiz.course_id)
  )) THEN
    RAISE EXCEPTION 'Not authorized to access this quiz';
  END IF;

  RETURN QUERY
  SELECT qq.id, qq.quiz_id, qq.question_text, qq.options, qq.marks, qq.sort_order
  FROM quiz_questions qq
  WHERE qq.quiz_id = p_quiz_id
  ORDER BY qq.sort_order ASC;
END;
$$;

-- Auto-grade quiz attempt server-side and return graded review
CREATE OR REPLACE FUNCTION submit_quiz_attempt(p_quiz_id uuid, p_answers jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_quiz quizzes%ROWTYPE;
  v_q record;
  v_score integer := 0;
  v_total integer := 0;
  v_pct numeric(5,2) := 0;
  v_attempt_id uuid;
  v_chosen integer;
  v_review jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_quiz FROM quizzes WHERE id = p_quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found'; END IF;

  IF NOT (v_quiz.tenant_id = current_user_tenant_id() AND v_quiz.is_published = true AND is_enrolled_student(v_quiz.course_id)) THEN
    RAISE EXCEPTION 'Not authorized to submit this quiz';
  END IF;

  FOR v_q IN
    SELECT * FROM quiz_questions WHERE quiz_id = p_quiz_id ORDER BY sort_order ASC
  LOOP
    v_total := v_total + v_q.marks;
    v_chosen := NULLIF(p_answers ->> v_q.id::text, '')::integer;
    IF v_chosen IS NOT NULL AND v_chosen = v_q.correct_option_index THEN
      v_score := v_score + v_q.marks;
    END IF;
    v_review := v_review || jsonb_build_object(
      'question_id', v_q.id,
      'question_text', v_q.question_text,
      'options', v_q.options,
      'chosen_index', v_chosen,
      'correct_index', v_q.correct_option_index,
      'explanation', v_q.explanation,
      'marks', v_q.marks,
      'is_correct', (v_chosen IS NOT NULL AND v_chosen = v_q.correct_option_index)
    );
  END LOOP;

  IF v_total > 0 THEN
    v_pct := round((v_score::numeric / v_total::numeric) * 100, 2);
  END IF;

  INSERT INTO quiz_attempts (tenant_id, quiz_id, student_id, answers, score, total_marks, percentage)
  VALUES (v_quiz.tenant_id, p_quiz_id, auth.uid(), COALESCE(p_answers, '{}'::jsonb), v_score, v_total, v_pct)
  RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'score', v_score,
    'total_marks', v_total,
    'percentage', v_pct,
    'review', v_review
  );
END;
$$;

-- Leaderboard RPC (respects tenant.settings.leaderboard_enabled AND quiz.show_leaderboard)
CREATE OR REPLACE FUNCTION get_quiz_leaderboard(p_quiz_id uuid)
RETURNS TABLE (
  rank bigint,
  student_id uuid,
  student_name text,
  score integer,
  total_marks integer,
  percentage numeric,
  submitted_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_quiz quizzes%ROWTYPE;
  v_tenant_lb boolean;
BEGIN
  SELECT * INTO v_quiz FROM quizzes WHERE id = p_quiz_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE((settings ->> 'leaderboard_enabled')::boolean, true)
  INTO v_tenant_lb FROM tenants WHERE id = v_quiz.tenant_id;

  IF NOT is_tenant_teacher(v_quiz.tenant_id) THEN
    IF NOT (v_tenant_lb AND v_quiz.show_leaderboard) THEN
      RETURN;
    END IF;
    IF NOT (v_quiz.tenant_id = current_user_tenant_id() AND is_enrolled_student(v_quiz.course_id)) THEN
      RAISE EXCEPTION 'Not authorized';
    END IF;
  END IF;

  RETURN QUERY
  WITH best_attempts AS (
    SELECT DISTINCT ON (qa.student_id)
      qa.student_id, qa.score, qa.total_marks, qa.percentage, qa.submitted_at
    FROM quiz_attempts qa
    WHERE qa.quiz_id = p_quiz_id
    ORDER BY qa.student_id, qa.score DESC, qa.submitted_at ASC
  )
  SELECT
    ROW_NUMBER() OVER (ORDER BY ba.score DESC, ba.submitted_at ASC) AS rank,
    ba.student_id,
    p.full_name AS student_name,
    ba.score,
    ba.total_marks,
    ba.percentage,
    ba.submitted_at
  FROM best_attempts ba
  JOIN profiles p ON p.id = ba.student_id
  ORDER BY rank ASC
  LIMIT 25;
END;
$$;
