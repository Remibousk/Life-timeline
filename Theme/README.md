# Design Tokens Integration

This directory contains the Figma design tokens for the Life Timeline application.

## Files

- `Life-Dark.tokens.json` - Dark theme design tokens from Figma
- `Summ-Light.tokens.json` - Light theme design tokens from Figma

## Usage

The tokens have been automatically imported into the application's CSS and are available as CSS variables.

### 1. Using CSS Variables Directly

You can use the tokens directly in your CSS or inline styles:

```css
/* Dark theme tokens */
background-color: var(--dark-button-brand-default);
color: var(--dark-text-default);

/* Light theme tokens */
background-color: var(--light-button-brand-default);
color: var(--light-text-default);
```

### 2. Using the Theme Hook

To manage theme switching in your components:

```tsx
'use client';

import { useTheme } from '@/hooks/useTheme';

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  return (
    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
      Current theme: {resolvedTheme}
    </button>
  );
}
```

### 3. Using Token Utilities

For accessing tokens programmatically:

```tsx
import { getToken, getTokenVariable } from '@/lib/theme-utils';

// Get the raw color value
const brandColor = getToken('button-brand-default', 'dark'); // Returns '#A55FFF'

// Get the CSS variable reference
const brandVar = getTokenVariable('button.brand.default', 'dark'); // Returns 'var(--dark-button-brand-default)'
```

### 4. Using with Tailwind CSS

You can use the tokens with Tailwind's arbitrary values:

```tsx
<div className="bg-[var(--dark-background-neutral-default)]">
  <button className="bg-[var(--dark-button-brand-default)] hover:bg-[var(--dark-button-brand-hover)]">
    Click me
  </button>
</div>
```

## Token Categories

The tokens are organized into the following categories:

- **Button** - Button states and variants (brand, subtle, neutral, danger, warning, success)
- **Text** - Text colors for different states and purposes
- **Background** - Background colors including overlays, states, and accent colors
- **Border** - Border colors for various states
- **Elevation** - Elevation levels for layered UI elements
- **Icon** - Icon colors matching text hierarchy
- **Special** - Special purpose colors (tooltips, etc.)

## Updating Tokens

When you update the Figma tokens:

1. Export the new token files from Figma and replace the JSON files in this directory
2. Make sure the files have execute permissions: `chmod +x Theme/*.json`
3. Run the generation script: `npm run generate-theme`
4. The updated CSS variables will be automatically generated in `src/app/globals.css`

## Theme Modes

The application supports three theme modes:

- `light` - Force light theme
- `dark` - Force dark theme
- `system` - Follow the system preference (default)

The theme preference is saved in localStorage and persists across sessions.

## Example Component

Here's a complete example of a component using the design tokens:

```tsx
'use client';

import { useTheme } from '@/hooks/useTheme';

export function BrandButton({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  
  return (
    <button
      className="px-4 py-2 rounded transition-colors"
      style={{
        backgroundColor: `var(--${resolvedTheme}-button-brand-default)`,
        color: `var(--${resolvedTheme}-button-brand-text)`,
      }}
    >
      {children}
    </button>
  );
}
```

## Available Token Paths

All tokens follow a hierarchical naming structure. Common patterns:

- `button-{variant}-{state}` (e.g., `button-brand-default`, `button-danger-hover`)
- `text-{purpose}` (e.g., `text-default`, `text-brand`, `text-disabled`)
- `background-{variant}-{state}` (e.g., `background-neutral-default`)
- `border-{variant}` (e.g., `border-neutral-default`)
- `elevation-{level}` (e.g., `elevation-medium`)
- `icon-{purpose}` (e.g., `icon-default`, `icon-brand`)

For a complete list of available tokens, check `src/lib/theme-utils.ts`.
