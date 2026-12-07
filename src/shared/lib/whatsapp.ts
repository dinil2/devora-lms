/**
 * Normalizes a Sri Lankan phone number to international 94XXXXXXXXX format.
 * Accepts: 0771234567, +94771234567, 94771234567, 771234567
 */
export function normalizeSriLankaPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return `94${digits.slice(1)}`;
  }
  if (digits.length === 11 && digits.startsWith('94')) {
    return digits;
  }
  if (digits.length === 9 && digits.startsWith('7')) {
    return `94${digits}`;
  }
  return digits.length >= 9 ? digits : null;
}

export function buildWhatsAppLink(phone: string | null | undefined, message?: string): string | null {
  const normalized = normalizeSriLankaPhone(phone);
  if (!normalized) return null;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function getLast4Phone(phone: string | null | undefined): string {
  if (!phone) return '0000';
  const digits = phone.replace(/\D/g, '');
  return digits.slice(-4).padStart(4, '0');
}
