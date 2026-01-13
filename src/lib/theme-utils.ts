import { darkThemeTokens, lightThemeTokens } from './tokens';

/**
 * Get a specific token value from the current theme
 * Usage: getToken('button-brand-default', 'dark')
 */
export function getToken(
  tokenPath: string,
  theme: 'light' | 'dark' = 'light'
): string | undefined {
  const tokens = theme === 'dark' ? darkThemeTokens : lightThemeTokens;
  return tokens[tokenPath.toLowerCase()];
}

/**
 * Generate Tailwind class for a token
 * Usage: getTokenClass('background.neutral.default') returns the CSS variable name
 */
export function getTokenVariable(tokenPath: string, theme: 'light' | 'dark' = 'light'): string {
  const prefix = theme === 'dark' ? 'dark' : 'light';
  const kebabPath = tokenPath.toLowerCase().replace(/\./g, '-');
  return `var(--${prefix}-${kebabPath})`;
}

/**
 * Available token categories for easy reference
 */
export const tokenCategories = {
  button: [
    'button-disabled',
    'button-brand-default',
    'button-brand-hover',
    'button-brand-pressed',
    'button-brand-text',
    'button-subtle-default',
    'button-subtle-hover',
    'button-subtle-pressed',
    'button-subtle-border',
    'button-neutral-default',
    'button-neutral-hover',
    'button-neutral-pressed',
    'button-danger-default',
    'button-danger-hover',
    'button-danger-pressed',
    'button-warning-default',
    'button-warning-hover',
    'button-warning-pressed',
    'button-success-default',
    'button-success-hover',
    'button-success-pressed',
  ],
  text: [
    'text-white',
    'text-inverse',
    'text-danger',
    'text-warning',
    'text-success',
    'text-brand',
    'text-disabled',
    'text-low',
    'text-default',
    'text-high',
  ],
  background: [
    'background-overlay',
    'background-disabled',
    'background-neutral-default',
    'background-neutral-hover',
    'background-neutral-pressed',
    'background-neutral-lowest-default',
    'background-neutral-lowest-hover',
    'background-neutral-lowest-pressed',
    'background-danger-default',
    'background-danger-hover',
    'background-danger-pressed',
    'background-warning-default',
    'background-warning-hover',
    'background-warning-pressed',
    'background-success-default',
    'background-success-hover',
    'background-success-pressed',
    'background-brand-default',
    'background-brand-hover',
    'background-brand-pressed',
    'background-input-default',
    'background-input-hover',
    'background-input-pressed',
  ],
  border: [
    'border-brand',
    'border-danger',
    'border-warning',
    'border-success',
    'border-disabled',
    'border-color',
    'border-neutral-default',
    'border-neutral-low',
    'border-neutral-medium',
    'border-neutral-high',
    'border-neutral-highest',
  ],
  elevation: [
    'elevation-default',
    'elevation-low',
    'elevation-medium',
    'elevation-high',
    'elevation-highest',
  ],
  icon: [
    'icon-white',
    'icon-inverse',
    'icon-danger',
    'icon-warning',
    'icon-success',
    'icon-brand',
    'icon-disabled',
    'icon-low',
    'icon-default',
    'icon-high',
  ],
} as const;

export type TokenCategory = keyof typeof tokenCategories;
