export const SRI_LANKA_DISTRICTS = [
  'Ampara',
  'Anuradhapura',
  'Badulla',
  'Batticaloa',
  'Colombo',
  'Galle',
  'Gampaha',
  'Hambantota',
  'Jaffna',
  'Kalutara',
  'Kandy',
  'Kegalle',
  'Kilinochchi',
  'Kurunegala',
  'Mannar',
  'Matale',
  'Matara',
  'Monaragala',
  'Mullaitivu',
  'Nuwara Eliya',
  'Polonnaruwa',
  'Puttalam',
  'Ratnapura',
  'Trincomalee',
  'Vavuniya',
] as const;

export const GRADES = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5 (Scholarship)',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10 (O/L)',
  'Grade 11 (O/L)',
  'O/L',
  'Grade 12 (A/L)',
  'Grade 13 (A/L)',
  'A/L',
] as const;

export const AL_STREAMS = [
  'Physical Science (Maths)',
  'Biological Science (Bio)',
  'Commerce',
  'Arts',
  'Technology',
] as const;

export const MEDIUMS = ['sinhala', 'english', 'tamil'] as const;
export type Medium = (typeof MEDIUMS)[number];

export const CLASS_TYPES = ['theory', 'revision', 'paper', 'combined'] as const;
export type ClassType = (typeof CLASS_TYPES)[number];

export const COMMON_SUBJECTS = [
  'Chemistry',
  'Physics',
  'Combined Mathematics',
  'Biology',
  'ICT',
  'Accounting',
  'Economics',
  'Business Studies',
  'Mathematics',
  'Science',
  'English Language',
  'Sinhala',
  'Tamil',
  'History',
  'Engineering Technology',
  'Science for Technology',
] as const;

export function formatLKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-LK')}`;
}

export function formatColomboDateTime(
  iso: string | Date,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }
): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo',
    ...options,
  }).format(date);
}

export function formatColomboDate(iso: string | Date): string {
  return formatColomboDateTime(iso, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getCurrentBillingMonth(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  return `${y}-${m}`;
}

export function formatBillingMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const d = new Date(Date.UTC(y, m - 1, 15));
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
