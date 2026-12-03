const AUTH_ROUTES = ['/login', '/signup', '/forgot-password', '/verify-email'];

/**
 * Validates that a `?link=` redirect target is a safe internal app path
 * (prevents open-redirect attacks like `?link=https://evil.com` or `?link=//evil.com`).
 */
export function getSafeRedirectLink(search = '') {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('link');
    if (!raw || typeof raw !== 'string') return null;

    const trimmed = raw.trim();
    // Must start with a single '/' and never '//' or a protocol
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null;

    // Never bounce back into auth pages
    const pathnameOnly = trimmed.split('?')[0].split('#')[0];
    if (AUTH_ROUTES.some((r) => pathnameOnly === r || pathnameOnly.startsWith(`${r}/`))) {
      return null;
    }

    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Builds a `/login` URL that preserves the intended destination in `?link=`.
 */
export function buildLoginUrl(intendedPath = '', { expired = false } = {}) {
  const params = new URLSearchParams();
  if (expired) params.set('expired', 'true');

  if (intendedPath && typeof intendedPath === 'string') {
    const trimmed = intendedPath.trim();
    const pathnameOnly = trimmed.split('?')[0].split('#')[0];
    const isAuthPath = AUTH_ROUTES.some((r) => pathnameOnly === r || pathnameOnly.startsWith(`${r}/`));
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && trimmed !== '/' && !isAuthPath) {
      params.set('link', trimmed);
    }
  }

  const qs = params.toString();
  return qs ? `/login?${qs}` : '/login';
}
