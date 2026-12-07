# Devora LMS — System Architecture

> **Brand Name:** `Devora LMS` (configured in `src/config/brand.ts` — change in one place to rebrand the entire platform).  
> **Stack:** React 18 + Vite + TypeScript (strict), Tailwind CSS, React Router v6, TanStack Query v5, `react-i18next`, Zod, Phosphor Icons, GSAP + ScrollTrigger, Lenis, Framer Motion, Three.js / React Three Fiber (lazy-loaded).  
> **Backend:** Supabase (Auth, Postgres 17 + RLS, Private Storage, Deno Edge Functions) deployed in `ap-south-1` (Mumbai — lowest latency to Sri Lanka).  
> **Hosting:** Static SPA on Netlify (`netlify.toml` with SPA fallback + security headers).

---

## 1. High-Level System Topology

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Netlify CDN (Static SPA + PWA)                       │
│  /                     → Platform Landing (for teachers)                │
│  /login                → Platform Super Admin / Universal Login         │
│  /super-admin/*        → Platform Owner Console (super_admin)           │
│  /t/:teacherSlug       → Branded Teacher Classroom Landing              │
│  /t/:teacherSlug/login → Branded Teacher / Student Login                │
│  /t/:teacherSlug/admin/*   → Teacher Admin Dashboard (teacher)          │
│  /t/:teacherSlug/learn/*   → Student Portal & Secure Player (student)   │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │ HTTPS (Supabase Anon Key + User JWT)
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     Supabase (ap-south-1, Mumbai)                       │
│  ┌──────────────┐  ┌─────────────────────────┐  ┌────────────────────┐ │
│  │ Supabase Auth│  │ Postgres 17 + Strict RLS│  │  Storage Buckets   │ │
│  │ (No public   │  │ Every table has         │  │  - tenant-assets   │ │
│  │  signup)     │  │ tenant_id + RLS policies│  │  - course-thumbs   │ │
│  └──────┬───────┘  │ lesson_videos = NO      │  │  - lesson-resources│ │
│         │          │ client SELECT policy    │  │  - fee-slips       │ │
│         │          └────────────┬────────────┘  │  - student-avatars │ │
│         ▼                       ▼               └────────────────────┘ │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │               Deno Edge Functions (Service Role)                 │  │
│  │  - create-teacher      (super_admin creates tenant + admin user) │  │
│  │  - create-student      (teacher creates student auth + profile)  │  │
│  │  - manage-student      (reset password, toggle active/ban)       │  │
│  │  - bulk-import-students(CSV validated batch creation)            │  │
│  │  - get-lesson-playback (verifies auth, enrollment, fee, session) │  │
│  │  - manage-session      (single active session enforcement)       │  │
│  │  - get-signed-resource (enrollment + fee-checked PDF download)   │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                               │
                               ▼ (iframe via youtube-nocookie.com)
                      YouTube Unlisted Video
                   (Video ID never in list APIs)
```

---

## 2. Multi-Tenant Model & Routing Strategy

### 2.1 Tenant Isolation
- Every tenant represents one teacher (or small tuition academy) stored in `tenants`.
- Every domain table carries a non-null `tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE` (except `tenants` itself and `access_requests` from the public landing page).
- `profiles.tenant_id` is `NULL` **only** for `super_admin` and non-null for every `teacher` and `student`.
- A user belongs to a single tenant per account. Tenant context is enforced at the database layer via Postgres RLS — never solely by frontend URL parameters.

### 2.2 Path-Based Routing Now, Subdomain-Ready Later
A dedicated resolver (`src/shared/lib/tenantResolver.ts`) determines the active `teacherSlug`:
1. **Subdomain mode (future):** If `VITE_ENABLE_SUBDOMAINS=true` and hostname matches `<slug>.pasala.lk` (excluding `www`, `app`, `admin`), resolve `teacherSlug` from subdomain.
2. **Path mode (MVP default):** Resolve `teacherSlug` from `/t/:teacherSlug/*`.
3. A teacher's external portfolio site links directly to `https://<domain>/t/<teacher-slug>/login` (or `/t/<teacher-slug>` for their branded classroom landing).

---

## 3. Database Schema (Versioned SQL Migrations)

All schema changes are applied through versioned migrations in `supabase/migrations/` and pushed via the Supabase MCP.

### 3.1 Custom Enums
- `user_role`: `'super_admin' | 'teacher' | 'student'`
- `medium_type`: `'sinhala' | 'tamil' | 'english'`
- `class_type`: `'theory' | 'revision' | 'paper' | 'combined'`
- `enrollment_status`: `'active' | 'paused' | 'completed' | 'removed'`
- `fee_status`: `'pending' | 'paid' | 'rejected' | 'overdue' | 'waived'`
- `payment_method`: `'bank_slip' | 'cash' | 'free_card' | 'payhere'`
- `attendance_mode`: `'physical' | 'online' | 'recorded'`
- `attendance_status`: `'present' | 'absent' | 'late'`
- `resource_type`: `'notes' | 'past_paper' | 'model_paper' | 'marking_scheme' | 'tute' | 'other'`

### 3.2 Core Tables

| Table | Purpose & Key Columns |
| --- | --- |
| `tenants` | `id`, `slug` (unique), `name`, `tagline`, `bio`, `logo_url`, `accent_color` (`#1F4D3A` default), `subjects` (`text[]`), `whatsapp_number`, `bank_details` (`jsonb`: bank, branch, account_name, account_number), `settings` (`jsonb`: `fee_lock_enabled`, `pause_on_tab_blur`, `leaderboard_enabled`, `default_language`), `is_active`, `created_at`, `updated_at` |
| `profiles` | `id` (`= auth.users.id`), `tenant_id` (nullable only for `super_admin`), `role`, `full_name`, `email`, `phone`, `avatar_url`, `preferred_language` (`en\|si\|ta`), `must_change_password` (`boolean`), `is_active` (`boolean`), `last_seen_at`, `created_at`, `updated_at` |
| `students` | `id` (`= profiles.id`), `tenant_id`, `student_code` (e.g. `PAS-2026-001`), `grade` (`Grade 1`..`Grade 11`, `O/L`, `A/L`), `exam_year` (e.g. `2026`), `medium`, `stream` (nullable for A/L), `school`, `district` (25 Sri Lankan districts), `guardian_name`, `guardian_phone`, `notes`, `created_at`, `updated_at` |
| `courses` | `id`, `tenant_id`, `title`, `slug`, `description`, `subject`, `grade`, `exam_year`, `medium`, `class_type`, `thumbnail_url`, `monthly_fee_lkr` (`integer`, LKR whole rupees), `schedule_summary` (`jsonb`: weekly day/time slots), `is_published`, `fee_lock_override` (`boolean nullable`), `sort_order`, `created_at`, `updated_at` |
| `course_months` | `id`, `tenant_id`, `course_id`, `title` (e.g. `"December 2026 — Organic Chemistry"`), `billing_month` (`text`, `YYYY-MM`, nullable for undated sections), `sort_order`, `is_published`, `created_at` |
| `lessons` | `id`, `tenant_id`, `course_id`, `month_id` (references `course_months`), `title`, `description`, `duration_seconds`, `sort_order`, `is_published`, `is_free_preview`, `publish_at` (`timestamptz`), `has_video` (`boolean`), `created_at`, `updated_at` |
| `lesson_videos` | **STRICTLY PRIVATE (NO CLIENT RLS SELECT):** `lesson_id` (PK, FK `lessons`), `tenant_id`, `provider` (`'youtube' \| 'bunny' \| 'vimeo'`), `external_video_id` (11-char YouTube ID), `thumbnail_url`, `updated_at` |
| `lesson_resources` | `id`, `tenant_id`, `lesson_id`, `course_id`, `title`, `resource_type`, `storage_path`, `file_size_bytes`, `mime_type`, `created_at` |
| `enrollments` | `id`, `tenant_id`, `course_id`, `student_id`, `status`, `fee_override_lkr` (nullable), `is_free_card` (`boolean`), `enrolled_at`, `UNIQUE(course_id, student_id)` |
| `lesson_progress` | `id`, `tenant_id`, `student_id`, `lesson_id`, `course_id`, `watched_seconds`, `max_watched_percent` (`0..100`), `is_completed`, `completed_at`, `last_watched_at`, `UNIQUE(student_id, lesson_id)` |
| `attendance` | `id`, `tenant_id`, `course_id`, `student_id`, `session_date` (`date`), `live_session_id` (nullable), `lesson_id` (nullable), `mode` (`physical\|online\|recorded`), `status` (`present\|absent\|late`), `marked_by` (`profiles.id`), `checked_in_at` |
| `fees` | `id`, `tenant_id`, `student_id`, `course_id`, `billing_month` (`YYYY-MM`), `amount_lkr`, `status` (`pending\|paid\|rejected\|overdue\|waived`), `payment_method`, `slip_storage_path`, `slip_reference`, `external_ref` (for PayHere), `submitted_at`, `reviewed_by`, `reviewed_at`, `rejection_reason`, `notes`, `UNIQUE(student_id, course_id, billing_month)` |
| `announcements` | `id`, `tenant_id`, `course_id` (nullable = all students in tenant), `title`, `body`, `is_pinned`, `created_by`, `created_at` |
| `quizzes` | `id`, `tenant_id`, `course_id`, `month_id` (nullable), `title`, `description`, `time_limit_minutes` (nullable), `show_leaderboard` (`boolean`), `is_published`, `available_from`, `available_until`, `created_at` |
| `quiz_questions` | `id`, `tenant_id`, `quiz_id`, `question_text`, `options` (`jsonb` array of 4 or 5 strings), `correct_option_index` (`smallint`), `explanation`, `marks` (`integer`), `sort_order` |
| `quiz_attempts` | `id`, `tenant_id`, `quiz_id`, `student_id`, `answers` (`jsonb`), `score`, `total_marks`, `percentage`, `started_at`, `submitted_at` |
| `live_sessions` | `id`, `tenant_id`, `course_id`, `month_id` (nullable), `title`, `description`, `starts_at` (`timestamptz`), `duration_minutes`, `platform` (`'zoom' \| 'google_meet' \| 'other'`), `join_url`, `meeting_code`, `passcode`, `created_at` |
| `active_sessions` | `id`, `tenant_id`, `user_id`, `session_token_hash`, `device_label`, `user_agent`, `ip_hint`, `created_at`, `last_heartbeat_at`, `is_active` |
| `audit_log` | `id`, `tenant_id` (nullable for platform events), `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` (`jsonb`), `created_at` |
| `access_requests` | Public landing page teacher onboarding leads: `id`, `full_name`, `email`, `whatsapp`, `subjects`, `student_count_estimate`, `message`, `status`, `created_at` |

### 3.3 Key Indexes
- Composite `(tenant_id, ...)` indexes on every table for fast tenant-scoped queries.
- `lessons(course_id, month_id, sort_order)`
- `fees(tenant_id, billing_month, status)`
- `lesson_progress(student_id, last_watched_at DESC)` (for "Continue Watching")
- `active_sessions(user_id, is_active)` (for single-session enforcement)
- `live_sessions(tenant_id, starts_at)` (for "Next Class" & weekly timetable)

---

## 4. Row-Level Security (RLS) Design

Helper SQL functions (`SECURITY DEFINER`, `STABLE`, `SET search_path = public`):
- `current_user_role() RETURNS user_role`
- `current_user_tenant_id() RETURNS uuid`
- `is_super_admin() RETURNS boolean`
- `is_tenant_teacher(target_tenant_id uuid) RETURNS boolean`
- `is_enrolled_student(target_course_id uuid) RETURNS boolean`

Policy Rules:
1. **Default Deny:** RLS is enabled and `FORCE ROW LEVEL SECURITY` is applied on all tenant tables.
2. **`lesson_videos`:** **Zero** `SELECT` policies for `authenticated` or `anon`. Only `service_role` (Edge Functions) can read `external_video_id`. Teachers can `INSERT`/`UPDATE`/`DELETE` via an Edge Function or a write-only teacher policy, and the admin lesson form calls a teacher-authorized Edge Function when editing an existing lesson so even `lesson_videos` stays strictly controlled.
3. **Teacher Isolation:** Teachers can `SELECT/INSERT/UPDATE/DELETE` only rows where `tenant_id = current_user_tenant_id()` and `current_user_role() = 'teacher'`.
4. **Student Isolation:** Students can `SELECT` only rows in `current_user_tenant_id()` where content is published (`is_published = true` and `publish_at <= now()`) and they hold an active enrollment in the course. Students can `UPDATE` only their own allowed profile fields (via column-restricted trigger or RPC) and `INSERT/UPDATE` their own `lesson_progress`, `quiz_attempts`, self-checkin `attendance`, and `fees` (slip upload only — cannot set `status = 'paid'`).
5. **Quiz Answer Protection:** Students cannot read `correct_option_index` directly before submitting; quiz grading is handled via a Postgres `SECURITY DEFINER` RPC `submit_quiz_attempt(p_quiz_id, p_answers)` or Edge Function, and a view `student_quiz_questions` omits `correct_option_index` until an attempt is submitted.
6. **Super Admin:** Full read/manage access to `tenants`, `profiles`, `access_requests`, and aggregate platform stats.

---

## 5. Edge Functions Architecture

All Edge Functions validate inputs with **Zod**, verify the caller's JWT via `supabase.auth.getUser()`, check role & `tenant_id` in `profiles`, and use `SUPABASE_SERVICE_ROLE_KEY` strictly server-side.

| Function | Caller | Responsibility |
| --- | --- | --- |
| `create-teacher` | `super_admin` | Creates `tenants` row + Supabase Auth user + `profiles` (`role = 'teacher'`, `must_change_password = true`) + audit log. |
| `create-student` | `teacher` | Creates Supabase Auth user (`email_confirm: true`), `profiles` (`role = 'student'`, `must_change_password = true`), `students`, and optional initial `enrollments`. |
| `manage-student` | `teacher` | Actions: `reset_password`, `set_active` (bans/unbans Auth user + toggles `profiles.is_active`), `update_student`. |
| `bulk-import-students` | `teacher` | Validates CSV rows (up to 100 per batch) with Zod, creates students sequentially with error capture, returns `{ created: [], failed: [{ row, email, reason }] }`. |
| `manage-session` | `authenticated` | On login: deactivates all prior `active_sessions` for that student (`is_active = false`), inserts new session token hash, updates `profiles.last_seen_at`. On heartbeat: verifies token is still active; if superseded, returns `{ valid: false, reason: 'SESSION_REPLACED' }`. |
| `get-lesson-playback` | `teacher` / `student` | Verifies: (1) valid JWT, (2) active `active_sessions` token for students, (3) lesson exists in user's tenant, (4) published & `publish_at <= now()`, (5) enrolled (or `is_free_preview`), (6) monthly fee `paid`/`waived` if tenant or course fee lock is enabled for `course_months.billing_month`. Returns `{ provider, externalVideoId, watermarkText, pauseOnTabBlur, resumeAtSeconds }`. |
| `get-signed-resource` | `teacher` / `student` | Verifies enrollment + fee lock, returns a 5-minute signed Storage URL for a PDF in `lesson-resources` (or fee slip in `fee-slips` for the owning student/teacher). |
| `save-lesson-video` | `teacher` | Validates YouTube URL/ID (11 chars), upserts into `lesson_videos` for a lesson owned by the teacher's tenant, sets `lessons.has_video = true`. |

---

## 6. Frontend Architecture

### 6.1 Feature-Based Folder Structure
```
src/
├── config/
│   ├── brand.ts              # Working name "Pasala", tagline, support links (1-file rename)
│   └── sriLanka.ts           # 25 districts, grades (1-11, O/L, A/L), streams, subjects, LKR formatter, Asia/Colombo helpers
├── i18n/
│   ├── index.ts              # react-i18next setup + language persistence
│   └── locales/
│       ├── en.json
│       ├── si.json           # සිංහල
│       └── ta.json           # தமிழ்
├── shared/
│   ├── lib/
│   │   ├── supabase.ts       # Typed Supabase client (anon key only)
│   │   ├── database.types.ts # Generated/typed Postgres schema
│   │   ├── tenantResolver.ts # Path (/t/:slug) + subdomain-ready resolver
│   │   ├── youtube.ts        # Multi-format YouTube ID parser & validator
│   │   ├── whatsapp.ts       # wa.me deep-link builder (94-normalized)
│   │   ├── imageCompress.ts  # Client-side canvas compression for bank slips
│   │   ├── motionPrefs.ts    # Reduced motion, touch, low-power, Data-Saver hooks
│   │   └── errors.ts         # Centralized error normalization
│   ├── ui/                   # Ceylon Paper & Ink primitives
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Input.tsx
│   │   ├── Select.tsx
│   │   ├── Modal.tsx
│   │   ├── Tabs.tsx
│   │   ├── Table.tsx
│   │   ├── Badge.tsx
│   │   ├── Toast.tsx
│   │   ├── Skeleton.tsx
│   │   ├── EmptyState.tsx
│   │   └── ErrorState.tsx
│   └── layout/
│       ├── AppShell.tsx      # Desktop sidebar + Mobile 44px+ bottom tab nav
│       ├── ThemeToggle.tsx
│       ├── LanguageSwitcher.tsx
│       └── DataSaverToggle.tsx
├── features/
│   ├── auth/                 # AuthContext, LoginPage, ForcePasswordChangeModal, RouteGuards
│   ├── super-admin/          # Platform overview, Teacher management, Access requests
│   ├── admin/                # Teacher dashboard, branding, students + CSV import, course/lesson builder, sessions
│   ├── student/              # Student dashboard, My Courses, Course view, Lesson view, Timetable, Profile, Notifications
│   ├── player/               # VideoProvider interface, YouTubeProvider, SecurePlayer, CustomControls, MovingWatermark
│   ├── fees/                 # PaymentProvider interface, BankSlipProvider, PayHereStub, StudentFeesPage, AdminFeesPage
│   ├── quizzes/              # QuizBuilder, QuizTaker, QuizResults, Leaderboard
│   ├── attendance/           # AdminAttendancePage, LiveCheckInButton, RecordedAutoAttendance
│   └── landing/              # PlatformLanding, TeacherLanding, Preloader, CustomCursor, MagneticButton, TeaLeafCanvas (lazy 3D)
└── App.tsx
```

---

## 7. Design System — "Ceylon Paper & Ink"

- **Theme Tokens (CSS custom properties mapped in Tailwind):**
  - **Light (default):** `--bg: #F7F2E8`, `--surface: #FFFBF2`, `--surface-alt: #EFE8DA`, `--ink: #1B1A17`, `--muted: #6F685C`, `--primary: #1F4D3A`, `--accent: #E0A21B`, `--alert: #C2512D`, `--border: #DED5C4`.
  - **Dark (`[data-theme="dark"]`, persisted in `localStorage`):** `--bg: #12110E`, `--surface: #1B1A16`, `--surface-alt: #24221C`, `--ink: #F1EBDD`, `--muted: #A39A8A`, `--primary: #6FBF98`, `--accent: #F0B93A`, `--alert: #E06B44`, `--border: #2F2C24`.
  - **Tenant Branding Override:** Inside `/t/:teacherSlug/*`, `--tenant-accent` is dynamically injected from `tenants.accent_color` (validated hex with automatic contrast check for foreground text).
- **Typography:**
  - Display: `'Fraunces', Georgia, serif`
  - Body (Latin): `'Plus Jakarta Sans', system-ui, sans-serif` (humanist sans; never Inter or Roboto)
  - Sinhala: `'Noto Sans Sinhala'`
  - Tamil: `'Noto Sans Tamil'`
  - Base font size `>= 16px` on mobile, generous line-height (`1.6` EN, `1.75` SI/TA).
- **Texture & Motifs:** Inline SVG paper grain overlay (zero network cost, disabled in Data-Saver mode), delicate lotus and handloom weave line-art dividers, oversized Fraunces tabular numerals for dashboard stats, crisp `8px–12px` radii.
- **Icons:** `@phosphor-icons/react` exclusively (no emoji as icons).

---

## 8. Key Extensibility Interfaces

### 8.1 `VideoProvider` Interface
```ts
export interface VideoPlaybackDescriptor {
  provider: 'youtube' | 'bunny' | 'vimeo';
  externalVideoId: string;
  resumeAtSeconds: number;
  watermarkText: string;
  pauseOnTabBlur: boolean;
}

export interface VideoProviderController {
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setVolume(volume: number): void; // 0..100
  setMuted(muted: boolean): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}
```
Swapping YouTube for Bunny Stream or Vimeo only requires adding a new provider component implementing `VideoProviderProps` — `SecureLessonPlayer`, `CustomControls`, `MovingWatermark`, and `get-lesson-playback` stay untouched.

### 8.2 `PaymentProvider` Interface
```ts
export interface PaymentProvider {
  id: 'bank_slip' | 'payhere';
  labelKey: string;
  isConfigured: boolean;
  startPayment(input: {
    tenantId: string;
    courseId: string;
    studentId: string;
    billingMonth: string;
    amountLkr: number;
  }): Promise<{ mode: 'manual_slip' | 'redirect'; redirectUrl?: string }>;
}
```
MVP ships `BankSlipPaymentProvider` active and `PayHerePaymentProvider` as a clean, typed stub ready for merchant credentials + `payhere-webhook` Edge Function.

---

## 9. Architecture Decision Records (ADRs)

- **ADR-001 (Supabase Region `ap-south-1`):** Mumbai provides ~35–55ms RTT to Colombo, minimizing auth, query, and Edge Function latency on mobile data.
- **ADR-002 (Plus Jakarta Sans as Humanist Body Font):** Clean, warm humanist proportions that pair well with Fraunces and harmonize with Noto Sans Sinhala & Noto Sans Tamil, avoiding Inter and Roboto.
- **ADR-003 (Single Active Session via Heartbeat + Token Hash):** Rather than fighting Supabase's built-in multi-device refresh tokens alone, we maintain an `active_sessions` table keyed by a client-generated session token (stored in `sessionStorage`, hashed with SHA-256 in DB). Every login invalidates prior active rows for that student; `get-lesson-playback` and a 60s heartbeat verify the current session token.
- **ADR-004 (Client-Side Bank Slip Compression):** Compressing uploaded slip images to max 1280px JPEG (~200–300 KB) cuts mobile data usage by ~90% and keeps Supabase Storage within free-tier limits.
- **ADR-005 (Motion Budget & Low-Power Gating):** Heavy motion (GSAP ScrollTrigger, Lenis, Three.js, custom cursor, mouse parallax) is strictly isolated to public landing/login routes and dynamically disabled when `prefers-reduced-motion: reduce`, `pointer: coarse` (touch), `navigator.hardwareConcurrency <= 4`, `navigator.connection?.saveData`, or the user's Data-Saver toggle is active.
