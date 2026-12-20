export interface ParsedClerkError {
  message: string;
  fieldErrors: Record<string, string>;
}

interface ClerkErrorItem {
  code?: string;
  message?: string;
  longMessage?: string;
  meta?: {
    paramName?: string;
  };
}

function isClerkErrorLike(err: unknown): err is { errors: ClerkErrorItem[] } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'errors' in err &&
    Array.isArray((err as { errors: unknown }).errors)
  );
}

const PARAM_NAME_MAP: Record<string, string> = {
  identifier: 'email',
  email_address: 'email',
  password: 'password',
  first_name: 'firstName',
  last_name: 'lastName',
  code: 'code',
};

/**
 * Extract a user-friendly top-level message and field-level errors from Clerk API errors.
 */
export function extractClerkError(
  err: unknown,
  fallback = 'Something went wrong. Please try again.'
): ParsedClerkError {
  if (isClerkErrorLike(err) && err.errors.length > 0) {
    const fieldErrors: Record<string, string> = {};
    let topMessage = '';

    for (const item of err.errors) {
      const text = item.longMessage || item.message || '';
      const paramName = item.meta?.paramName;
      const mappedField = paramName ? PARAM_NAME_MAP[paramName] : undefined;

      if (mappedField && text && !fieldErrors[mappedField]) {
        fieldErrors[mappedField] = text;
      } else if (!topMessage && text) {
        topMessage = text;
      }
    }

    if (!topMessage) {
      const first = err.errors[0];
      topMessage = first.longMessage || first.message || fallback;
    }

    return {
      message: topMessage,
      fieldErrors,
    };
  }

  if (err instanceof Error && err.message) {
    return {
      message: err.message,
      fieldErrors: {},
    };
  }

  return {
    message: fallback,
    fieldErrors: {},
  };
}

/**
 * Validate redirect URLs so we only ever redirect to safe same-origin relative paths.
 */
export function getSafeRedirectUrl(
  rawUrl: string | null | undefined,
  fallback = '/'
): string {
  if (!rawUrl) return fallback;
  const trimmed = rawUrl.trim();

  // Reject protocol-relative URLs, external origins, or control characters
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }

  // Avoid redirecting back onto auth routes in a loop
  if (trimmed === '/login' || trimmed.startsWith('/login/') || trimmed === '/signup' || trimmed.startsWith('/signup/')) {
    return fallback;
  }

  return trimmed;
}

/**
 * Build an auth route link while preserving a valid redirect_url query param if present.
 */
export function buildAuthLink(basePath: '/login' | '/signup', redirectUrl?: string | null): string {
  const safe = getSafeRedirectUrl(redirectUrl, '');
  if (!safe || safe === '/') {
    return basePath;
  }
  return `${basePath}?redirect_url=${encodeURIComponent(safe)}`;
}
