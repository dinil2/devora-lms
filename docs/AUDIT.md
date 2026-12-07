# Devora LMS — Domain Research & Feature Audit

> **Brand Name:** Devora LMS (centralized in `src/config/brand.ts` for single-file renaming)  
> **Target Market:** Sri Lankan tuition teachers (individual tutors & small academies) and school teachers running O/L, A/L, Grade 1–11, and Grade 5 Scholarship classes.  
> **Primary Device Profile:** Mid-range Android smartphones (360px–412px viewport) on 4G/3G mobile data (Dialog, Mobitel, Hutch, Airtel) and home broadband (SLT) with occasional drops.  
> **Timezone & Currency:** `Asia/Colombo` (UTC+05:30), Sri Lankan Rupees (`LKR` / `Rs.`).

---

## 1. Sri Lankan Tuition & School Education Context

Sri Lanka's education system is exam-driven, trilingual, and heavily supplemented by private tuition ("mass classes", "group classes", and "online classes") alongside government and private schools:

| Stage | Grades / Cohorts | Key Characteristics |
| --- | --- | --- |
| **Primary** | Grades 1–5 | Grade 5 Scholarship Exam (ශිෂ්‍යත්වය / புலமைப்பரிசில்) is a huge tuition market; parents manage logins and payments. |
| **Junior Secondary** | Grades 6–9 | Core subjects (Maths, Science, English, Sinhala/Tamil, History, ICT). |
| **G.C.E. O/L** | Grades 10–11 (Cohorts e.g. `2026 O/L`, `2027 O/L`) | 6 compulsory + 3 basket subjects. High demand for past-paper discussions and revision classes. |
| **G.C.E. A/L** | Grades 12–13 (Cohorts e.g. `2026 A/L`, `2027 A/L`, `2028 A/L`) | Five streams: **Physical Science (Maths)**, **Biological Science**, **Commerce**, **Arts**, **Technology**. Tuition is almost universal; teachers run separate **Theory**, **Revision**, and **Paper** classes. |

### How Sri Lankan Tuition Teachers Actually Operate
1. **Monthly Fee Cycle:** Tuition is almost universally billed per calendar month (`YYYY-MM`, e.g., `2026-12`). Students pay via CDM (Cash Deposit Machine), bank transfer (BOC, People's Bank, Commercial Bank, Sampath, HNB, NSB), or physical cash in hall classes — and send a photo of the deposit slip to get the month's lessons unlocked.
2. **Unlisted YouTube Videos + Piracy Anxiety:** Most independent teachers cannot afford Rs. 50,000+/month dedicated DRM video hosting. They upload recordings to YouTube as **Unlisted**, then worry constantly about students forwarding the YouTube link in WhatsApp groups or sharing one login across 5 friends.
3. **WhatsApp as the Communication Backbone:** Teachers, students, and parents live on WhatsApp. An LMS that ignores WhatsApp feels alien; one-tap WhatsApp deep-links (with prefilled student name, course, and month) dramatically reduce friction.
4. **Trilingual Reality:** Students switch between **English**, **Sinhala (සිංහල)**, and **Tamil (தமிழ்)**. Sinhala and Tamil strings are 20–40% wider than English and have tall ascenders/descenders (kombuwa, ispilla, uyirmei marks), so UI layouts must never clip line-heights or rely on fixed-width pill buttons.
5. **Hybrid Delivery:** Many teachers run physical hall classes, live Zoom/Google Meet classes, and recorded catch-up lessons for the same batch. Attendance and fee tracking must cover all three.
6. **Data Cost Sensitivity:** Students often buy limited mobile data packages (e.g., Zoom/YouTube packages or small 1–2 GB bundles). Heavy animations, unoptimized thumbnails, and 5 MB raw camera photos of bank slips waste data and fail on slow uplinks.

---

## 2. Feature Audit & Gap Analysis

### 2.1 Requested Core Features

| Area | Requirement | Audit Notes & Sri Lanka Nuances | Target Phase |
| --- | --- | --- | --- |
| **Multi-Tenant Branding** | Each teacher has `/t/:teacherSlug`, logo, accent color, subjects, bio, WhatsApp | Must also store teacher's **bank account details** (bank name, branch, account number, account holder) so students know where to deposit fees. Ready for custom subdomains later. | MVP (Phase 2–3) |
| **Trilingual UI (EN / SI / TA)** | `react-i18next`, Noto Sans Sinhala & Noto Sans Tamil, Unicode-safe layouts | Use `line-height: 1.65+` for Sinhala/Tamil body text; avoid `truncate` on critical labels; keep all UI copy in `en.json`, `si.json`, `ta.json`. | MVP (Phase 2+) |
| **Academic Taxonomy** | O/L, A/L, Grades 1–11, subject, medium (Sinhala/English/Tamil) | Include **Exam Year / Batch** (e.g. `2026 A/L`, `2027 O/L`) and **Class Type** (`Theory`, `Revision`, `Paper Class`, `Combined`) — Sri Lankan teachers organize courses by batch + class type, not just grade. | MVP (Phase 2–3) |
| **Monthly Fee Tracking** | Fee per course in LKR, bank slip photo upload, Approve/Reject, Paid/Pending/Overdue, optional month lock | Add **client-side image compression** before upload (shrink 4 MB phone photos to ~250 KB WebP/JPEG), **bank reference number** field (helps catch duplicate slips), **Free Card / Scholarship** status (very common in Sri Lankan tuition!), and **manual cash mark-as-paid** for physical classes. | MVP (Phase 6) |
| **PayHere Online Payment Adapter** | Leave clean room for PayHere later | Define a `PaymentProvider` interface and `payment_method` (`bank_slip`, `cash`, `free_card`, `payhere`) + `external_ref` columns in `fees` now so PayHere Checkout & Recurring webhooks plug in without schema rewrites. | Interface in MVP; Live Gateway in Phase 2+ |
| **Attendance** | Physical, online, and recorded classes; admin marks or student self check-in on live sessions | Auto-record `recorded` attendance when a student watches >= 50% of a lesson; allow 1-tap bulk attendance marking by admin for physical classes; allow student self check-in within the live session window (`start - 15m` to `end + 30m`). | MVP (Phase 6) |
| **Live Class Links** | Zoom / Google Meet with schedule, "Next class" on student dashboard | Gate live join links behind enrollment (and optional fee lock); show countdown in `Asia/Colombo` time; support optional meeting ID / passcode display. | MVP (Phase 3–4) |
| **Notices & Announcements** | Announcements + "Message on WhatsApp" for student & admin | Support tenant-wide or course-specific notices, pinning, and `wa.me/94XXXXXXXXX?text=...` deep-links with prefilled context (student name, course, fee month). | MVP (Phase 3–4) |
| **Resources (PDFs / Papers)** | Notes, past papers, model papers in Supabase Storage, gated by enrollment | Store in private `lesson-resources` bucket; issue short-lived signed URLs after verifying enrollment + fee status; tag resource type (`notes`, `past_paper`, `model_paper`, `marking_scheme`, `tute`). | MVP (Phase 3–4) |
| **Quizzes / MCQ Tests** | Auto-marking, results page, class leaderboard (toggleable by admin) | Support Sri Lankan A/L 5-option MCQs (A–E) as well as 4-option (A–D), optional time limit, attempt review with explanations, and per-quiz or per-tenant leaderboard toggle. | MVP (Phase 6) |
| **Progress Tracking** | Watched %, completed lessons, "Continue watching" row | Periodically save `watched_seconds` and `max_watched_percent` (debounced every 15s + on pause/complete) so mobile data drops never lose progress. | MVP (Phase 4–5) |
| **Weekly Timetable** | Weekly schedule view | Group recurring course slots + scheduled live sessions by day of week in `Asia/Colombo`, with "Today" highlighted. | MVP (Phase 4) |
| **Secure Lesson Player** | 8-layer anti-sharing player with `VideoProvider` abstraction | Core differentiator. Video ID isolated in `lesson_videos`, fetched only via `get-lesson-playback` Edge Function, custom controls over transparent overlay, moving watermark, single active session, tab-blur auto-pause. | MVP (Phase 5) |
| **Admin-Only Student Creation** | No public signup; Edge Function `create-student`, password reset, deactivate, CSV bulk import | Generate downloadable CSV template; validate rows with Zod before batch creation; return per-row success/error report so admin can fix bad emails without re-uploading everything. | MVP (Phase 2–3) |
| **PWA & Data-Saver Mode** | Installable, offline shell, data-saver toggle | `manifest.webmanifest`, service worker caching app shell & fonts (never caching private signed URLs or video IDs), persistent Data-Saver toggle that disables Three.js, parallax, custom cursor, and heavy animations. | MVP (Phase 2 & 7) |
| **Parent Read-Only Portal** | Parent view of attendance, progress & fee status | Valuable for Grade 5–11 and A/L parents, but adds a separate auth/token flow. Keep guardian phone on student profile in MVP (for admin WhatsApp contact) and build dedicated magic-link Parent Portal in Post-MVP. | Post-MVP (Phase 9) |

---

## 3. Additional Gaps Identified During Domain Audit

These are real-world operational gaps that Sri Lankan tuition LMS projects frequently miss until launch day:

1. **Free Card / Half-Card / Scholarship Students:** Almost every Sri Lankan tuition teacher gives free or discounted cards to deserving students. Our `fees` and `enrollments` tables should support `fee_override_lkr` (nullable) and `status = 'waived'` (Free Card) so those students are never locked out or counted as overdue.
2. **Teacher Bank Details Display:** When a student goes to upload a bank deposit slip, they immediately ask *"Sir, what is the account number?"* Adding a `bank_details` JSONB field on `tenants` lets the fee upload modal show the exact Bank, Branch, Account Name, and Account Number with a one-tap copy button.
3. **Duplicate / Blurry Bank Slip Prevention:** Students occasionally re-upload last month's slip or send a 6 MB uncompressed camera photo that times out on 3G. We will compress slip images client-side (max 1280px, JPEG 0.78) and allow an optional `slip_reference` + admin rejection reason so the student knows why it was rejected and can re-upload.
4. **Student Index / NIC / Batch Metadata:** Teachers track students by district (25 Sri Lankan districts), school, guardian phone, and exam batch (`2026 A/L`, `2027 O/L`). Including `district`, `school`, `guardian_phone`, and `exam_year` on `students` makes filtering and CSV exports immediately useful.
5. **Force Password Change After First Login:** Both the seeded `super_admin` and admin-created teachers/students start with an initial password. A `must_change_password` flag on `profiles` triggers a clean, non-dismissible (or prominent banner/modal) password update flow on first login.
6. **Student Account Deactivation vs Deletion:** Teachers should deactivate/suspend students who leave a class without deleting historical fee records or attendance logs. `profiles.is_active` + Edge Function auth ban handles this cleanly.
7. **Inactivity Detection (7+ Days):** Tracking `profiles.last_seen_at` (updated on session start / playback) powers the teacher dashboard's "Students inactive for 7+ days" alert list with a one-tap WhatsApp follow-up button.
8. **YouTube URL Parsing Edge Cases:** Sri Lankan teachers paste links from the YouTube mobile app (`youtu.be/...`), desktop (`youtube.com/watch?v=...`), YouTube Studio (`studio.youtube.com/video/.../edit`), Shorts (`youtube.com/shorts/...`), Live (`youtube.com/live/...`), and embeds (`youtube.com/embed/...`). Our parser will handle all of these reliably and validate the exact 11-character ID format `^[A-Za-z0-9_-]{11}$`.

---

## 4. MVP vs Later Phases Scope

### MVP (Built in Phases 1–8)
- Multi-tenant platform (`super_admin`, `teacher`, `student`) with strict Postgres RLS & automated RLS isolation tests.
- Trilingual UI (**English**, **සිංහල**, **தமிழ்**) with Noto Sans Sinhala & Noto Sans Tamil, `Asia/Colombo` time, `LKR` currency.
- "Ceylon Paper & Ink" design system (light default + dark toggle, Phosphor icons, accessible primitives).
- Super Admin console: create/suspend teachers, view platform-wide stats, manage access requests.
- Teacher Admin dashboard: branding, bank details, student CRUD + CSV bulk import + password reset + deactivate, course/month/lesson management with drag-and-drop reordering, YouTube Unlisted link extractor & preview, scheduled publishing, free preview flag, PDF resources, quizzes (4- or 5-option MCQs + leaderboard toggle), announcements, live sessions, attendance marking, monthly fee slip approval/rejection + month lock toggle, analytics & inactive student alerts, active session monitor.
- Student Portal: mobile-first (bottom nav on mobile, sidebar on desktop), Continue Watching, Next Live Class, Announcements + WhatsApp contact, My Courses, Course & Lesson pages, 8-layer Secure Lesson Player with `VideoProvider` abstraction, Resources, Quizzes & Results/Leaderboard, Weekly Timetable, Fee Slip Upload & Status, Profile editor (restricted fields), Notifications center.
- Public Platform Landing Page + Teacher Classroom Landing Page (`/t/:teacherSlug`) + Login Page with disciplined GSAP, Lenis, Framer Motion, lazy Three.js, custom cursor, magnetic buttons, marquee, and counter preloader (auto-disabled on touch / low-power / data-saver / `prefers-reduced-motion`).
- PWA manifest + service worker offline shell + Data-Saver mode.
- Sri Lankan demo seed data, tests (RLS, playback gating, fee logic, auth/login), `README.md`, and `docs/TEACHER_GUIDE.md`.

### Post-MVP (Phase 9+ / Future Roadmap)
- **PayHere Live Payment Integration:** Checkout + Recurring Subscriptions via `payhere-webhook` Edge Function using the `PaymentProvider` adapter already defined in MVP.
- **Parent Read-Only Portal:** Magic-link / OTP login for guardians to view child attendance, quiz scores, and monthly fee receipts.
- **Structured / Essay Paper Submissions:** Students upload handwritten PDF/photo answers; teachers annotate and grade online.
- **SMS Gateway Integration:** Local Sri Lankan SMS providers (Notify.lk / Text.lk / Hutch SMS) for automated fee reminders and attendance alerts.
- **QR Code Physical Hall Attendance:** Printable student ID cards with QR codes scanned at tuition hall entrances.
- **Domain-Locked Video Provider Upgrade:** Swap `YouTubeVideoProvider` for `BunnyStreamVideoProvider` (signed HLS + token auth) for high-tier teachers without changing player UI.
- **Custom Subdomains:** `chemistry.pasala.lk` mapped directly to `tenants.slug` via Netlify wildcard DNS + tenant resolver.

---

## 5. Phased Execution Plan & Checkpoints

| Phase | Scope | Checkpoint Deliverable |
| --- | --- | --- |
| **Phase 1: Audit & Architecture** | Research, `docs/AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` | Complete planning & security docs; zero app code yet. |
| **Phase 2: Foundation, DB & Auth** | Supabase project & versioned SQL migrations, RLS policies, storage buckets, Vite + React + TS + Tailwind scaffold, Ceylon Paper & Ink design tokens & primitives, i18n (EN/SI/TA), Auth + Super Admin seed script + Force Password Change + Tenant Routing (`/t/:slug`) | Working app shell, live Supabase schema with RLS, login & role routing verified. |
| **Phase 3: Super Admin & Teacher Admin** | Super Admin console; Teacher dashboard overview & charts, branding & bank settings, Student CRUD + `create-student` / `manage-student` Edge Functions + CSV import, Course/Month/Lesson builder with YouTube ID parser, drag-and-drop reorder, PDF upload, announcements, live classes | Teachers can fully build courses, manage students, and brand their classroom. |
| **Phase 4: Student Experience** | Mobile-first student shell (bottom nav / sidebar), Dashboard (Continue Watching, Next Class, Notices, Fees, Quizzes), My Courses, Course & Lesson pages, Resources, Weekly Timetable, Notifications, Profile editor | Students can log in, browse enrolled courses, view timetable, download gated PDFs, and edit allowed profile fields. |
| **Phase 5: Secure Lesson Player** | `get-lesson-playback` Edge Function, `active_sessions` single-session enforcement, `VideoProvider` interface + YouTube `youtube-nocookie.com` adapter, transparent click-shield overlay, custom controls, moving watermark, context/selection lock, tab-visibility pause, progress tracking | Locked-down video playback verified end-to-end with zero video ID leaks in list/course queries. |
| **Phase 6: Fees, Quizzes & Attendance** | Monthly LKR fee management, client-side compressed bank slip upload, admin approve/reject + month lock enforcement, Free Card/Cash support, PayHere adapter interface; MCQ Quiz builder/taker/auto-grader/leaderboard; Physical/Online/Recorded attendance + live self check-in | Full Sri Lankan tuition operations loop working end-to-end. |
| **Phase 7: Landing Pages, Motion & PWA** | Public platform landing page + Teacher classroom landing page + Login page with GSAP/ScrollTrigger, Lenis, Framer Motion, lazy Three.js, custom cursor, magnetic buttons, marquee, preloader (gated for touch/low-power/data-saver/reduced-motion); PWA manifest & SW | Complete public-facing brand experience & installable PWA. |
| **Phase 8: Seed Data, Tests, QA & Deploy** | Sri Lankan demo seed data, automated tests (RLS isolation, playback gating, fee logic, login/YouTube parser), lint/typecheck/build verification, `README.md`, `docs/TEACHER_GUIDE.md`, Netlify config | Production-ready handoff & verification report. |
