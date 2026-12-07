/**
 * Single source of truth for platform branding.
 * Change `name` / `shortName` here to rename the entire platform.
 */
export const BRAND = {
  name: 'Devora LMS',
  shortName: 'Devora',
  tagline: 'Your classroom, your students, your brand.',
  domain: 'devoralms.lk',
  supportEmail: 'hello@devoralms.lk',
  supportWhatsApp: '94770000000',
  defaultAccent: '#1F4D3A',
  defaultLocale: 'en' as const,
  timezone: 'Asia/Colombo',
  currency: 'LKR',
} as const;
