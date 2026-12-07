export type UserRole = 'super_admin' | 'teacher' | 'student';
export type MediumType = 'sinhala' | 'tamil' | 'english';
export type ClassType = 'theory' | 'revision' | 'paper' | 'combined';
export type EnrollmentStatus = 'active' | 'paused' | 'completed' | 'removed';
export type FeeStatus = 'pending' | 'paid' | 'rejected' | 'overdue' | 'waived';
export type PaymentMethod = 'bank_slip' | 'cash' | 'free_card' | 'payhere';
export type AttendanceMode = 'physical' | 'online' | 'recorded';
export type AttendanceStatus = 'present' | 'absent' | 'late';
export type ResourceType =
  | 'notes'
  | 'past_paper'
  | 'model_paper'
  | 'marking_scheme'
  | 'tute'
  | 'other';
export type VideoProviderType = 'youtube' | 'bunny' | 'vimeo';
export type LivePlatformType = 'zoom' | 'google_meet' | 'other';

export interface BankDetails {
  bank_name?: string;
  branch?: string;
  account_name?: string;
  account_number?: string;
}

export interface TenantSettings {
  fee_lock_enabled?: boolean;
  pause_on_tab_blur?: boolean;
  leaderboard_enabled?: boolean;
  default_language?: 'en' | 'si' | 'ta';
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  logo_url: string | null;
  accent_color: string;
  subjects: string[];
  whatsapp_number: string | null;
  bank_details: BankDetails;
  settings: TenantSettings;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  tenant_id: string | null;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: 'en' | 'si' | 'ta';
  must_change_password: boolean;
  is_active: boolean;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentRecord {
  id: string;
  tenant_id: string;
  student_code: string | null;
  grade: string;
  exam_year: string | null;
  medium: MediumType;
  stream: string | null;
  school: string | null;
  district: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface ScheduleSlot {
  day: string;
  time: string;
  mode?: AttendanceMode;
}

export interface Course {
  id: string;
  tenant_id: string;
  title: string;
  slug: string;
  description: string;
  subject: string;
  grade: string;
  exam_year: string | null;
  medium: MediumType;
  class_type: ClassType;
  thumbnail_url: string | null;
  monthly_fee_lkr: number;
  schedule_summary: ScheduleSlot[];
  is_published: boolean;
  fee_lock_override: boolean | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CourseMonth {
  id: string;
  tenant_id: string;
  course_id: string;
  title: string;
  billing_month: string | null;
  sort_order: number;
  is_published: boolean;
  created_at: string;
}

export interface Lesson {
  id: string;
  tenant_id: string;
  course_id: string;
  month_id: string | null;
  title: string;
  description: string;
  duration_seconds: number;
  sort_order: number;
  is_published: boolean;
  is_free_preview: boolean;
  publish_at: string;
  has_video: boolean;
  created_at: string;
  updated_at: string;
}

export interface LessonResource {
  id: string;
  tenant_id: string;
  lesson_id: string | null;
  course_id: string;
  title: string;
  resource_type: ResourceType;
  storage_path: string;
  file_size_bytes: number;
  mime_type: string;
  created_at: string;
}

export interface Enrollment {
  id: string;
  tenant_id: string;
  course_id: string;
  student_id: string;
  status: EnrollmentStatus;
  fee_override_lkr: number | null;
  is_free_card: boolean;
  enrolled_at: string;
  courses?: Course;
  profiles?: Profile;
}

export interface LessonProgress {
  id: string;
  tenant_id: string;
  student_id: string;
  lesson_id: string;
  course_id: string;
  watched_seconds: number;
  max_watched_percent: number;
  is_completed: boolean;
  completed_at: string | null;
  last_watched_at: string;
  lessons?: Lesson;
  courses?: Course;
}

export interface LiveSession {
  id: string;
  tenant_id: string;
  course_id: string;
  month_id: string | null;
  title: string;
  description: string;
  starts_at: string;
  duration_minutes: number;
  platform: LivePlatformType;
  join_url: string;
  meeting_code: string | null;
  passcode: string | null;
  created_at: string;
  courses?: Pick<Course, 'id' | 'title' | 'subject'>;
}

export interface AttendanceRecord {
  id: string;
  tenant_id: string;
  course_id: string;
  student_id: string;
  session_date: string;
  live_session_id: string | null;
  lesson_id: string | null;
  mode: AttendanceMode;
  status: AttendanceStatus;
  marked_by: string | null;
  checked_in_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email'>;
  courses?: Pick<Course, 'id' | 'title'>;
}

export interface FeeRecord {
  id: string;
  tenant_id: string;
  student_id: string;
  course_id: string;
  billing_month: string;
  amount_lkr: number;
  status: FeeStatus;
  payment_method: PaymentMethod;
  slip_storage_path: string | null;
  slip_reference: string | null;
  external_ref: string | null;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
  courses?: Pick<Course, 'id' | 'title' | 'monthly_fee_lkr'>;
}

export interface Announcement {
  id: string;
  tenant_id: string;
  course_id: string | null;
  title: string;
  body: string;
  is_pinned: boolean;
  created_by: string | null;
  created_at: string;
  courses?: Pick<Course, 'id' | 'title'> | null;
}

export interface Quiz {
  id: string;
  tenant_id: string;
  course_id: string;
  month_id: string | null;
  title: string;
  description: string;
  time_limit_minutes: number | null;
  show_leaderboard: boolean;
  is_published: boolean;
  available_from: string | null;
  available_until: string | null;
  created_at: string;
  courses?: Pick<Course, 'id' | 'title'>;
}

export interface QuizQuestion {
  id: string;
  tenant_id: string;
  quiz_id: string;
  question_text: string;
  options: string[];
  correct_option_index: number;
  explanation: string;
  marks: number;
  sort_order: number;
}

export interface QuizAttempt {
  id: string;
  tenant_id: string;
  quiz_id: string;
  student_id: string;
  answers: Record<string, number>;
  score: number;
  total_marks: number;
  percentage: number;
  started_at: string;
  submitted_at: string;
  quizzes?: Pick<Quiz, 'id' | 'title' | 'course_id'>;
}

export interface ActiveSession {
  id: string;
  tenant_id: string | null;
  user_id: string;
  device_label: string;
  user_agent: string | null;
  is_active: boolean;
  created_at: string;
  last_heartbeat_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role'>;
}

export interface AccessRequest {
  id: string;
  full_name: string;
  email: string;
  whatsapp: string;
  subjects: string;
  student_count_estimate: string;
  message: string;
  status: 'new' | 'contacted' | 'onboarded' | 'declined';
  created_at: string;
}
