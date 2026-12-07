# Devora LMS — Security Architecture & Threat Model

This document defines the security controls protecting multi-tenant teacher/student data, payment workflows, and video content — including an **honest assessment** of what the YouTube-based secure player can and cannot prevent.

---

## 1. Multi-Tenant Isolation & Row-Level Security (RLS)

1. **Mandatory `tenant_id` on Every Domain Table:** All tenant-scoped tables carry `tenant_id uuid NOT NULL REFERENCES tenants(id)`.
2. **Database-Enforced Isolation:** Every table has `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. Frontend route guards are UX conveniences only; Postgres RLS is the security boundary.
3. **Cross-Tenant Denial Guarantees:**
   - A `teacher` in Tenant A can **never** `SELECT`, `INSERT`, `UPDATE`, or `DELETE` any row belonging to Tenant B — even if they craft raw REST API calls against PostgREST with Tenant B's UUIDs.
   - A `student` in Tenant A can **never** read unpublished lessons, courses they are not enrolled in, other students' fee slips, other students' progress, or any row from Tenant B.
4. **Automated RLS Verification:** We ship an automated RLS isolation test suite (`tests/rls.test.ts` and SQL verification script `supabase/tests/rls_isolation.sql`) that authenticates as Teacher A, Teacher B, Student A1, and Student B1 and asserts zero cross-tenant leakage and zero direct client read access to `lesson_videos`.

---

## 2. Authentication, Roles & Credential Hygiene

- **No Public Student or Teacher Signup:** Supabase Auth signup is disabled for self-registration in the UI and blocked by DB policy; accounts are provisioned exclusively via server-side Edge Functions (`create-teacher` for `super_admin`, `create-student` / `bulk-import-students` for `teacher`).
- **Service-Role Key Containment:** `SUPABASE_SERVICE_ROLE_KEY` exists **only** in Supabase Edge Function secrets and the local one-time seed script (`scripts/seed-admin.mjs`). The Vite frontend bundle uses **only** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Super Admin Seeding & Forced Password Rotation:**
  - The initial `super_admin` is created via a one-time server-side script reading `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from a git-ignored `.env`.
  - No credentials are ever hardcoded in source files or committed to Git.
  - Both seeded `super_admin` and admin-created users have `profiles.must_change_password = true`, triggering a forced password-change modal immediately after first login.
- **Restricted Student Self-Updates:** Students can update only `full_name`, `phone`, `avatar_url`, `preferred_language`, `school`, and their own password. A Postgres `BEFORE UPDATE` trigger blocks any client attempt by a `student` to mutate `role`, `tenant_id`, `email`, `is_active`, `grade`, or `enrollments`.
- **Audit Logging:** High-impact actions (teacher created/suspended, student created/deactivated/password reset, fee approved/rejected, lesson video updated) are recorded in `audit_log`.

---

## 3. Secure Lesson Player — 8-Layer Defense & Honest Threat Model

### 3.1 The 8 Defense Layers

| Layer | Control | What It Stops |
| --- | --- | --- |
| **1. Server-Gated Video ID** | `lesson_videos` has **no** client `SELECT` RLS policy. Video IDs are never returned by course/lesson list queries. Only `get-lesson-playback` returns the ID after checking JWT, active session, enrollment, publish schedule, and monthly fee status. | Scraping course pages or REST endpoints to harvest all YouTube URLs; unauthorized/unpaid students fetching video IDs. |
| **2. Locked `youtube-nocookie.com` Embed** | Loaded via YouTube IFrame API (`host: 'https://www.youtube-nocookie.com'`) with `controls=0`, `disablekb=1`, `modestbranding=1`, `rel=0`, `iv_load_policy=3`, `playsinline=1`, and strict `origin`. | YouTube's built-in "Watch on YouTube", "Share", "Copy Link", "Watch Later", and related video UI links. |
| **3. Transparent Click-Shield + Custom Controls** | A full-bleed transparent overlay sits above the iframe (`pointer-events: auto`), blocking all clicks/taps from reaching the YouTube iframe. All playback (Play/Pause, Seek, ±10s, Volume/Mute, Speed 0.5x–2x, Container Fullscreen) goes through our custom controls via the IFrame JS API. | Tapping the YouTube title/logo to open the video in the YouTube app or browser tab; tapping YouTube's native fullscreen or share chrome. |
| **4. Interaction Hardening** | `onContextMenu` prevented, `user-select: none`, `-webkit-touch-callout: none`, `draggable={false}` on the player container and overlay. | Right-click "Copy video URL", mobile long-press context menus, and accidental link dragging. |
| **5. Dynamic Moving Watermark** | A semi-transparent overlay displaying the student's full name + last 4 digits of their phone number (e.g. `Kavindi Perera • ••••7821`) drifts smoothly across randomized positions inside the player container (including in fullscreen, because fullscreen targets our container, not the iframe). | Anonymous screen-recording leaks on Telegram/WhatsApp — leaked clips identify the exact student account. |
| **6. Single Active Session Enforcement** | `active_sessions` allows only one active session per student account. Logging in on a second phone/browser immediately invalidates the earlier session token; a periodic heartbeat + `get-lesson-playback` check kicks out the older session. Admin sees active session history. | Account sharing (1 paid student sharing email/password with 10 friends). |
| **7. Background Tab Auto-Pause** | `document.visibilitychange` / `window.blur` pauses playback when the student leaves the tab (configurable per teacher in `tenants.settings.pause_on_tab_blur`). | Background capture tools and passive multi-tab playback. |
| **8. `VideoProvider` Abstraction** | The player UI interacts only with the `VideoProvider` interface. | Lock-in to YouTube — teachers who outgrow Unlisted YouTube can upgrade to domain-locked Bunny Stream or Vimeo without UI rewrites. |

### 3.2 Honest Limitations (What This CANNOT Prevent)

> **Transparency Note for Platform Owners & Teachers:**  
> Because YouTube Unlisted videos must ultimately be fetched by the student's browser to play inside an iframe, **no web application can make YouTube Unlisted videos 100% unpiratable**. Specifically, these layers **do NOT prevent**:
> 1. **Browser DevTools / Network Inspection:** A technically savvy user on a desktop browser (or rooted Android device with a proxy) can inspect the `get-lesson-playback` response or the iframe DOM/network requests to extract the 11-character YouTube video ID.
> 2. **Screen Recording / External Camera:** OS-level screen recorders (OBS, Android built-in screen recorder, iOS screen recording) or filming the screen with a second phone can still capture playback.
> 3. **YouTube's Unlisted Model:** Once a determined attacker extracts an Unlisted YouTube ID, YouTube itself does not enforce domain referral restrictions or expiring playback tokens on Unlisted videos.
>
> **Why this architecture is still the right choice for Sri Lankan teachers:**
> - **95%+ of real-world tuition piracy is casual link-forwarding and password-sharing** on WhatsApp/Telegram. Layers 1–4 eliminate casual link copying, Layer 6 eliminates password sharing, and Layer 5 (the moving name + phone watermark) creates a strong social/disciplinary deterrent against screen recording.
> - **Clean Upgrade Path (Layer 8):** When a teacher reaches high volume and wants true domain-locking, expiring signed HLS tokens, or Widevine/FairPlay DRM, we can plug a **Bunny Stream** or **Vimeo** adapter into `VideoProvider` without changing the student experience.

---

## 4. Storage & Fee-Slip Security

- **Private Buckets:** `lesson-resources` (PDFs, past papers, marking schemes) and `fee-slips` (student bank deposit slip photos) are **private** Supabase Storage buckets. No public URLs exist.
- **Short-Lived Signed URLs:** Files are served only via `get-signed-resource` Edge Function after verifying tenant membership, enrollment, and fee-lock status (for resources) or ownership/teacher role (for fee slips). Signed URLs expire in 5 minutes.
- **Upload Validation:**
  - Fee slips: restricted to `image/jpeg`, `image/png`, `image/webp` and `<= 2 MB` (compressed client-side to ~250 KB before upload).
  - Lesson resources: restricted to `application/pdf` and `<= 15 MB`.
  - Avatars & tenant logos: `image/jpeg`, `image/png`, `image/webp`, `<= 2 MB`.
- **Fee Integrity:** Students can only insert/update a fee row into `status = 'pending'` with a slip path. Only a `teacher` (of the same tenant) or a verified server-side payment webhook (`service_role`, e.g. future PayHere) can set `status = 'paid'`, `'rejected'`, or `'waived'`.

---

## 5. Input Validation, Headers & Error Handling

- **Zod Validation Everywhere:** Every React form and every Edge Function request body is validated against strict Zod schemas (email format, Sri Lankan phone normalization, 11-char YouTube ID, hex color regex, CSV row schemas).
- **Security Headers (`netlify.toml`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (prevents clickjacking of Pasala), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and a Content Security Policy allowing only self, Supabase, Google Fonts, and `https://www.youtube-nocookie.com` frames.
- **No Sensitive Data in Errors or Logs:** Edge Functions return structured `{ error: { code, message } }` payloads without leaking stack traces, SQL internals, or service keys.
