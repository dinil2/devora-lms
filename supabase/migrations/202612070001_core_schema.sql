-- Devora LMS: Core Multi-Tenant Schema
-- Version: 202612070001

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMS
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('super_admin', 'teacher', 'student');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE medium_type AS ENUM ('sinhala', 'tamil', 'english');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE class_type AS ENUM ('theory', 'revision', 'paper', 'combined');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE enrollment_status AS ENUM ('active', 'paused', 'completed', 'removed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE fee_status AS ENUM ('pending', 'paid', 'rejected', 'overdue', 'waived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM ('bank_slip', 'cash', 'free_card', 'payhere');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attendance_mode AS ENUM ('physical', 'online', 'recorded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE resource_type AS ENUM ('notes', 'past_paper', 'model_paper', 'marking_scheme', 'tute', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE video_provider_type AS ENUM ('youtube', 'bunny', 'vimeo');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE live_platform_type AS ENUM ('zoom', 'google_meet', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 2. UPDATED_AT TRIGGER HELPER
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. TABLES
-- ============================================================================

-- 3.1 Tenants (Each teacher / academy is a tenant)
CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND length(slug) BETWEEN 2 AND 48),
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  tagline text DEFAULT '',
  bio text DEFAULT '',
  logo_url text,
  accent_color text NOT NULL DEFAULT '#1F4D3A' CHECK (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  subjects text[] NOT NULL DEFAULT '{}',
  whatsapp_number text,
  bank_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  settings jsonb NOT NULL DEFAULT '{
    "fee_lock_enabled": false,
    "pause_on_tab_blur": true,
    "leaderboard_enabled": true,
    "default_language": "en"
  }'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.2 Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  full_name text NOT NULL CHECK (length(trim(full_name)) >= 2),
  email text NOT NULL,
  phone text,
  avatar_url text,
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'si', 'ta')),
  must_change_password boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_tenant_role_check CHECK (
    (role = 'super_admin' AND tenant_id IS NULL) OR
    (role IN ('teacher', 'student') AND tenant_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_profiles_tenant_role ON profiles(tenant_id, role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_last_seen ON profiles(tenant_id, last_seen_at);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.3 Students (Extended student metadata)
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_code text,
  grade text NOT NULL DEFAULT 'A/L',
  exam_year text,
  medium medium_type NOT NULL DEFAULT 'sinhala',
  stream text,
  school text,
  district text,
  guardian_name text,
  guardian_phone text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, student_code)
);

CREATE INDEX IF NOT EXISTS idx_students_tenant ON students(tenant_id);
CREATE INDEX IF NOT EXISTS idx_students_tenant_grade ON students(tenant_id, grade, medium);

CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.4 Courses
CREATE TABLE IF NOT EXISTS courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  slug text NOT NULL,
  description text DEFAULT '',
  subject text NOT NULL,
  grade text NOT NULL,
  exam_year text,
  medium medium_type NOT NULL DEFAULT 'sinhala',
  class_type class_type NOT NULL DEFAULT 'theory',
  thumbnail_url text,
  monthly_fee_lkr integer NOT NULL DEFAULT 0 CHECK (monthly_fee_lkr >= 0),
  schedule_summary jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT false,
  fee_lock_override boolean,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_courses_tenant_pub ON courses(tenant_id, is_published, sort_order);

CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.5 Course Months / Sections
CREATE TABLE IF NOT EXISTS course_months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  billing_month text CHECK (billing_month IS NULL OR billing_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_course_months_course ON course_months(course_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_course_months_tenant ON course_months(tenant_id);

-- 3.6 Lessons (NEVER stores YouTube video ID)
CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  month_id uuid REFERENCES course_months(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  description text DEFAULT '',
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  is_free_preview boolean NOT NULL DEFAULT false,
  publish_at timestamptz NOT NULL DEFAULT now(),
  has_video boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lessons_course_month ON lessons(course_id, month_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lessons_tenant ON lessons(tenant_id);

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON lessons
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.7 Lesson Videos (STRICTLY PRIVATE: zero client SELECT policy)
CREATE TABLE IF NOT EXISTS lesson_videos (
  lesson_id uuid PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider video_provider_type NOT NULL DEFAULT 'youtube',
  external_video_id text NOT NULL CHECK (length(trim(external_video_id)) >= 5),
  thumbnail_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lesson_videos_tenant ON lesson_videos(tenant_id);

CREATE TRIGGER trg_lesson_videos_updated_at
  BEFORE UPDATE ON lesson_videos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.8 Lesson Resources (PDFs, Past Papers, Model Papers)
CREATE TABLE IF NOT EXISTS lesson_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES lessons(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  resource_type resource_type NOT NULL DEFAULT 'notes',
  storage_path text NOT NULL,
  file_size_bytes bigint DEFAULT 0,
  mime_type text DEFAULT 'application/pdf',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lesson_resources_lesson ON lesson_resources(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_resources_course ON lesson_resources(course_id);
CREATE INDEX IF NOT EXISTS idx_lesson_resources_tenant ON lesson_resources(tenant_id);

-- 3.9 Enrollments
CREATE TABLE IF NOT EXISTS enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status enrollment_status NOT NULL DEFAULT 'active',
  fee_override_lkr integer CHECK (fee_override_lkr IS NULL OR fee_override_lkr >= 0),
  is_free_card boolean NOT NULL DEFAULT false,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id, status);
CREATE INDEX IF NOT EXISTS idx_enrollments_tenant_course ON enrollments(tenant_id, course_id);

-- 3.10 Lesson Progress
CREATE TABLE IF NOT EXISTS lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  watched_seconds integer NOT NULL DEFAULT 0 CHECK (watched_seconds >= 0),
  max_watched_percent integer NOT NULL DEFAULT 0 CHECK (max_watched_percent BETWEEN 0 AND 100),
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  last_watched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_student_recent ON lesson_progress(student_id, last_watched_at DESC);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_tenant_lesson ON lesson_progress(tenant_id, lesson_id);

-- 3.11 Live Sessions (Zoom / Google Meet)
CREATE TABLE IF NOT EXISTS live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  month_id uuid REFERENCES course_months(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  description text DEFAULT '',
  starts_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 90 CHECK (duration_minutes > 0),
  platform live_platform_type NOT NULL DEFAULT 'zoom',
  join_url text NOT NULL,
  meeting_code text,
  passcode text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_tenant_starts ON live_sessions(tenant_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_live_sessions_course ON live_sessions(course_id, starts_at);

-- 3.12 Attendance
CREATE TABLE IF NOT EXISTS attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  live_session_id uuid REFERENCES live_sessions(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL,
  mode attendance_mode NOT NULL DEFAULT 'online',
  status attendance_status NOT NULL DEFAULT 'present',
  marked_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  checked_in_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_tenant_date ON attendance(tenant_id, course_id, session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id, session_date DESC);

-- 3.13 Monthly Fees
CREATE TABLE IF NOT EXISTS fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  billing_month text NOT NULL CHECK (billing_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount_lkr integer NOT NULL DEFAULT 0 CHECK (amount_lkr >= 0),
  status fee_status NOT NULL DEFAULT 'pending',
  payment_method payment_method NOT NULL DEFAULT 'bank_slip',
  slip_storage_path text,
  slip_reference text,
  external_ref text,
  submitted_at timestamptz,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, course_id, billing_month)
);

CREATE INDEX IF NOT EXISTS idx_fees_tenant_month_status ON fees(tenant_id, billing_month, status);
CREATE INDEX IF NOT EXISTS idx_fees_student ON fees(student_id, billing_month DESC);

CREATE TRIGGER trg_fees_updated_at
  BEFORE UPDATE ON fees
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3.14 Announcements
CREATE TABLE IF NOT EXISTS announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  body text NOT NULL CHECK (length(trim(body)) >= 1),
  is_pinned boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_tenant ON announcements(tenant_id, is_pinned DESC, created_at DESC);

-- 3.15 Quizzes
CREATE TABLE IF NOT EXISTS quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  month_id uuid REFERENCES course_months(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(trim(title)) >= 1),
  description text DEFAULT '',
  time_limit_minutes integer CHECK (time_limit_minutes IS NULL OR time_limit_minutes > 0),
  show_leaderboard boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  available_from timestamptz,
  available_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quizzes_tenant_course ON quizzes(tenant_id, course_id);

-- 3.16 Quiz Questions (4-option O/L or 5-option A/L MCQs)
CREATE TABLE IF NOT EXISTS quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) BETWEEN 2 AND 6),
  correct_option_index smallint NOT NULL CHECK (correct_option_index >= 0),
  explanation text DEFAULT '',
  marks integer NOT NULL DEFAULT 1 CHECK (marks > 0),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, sort_order);

-- 3.17 Quiz Attempts
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  score integer NOT NULL DEFAULT 0,
  total_marks integer NOT NULL DEFAULT 0,
  percentage numeric(5,2) NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_score ON quiz_attempts(quiz_id, score DESC, submitted_at ASC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON quiz_attempts(student_id, submitted_at DESC);

-- 3.18 Active Sessions (Single active session per student account)
CREATE TABLE IF NOT EXISTS active_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_token_hash text NOT NULL,
  device_label text DEFAULT 'Unknown device',
  user_agent text,
  ip_hint text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_heartbeat_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_active_sessions_user_active ON active_sessions(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_active_sessions_tenant ON active_sessions(tenant_id, last_heartbeat_at DESC);

-- 3.19 Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_tenant ON audit_log(tenant_id, created_at DESC);

-- 3.20 Public Access Requests (Platform landing page teacher leads)
CREATE TABLE IF NOT EXISTS access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (length(trim(full_name)) >= 2),
  email text NOT NULL,
  whatsapp text NOT NULL,
  subjects text DEFAULT '',
  student_count_estimate text DEFAULT '',
  message text DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'onboarded', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. STUDENT PROFILE SELF-UPDATE GUARD TRIGGER
-- ============================================================================
CREATE OR REPLACE FUNCTION guard_profile_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role user_role;
BEGIN
  -- Allow service_role (Edge Functions / migrations)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();

  IF caller_role = 'student' THEN
    IF NEW.id <> OLD.id
       OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Students cannot modify restricted profile fields';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_self_update ON profiles;
CREATE TRIGGER trg_guard_profile_self_update
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_profile_self_update();

-- Guard student metadata updates so students can only edit school (not grade/medium/student_code)
CREATE OR REPLACE FUNCTION guard_student_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();

  IF caller_role = 'student' THEN
    IF NEW.id <> OLD.id
       OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
       OR NEW.student_code IS DISTINCT FROM OLD.student_code
       OR NEW.grade IS DISTINCT FROM OLD.grade
       OR NEW.exam_year IS DISTINCT FROM OLD.exam_year
       OR NEW.medium IS DISTINCT FROM OLD.medium
       OR NEW.stream IS DISTINCT FROM OLD.stream THEN
      RAISE EXCEPTION 'Students cannot modify grade, medium, or academic classification';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_student_self_update ON students;
CREATE TRIGGER trg_guard_student_self_update
  BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION guard_student_self_update();
