import type { ComponentProps } from 'react';
import type { ClerkProvider } from '@clerk/nextjs';

type ClerkAppearance = NonNullable<ComponentProps<typeof ClerkProvider>['appearance']>;

/**
 * Shared Clerk appearance driven by Remos UI tokens.
 *
 * Every value is a CSS variable, so Clerk components (sign-in, sign-up,
 * UserButton popover, user profile modal) follow the active Remos theme
 * (light/dark, accent, background, font, radius) without remounting.
 *
 * Applied once on `<ClerkProvider>`. Per-component `appearance.elements`
 * still layer on top, so pages can keep their own layout classes.
 */
export const remosClerkAppearance = {
  variables: {
    colorPrimary: 'var(--accent-solid)',
    colorPrimaryForeground: 'var(--accent-foreground)',
    colorDanger: 'var(--danger-solid)',
    colorSuccess: 'var(--success-solid)',
    colorWarning: 'var(--warning-solid)',
    colorNeutral: 'var(--gray-12)',
    colorForeground: 'var(--text-primary)',
    colorMutedForeground: 'var(--text-secondary)',
    colorMuted: 'var(--bg-surface)',
    colorBackground: 'var(--gray-2)',
    colorInput: 'var(--input-bg)',
    colorInputForeground: 'var(--input-text)',
    colorBorder: 'var(--border-default)',
    colorRing: 'var(--border-focus)',
    colorShadow: 'var(--gray-a6)',
    colorModalBackdrop: 'var(--bg-scrim)',
    fontFamily: 'var(--font-sans)',
    fontFamilyButtons: 'var(--font-sans)',
    borderRadius: 'var(--radius)',
  },
} satisfies ClerkAppearance;
