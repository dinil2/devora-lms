import { describe, it, expect } from 'vitest';
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from '@/shared/lib/youtube';
import { normalizeSriLankaPhone, buildWhatsAppLink, getLast4Phone } from '@/shared/lib/whatsapp';
import { isMonthFeeUnlocked } from '@/features/fees/PaymentProvider';
import { formatLKR, formatBillingMonth } from '@/config/sriLanka';

describe('YouTube Video ID Extractor & Validator', () => {
  it('extracts 11-char ID from standard watch URL', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('extracts ID from youtu.be mobile share URL with tracking params', () => {
    expect(extractYouTubeVideoId('https://youtu.be/M7lc1UVf-VE?si=abc123')).toBe('M7lc1UVf-VE');
  });

  it('extracts ID from YouTube Studio, Shorts, Live, and Embed URLs', () => {
    expect(extractYouTubeVideoId('https://studio.youtube.com/video/ysz5S6PUM-U/edit')).toBe('ysz5S6PUM-U');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/aqz-KE-bpKQ')).toBe('aqz-KE-bpKQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/live/jNQXAC9IVRw?feature=share')).toBe('jNQXAC9IVRw');
    expect(extractYouTubeVideoId('https://www.youtube-nocookie.com/embed/ScMzIvxBSi4')).toBe('ScMzIvxBSi4');
  });

  it('accepts a raw 11-character video ID and rejects invalid inputs', () => {
    expect(extractYouTubeVideoId('kJQP7kiw5Fk')).toBe('kJQP7kiw5Fk');
    expect(extractYouTubeVideoId('not-a-valid-url')).toBeNull();
    expect(extractYouTubeVideoId('https://vimeo.com/123456789')).toBeNull();
  });

  it('builds thumbnail URL from video ID', () => {
    expect(getYouTubeThumbnailUrl('dQw4w9WgXcQ')).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });
});

describe('Monthly Fee Lock Logic', () => {
  it('unlocks when fee lock is disabled by teacher', () => {
    expect(isMonthFeeUnlocked({ feeLockEnabled: false, isFreeCard: false, feeStatus: 'overdue' })).toBe(true);
  });

  it('unlocks for free-card students even when fee lock is enabled', () => {
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: true, feeStatus: null })).toBe(true);
  });

  it('locks pending, rejected, overdue, or missing fees when fee lock is enabled', () => {
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: 'pending' })).toBe(false);
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: 'rejected' })).toBe(false);
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: 'overdue' })).toBe(false);
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: null })).toBe(false);
  });

  it('unlocks paid and waived fees when fee lock is enabled', () => {
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: 'paid' })).toBe(true);
    expect(isMonthFeeUnlocked({ feeLockEnabled: true, isFreeCard: false, feeStatus: 'waived' })).toBe(true);
  });
});

describe('Sri Lanka Phone, WhatsApp & LKR Utilities', () => {
  it('normalizes local 07X and +94 numbers for WhatsApp deep-links', () => {
    expect(normalizeSriLankaPhone('077 123 4567')).toBe('94771234567');
    expect(normalizeSriLankaPhone('+94 71-987-6543')).toBe('94719876543');
    expect(buildWhatsAppLink('0771234567', 'Hello Sir')).toBe(
      'https://wa.me/94771234567?text=Hello%20Sir'
    );
    expect(getLast4Phone('0771237821')).toBe('7821');
  });

  it('formats LKR amounts and billing months cleanly', () => {
    expect(formatLKR(3500)).toContain('3,500');
    expect(formatBillingMonth('2026-12')).toContain('2026');
  });
});
