# Devora LMS

**Live Website:** https://devora-lms-lk.netlify.app  
**Demo Classroom:** https://devora-lms-lk.netlify.app/t/al-chemistry-demo  
**Demo Login:** https://devora-lms-lk.netlify.app/t/al-chemistry-demo/login  
**Platform Sign In:** https://devora-lms-lk.netlify.app/login  

---

## What Is Devora LMS?

**Devora LMS** is a multi-teacher Learning Management System built specifically for **Sri Lankan tuition teachers and school educators** (Grades 1–11, Grade 5 Scholarship, G.C.E. O/L, and G.C.E. A/L).

Each teacher gets their own isolated, branded classroom at `/t/<teacher-slug>` with their own logo, accent color, bank deposit details, and WhatsApp support — while students watch **Unlisted YouTube lessons** inside an **8-layer locked-down player** that blocks casual link copying, sharing, and account sharing.

> **Easy Rebranding:** Change the platform name in a single config file: [`src/config/brand.ts`](src/config/brand.ts).

---

## What It Can Do & Key Features

### 1. Multi-Tenant Branded Classrooms (`/t/:teacherSlug`)
- **Complete Tenant Isolation:** Every database table carries `tenant_id` with strict Postgres Row-Level Security (RLS). Teacher A can never access Teacher B's students, courses, fees, or analytics.
- **Portfolio Integration:** Teachers link their external portfolio's *"Login to Portal"* button directly to `/t/<slug>/login`.
- **Role-Based Portals:**
  - **Super Admin (`/super-admin`):** Onboard/suspend teachers, view platform-wide stats, manage landing-page access requests.
  - **Teacher Admin (`/t/:slug/admin`):** Full control over courses, lessons, students, fees, attendance, quizzes, live classes, notices, active sessions, and branding.
  - **Student Portal (`/t/:slug/learn`):** Mobile-first learning experience (bottom tab bar on mobile, sidebar on desktop).

### 2. 8-Layer Secure Lesson Player (`VideoProvider` Abstraction)
1. **Server-Gated Video IDs:** YouTube video IDs are stored in an isolated `lesson_videos` table with **zero** client `SELECT` policies — never exposed in course or lesson lists. Delivered only by the `get-lesson-playback` Edge Function after verifying auth, enrollment, publish schedule, monthly fee status, and active session.
2. **Locked `youtube-nocookie.com` Embed:** `controls=0`, `disablekb=1`, `modestbranding=1`, `rel=0`, `iv_load_policy=3`, `playsinline=1`, strict `origin`.
3. **Transparent Click-Shield + Custom Controls:** Blocks taps/clicks from reaching YouTube's UI. Provides custom Play/Pause, Seek, ±10s, Volume/Mute, Speed (0.5x–2x), and container Fullscreen — auto-hiding after 2.5s of inactivity.
4. **Interaction Hardening:** Right-click context menu, text selection, dragging, and mobile long-press menus disabled.
5. **Subtle Moving Student Watermark:** Drifts the student's name and last 4 phone digits (`Kavindi Perera • ••••2334`) across the corners/edges so leaked screen recordings are traceable.
6. **Single Active Session Enforcement:** `active_sessions` allows only one active login per student account; signing in on a second device invalidates the first.
7. **Background Tab Auto-Pause:** Automatically pauses playback when the student switches tabs (toggleable by teacher).
8. **Swappable `VideoProvider` Interface:** Ready to swap YouTube for domain-locked Bunny Stream or Vimeo without touching UI code.

### 3. Sri Lankan Monthly Fee Tracking (LKR)
- **Bank Deposit Slip Workflow:** Students view the teacher's bank details, deposit the monthly LKR fee, and upload a slip photo (automatically compressed client-side for 3G/4G mobile data).
- **One-Tap Admin Review:** Teachers view the private signed slip image and click **Approve**, **Reject** (with reason), or **Free Card**.
- **Optional Month Lock:** Teachers can lock a month's lessons until that month's fee is approved.
- **PayHere-Ready:** `PaymentProvider` interface includes a typed PayHere adapter stub for future online card/wallet payments.

### 4. Quizzes, Attendance, Live Classes & Resources
- **4-Option (O/L) & 5-Option (A/L) MCQ Quizzes:** Server-side auto-marking (`submit_quiz_attempt` RPC), instant answer review with explanations, and toggleable class leaderboards.
- **Hybrid Attendance:** Track **Physical Hall**, **Online Live** (student self check-in), and **Recorded** (auto-marked at 50%+ watched) attendance.
- **Live Classes & Weekly Timetable:** Zoom & Google Meet schedules in `Asia/Colombo` time, featured as **"Next Live Class"** on the student dashboard.
- **Gated PDF Notes & Past Papers:** Stored in private Supabase Storage and served via 5-minute signed URLs after enrollment verification.
- **Student Management:** Admin-only account creation (no public signup), CSV bulk import, password reset, deactivate/activate, and 7+ day inactive student alerts with 1-tap WhatsApp follow-up.

---

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript (strict), Tailwind CSS, React Router v6, TanStack Query v5, Zod, Phosphor Icons, Framer Motion, GSAP + ScrollTrigger, Lenis
- **Backend:** Supabase (Auth, Postgres 17 + Strict RLS, Private Storage, Deno Edge Functions in `ap-south-1` Mumbai)
- **Hosting:** Static SPA + PWA on Netlify

---

## Documentation

- [Domain Research & Feature Audit](docs/AUDIT.md)
- [System Architecture & Database Schema](docs/ARCHITECTURE.md)
- [Security Architecture & Honest Threat Model](docs/SECURITY.md)
- [Teacher Guide: Uploading Unlisted YouTube Videos](docs/TEACHER_GUIDE.md)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure `.env`:**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and (for local seed scripts only) `SUPABASE_SERVICE_ROLE_KEY`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`.
3. **Run tests, lint, and dev server:**
   ```bash
   npm run test
   npm run lint
   npm run dev
   ```
