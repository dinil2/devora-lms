/**
 * Tenant slug resolver.
 * MVP uses path-based routing `/t/:teacherSlug/*`.
 * Ready for custom subdomains (`<slug>.devoralms.lk`) when VITE_ENABLE_SUBDOMAINS=true.
 */
export function resolveSubdomainSlug(): string | null {
  if (import.meta.env.VITE_ENABLE_SUBDOMAINS !== 'true') {
    return null;
  }
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.netlify.app') || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return null;
  }
  const parts = host.split('.');
  if (parts.length < 3) return null;
  const sub = parts[0];
  if (['www', 'app', 'admin', 'api'].includes(sub)) return null;
  return sub;
}

export function buildTenantPath(slug: string, subpath = ''): string {
  const cleanSub = subpath.startsWith('/') ? subpath : subpath ? `/${subpath}` : '';
  if (resolveSubdomainSlug() === slug) {
    return cleanSub || '/';
  }
  return `/t/${slug}${cleanSub}`;
}
