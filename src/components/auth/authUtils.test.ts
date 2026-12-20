import { describe, expect, it } from 'vitest';
import {
  buildAuthLink,
  extractClerkError,
  getSafeRedirectUrl,
} from './authUtils';

describe('extractClerkError', () => {
  it('maps paramName field errors and prefers longMessage', () => {
    const err = {
      errors: [
        {
          message: 'is invalid',
          longMessage: 'Email address must be a valid email address.',
          meta: { paramName: 'email_address' },
        },
        {
          message: 'too short',
          longMessage: 'Password must be 8 characters or more.',
          meta: { paramName: 'password' },
        },
      ],
    };

    const parsed = extractClerkError(err);
    expect(parsed.fieldErrors).toEqual({
      email: 'Email address must be a valid email address.',
      password: 'Password must be 8 characters or more.',
    });
    expect(parsed.message).toBe('Email address must be a valid email address.');
  });

  it('captures top-level error messages without paramName', () => {
    const err = {
      errors: [
        {
          code: 'form_password_incorrect',
          message: 'Password is incorrect.',
          longMessage: 'Password is incorrect. Try again, or use another method.',
        },
      ],
    };

    const parsed = extractClerkError(err);
    expect(parsed.fieldErrors).toEqual({});
    expect(parsed.message).toBe(
      'Password is incorrect. Try again, or use another method.'
    );
  });

  it('falls back cleanly for standard Error and unknown values', () => {
    expect(extractClerkError(new Error('Network down'))).toEqual({
      message: 'Network down',
      fieldErrors: {},
    });

    expect(extractClerkError(null, 'Custom fallback')).toEqual({
      message: 'Custom fallback',
      fieldErrors: {},
    });
  });
});

describe('getSafeRedirectUrl', () => {
  it('allows safe same-origin relative paths', () => {
    expect(getSafeRedirectUrl('/')).toBe('/');
    expect(getSafeRedirectUrl('/timeline?view=year')).toBe('/timeline?view=year');
  });

  it('rejects external URLs, protocol-relative URLs, and auth loops', () => {
    expect(getSafeRedirectUrl('https://evil.example/phish')).toBe('/');
    expect(getSafeRedirectUrl('//evil.example/phish')).toBe('/');
    expect(getSafeRedirectUrl('/\\evil.example')).toBe('/');
    expect(getSafeRedirectUrl('/login')).toBe('/');
    expect(getSafeRedirectUrl('/login/sso-callback')).toBe('/');
    expect(getSafeRedirectUrl('/signup')).toBe('/');
    expect(getSafeRedirectUrl('/foo\nbar')).toBe('/');
    expect(getSafeRedirectUrl(null)).toBe('/');
  });
});

describe('buildAuthLink', () => {
  it('preserves safe non-root redirect_url query params', () => {
    expect(buildAuthLink('/signup', '/settings?tab=sync')).toBe(
      '/signup?redirect_url=%2Fsettings%3Ftab%3Dsync'
    );
    expect(buildAuthLink('/login', '/')).toBe('/login');
    expect(buildAuthLink('/login', 'https://evil.example')).toBe('/login');
    expect(buildAuthLink('/login', null)).toBe('/login');
  });
});
