# Design Tokens Quick Reference

## 🎨 Most Common Tokens

### Buttons

| Token | Light | Dark | Use Case |
|-------|-------|------|----------|
| `--{theme}-button-brand-default` | #A55FFF | #A55FFF | Primary brand buttons |
| `--{theme}-button-brand-hover` | #B57EFF | #B57EFF | Brand button hover state |
| `--{theme}-button-brand-text` | #080706 | #FFFEF8 | Text on brand buttons |
| `--{theme}-button-danger-default` | #BD3418 | #FB866F | Destructive actions |
| `--{theme}-button-success-default` | #3D672E | #82BD6C | Positive actions |
| `--{theme}-button-subtle-default` | #FCFBF3 | #12110F | Secondary buttons |

### Text

| Token | Light | Dark | Use Case |
|-------|-------|------|----------|
| `--{theme}-text-high` | #080706 | #FDFCF6 | Headings, important text |
| `--{theme}-text-default` | #2F2B24 | #F1F0E2 | Body text |
| `--{theme}-text-low` | #645C4F | #8A8275 | Secondary text |
| `--{theme}-text-disabled` | #8A8275 | #595146 | Disabled text |
| `--{theme}-text-brand` | #842BF2 | #D1B0FF | Links, brand text |
| `--{theme}-text-danger` | #9C2F18 | #FEB2A3 | Error messages |
| `--{theme}-text-success` | #335328 | #AED79E | Success messages |

### Backgrounds

| Token | Light | Dark | Use Case |
|-------|-------|------|----------|
| `--{theme}-background-neutral-lowest-default` | #FFFEF8 | #080706 | Page background |
| `--{theme}-background-neutral-default` | #F9F8EE | #191613 | Cards, containers |
| `--{theme}-background-neutral-hover` | #F1F0E2 | #201D19 | Interactive elements hover |
| `--{theme}-background-brand-default` | #F2E7FF | #340268 | Brand highlights |
| `--{theme}-background-overlay` | #000000 | rgba(...) | Modals, overlays |

### Borders

| Token | Light | Dark | Use Case |
|-------|-------|------|----------|
| `--{theme}-border-neutral-default` | #E1DFCF | #2F2B24 | Default borders |
| `--{theme}-border-neutral-low` | #F9F8EE | #191613 | Subtle dividers |
| `--{theme}-border-brand` | #842BF2 | #B57EFF | Focused inputs |
| `--{theme}-border-danger` | #BD3418 | #F35B3C | Error states |

## 📝 Usage Patterns

### Pattern 1: Dynamic Theme-Aware Component

```tsx
'use client';

import { useTheme } from '@/hooks/useTheme';

export function Card({ children }) {
  const { resolvedTheme } = useTheme();
  
  return (
    <div style={{
      backgroundColor: `var(--${resolvedTheme}-background-neutral-default)`,
      color: `var(--${resolvedTheme}-text-default)`,
      border: `1px solid var(--${resolvedTheme}-border-neutral-low)`,
      borderRadius: '0.5rem',
      padding: '1rem'
    }}>
      {children}
    </div>
  );
}
```

### Pattern 2: Tailwind with Arbitrary Values

```tsx
<button className="
  bg-[var(--light-button-brand-default)] 
  hover:bg-[var(--light-button-brand-hover)]
  dark:bg-[var(--dark-button-brand-default)]
  dark:hover:bg-[var(--dark-button-brand-hover)]
  text-[var(--light-button-brand-text)]
  dark:text-[var(--dark-button-brand-text)]
  px-4 py-2 rounded-lg transition-colors
">
  Click Me
</button>
```

### Pattern 3: CSS Classes

```css
.my-button {
  background-color: var(--light-button-brand-default);
  color: var(--light-button-brand-text);
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  transition: background-color 0.2s;
}

.my-button:hover {
  background-color: var(--light-button-brand-hover);
}

@media (prefers-color-scheme: dark) {
  .my-button {
    background-color: var(--dark-button-brand-default);
    color: var(--dark-button-brand-text);
  }
  
  .my-button:hover {
    background-color: var(--dark-button-brand-hover);
  }
}

/* Or with data-theme attribute */
[data-theme="dark"] .my-button {
  background-color: var(--dark-button-brand-default);
  color: var(--dark-button-brand-text);
}
```

### Pattern 4: Programmatic Access

```tsx
import { getToken, getTokenVariable } from '@/lib/theme-utils';

// Get raw hex value
const brandColor = getToken('button-brand-default', 'dark'); // '#A55FFF'

// Get CSS variable reference
const brandVar = getTokenVariable('button.brand.default', 'dark'); // 'var(--dark-button-brand-default)'

// Use in styles
const styles = {
  backgroundColor: brandColor,
  // or
  backgroundColor: brandVar
};
```

## 🎯 Common Combinations

### Primary Button
```tsx
background: var(--{theme}-button-brand-default)
color: var(--{theme}-button-brand-text)
hover: var(--{theme}-button-brand-hover)
```

### Secondary Button
```tsx
background: var(--{theme}-button-subtle-default)
color: var(--{theme}-text-default)
border: 1px solid var(--{theme}-button-subtle-border)
```

### Danger Button
```tsx
background: var(--{theme}-button-danger-default)
color: var(--{theme}-text-white)
hover: var(--{theme}-button-danger-hover)
```

### Card Component
```tsx
background: var(--{theme}-background-neutral-default)
color: var(--{theme}-text-default)
border: 1px solid var(--{theme}-border-neutral-low)
```

### Alert Banner (Success)
```tsx
background: var(--{theme}-background-success-default)
color: var(--{theme}-text-success)
border: 1px solid var(--{theme}-border-success)
```

### Alert Banner (Error)
```tsx
background: var(--{theme}-background-danger-default)
color: var(--{theme}-text-danger)
border: 1px solid var(--{theme}-border-danger)
```

## 🚀 Quick Start

### 1. Add Theme Toggle to Your App

```tsx
// app/layout.tsx or components/Header.tsx
'use client';

import { useTheme } from '@/hooks/useTheme';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  
  return (
    <button onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
      {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
    </button>
  );
}
```

### 2. Use in Your Components

```tsx
'use client';

import { useTheme } from '@/hooks/useTheme';

export function MyComponent() {
  const { resolvedTheme } = useTheme();
  
  return (
    <div style={{
      backgroundColor: `var(--${resolvedTheme}-background-neutral-default)`,
      color: `var(--${resolvedTheme}-text-default)`,
      padding: '2rem'
    }}>
      <h1 style={{ color: `var(--${resolvedTheme}-text-high)` }}>
        Hello World
      </h1>
      <button style={{
        backgroundColor: `var(--${resolvedTheme}-button-brand-default)`,
        color: `var(--${resolvedTheme}-button-brand-text)`,
        padding: '0.5rem 1rem',
        borderRadius: '0.5rem',
        border: 'none'
      }}>
        Click Me
      </button>
    </div>
  );
}
```

## 📚 Reference

- Full documentation: `Theme/README.md`
- Token utilities: `src/lib/theme-utils.ts`
- Example component: `src/components/ThemeExample.tsx`
- Complete summary: `TOKENS_SUMMARY.md`

## 💡 Tips

1. Replace `{theme}` with either `light` or `dark` depending on your theme
2. Use `resolvedTheme` from `useTheme()` hook for dynamic theming
3. Prefer CSS variables over hardcoded colors for maintainability
4. Test your components in both light and dark modes
5. Use the example component to preview all available tokens
