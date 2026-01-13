import { writeFileSync } from 'fs';
import { join } from 'path';
import { darkThemeTokens, lightThemeTokens } from '../src/lib/tokens';

// Convert token names to CSS variable format
function tokensToCSSVars(tokens: Record<string, string>, themePrefix: string): string {
  return Object.entries(tokens)
    .map(([key, value]) => {
      // Convert key to kebab-case CSS variable name
      const cssVarName = `--${themePrefix}-${key.replace(/_/g, '-')}`;
      return `  ${cssVarName}: ${value};`;
    })
    .join('\n');
}

// Generate the complete CSS content
const cssContent = `@import "tailwindcss";

@theme {
  /* Original bone color palette */
  --color-bone-50: #fcfbf9;
  --color-bone-100: #f7f5f0;
  --color-bone-200: #efeadd;
  --color-bone-300: #e5dcc6;
  --color-bone-400: #d7c6a5;
  --color-bone-500: #c8ae86;
  --color-bone-600: #ba956a;
  --color-bone-700: #9b7a54;
  --color-bone-800: #7f6446;
  --color-bone-900: #67513b;
  --color-bone-950: #372b1f;

  /* Figma Design Tokens - Light Theme */
${tokensToCSSVars(lightThemeTokens, 'light')}

  /* Figma Design Tokens - Dark Theme */
${tokensToCSSVars(darkThemeTokens, 'dark')}

  /* Default theme variables */
  --color-background: var(--color-bone-50);
  --color-foreground: var(--color-bone-950);

  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  :root {
    --color-background: var(--dark-background-neutral-lowest-default);
    --color-foreground: var(--dark-text-default);
  }
}

/* Light mode explicit */
:root[data-theme="light"] {
  --color-background: var(--light-background-neutral-lowest-default);
  --color-foreground: var(--light-text-default);
}

/* Dark mode explicit */
:root[data-theme="dark"] {
  --color-background: var(--dark-background-neutral-lowest-default);
  --color-foreground: var(--dark-text-default);
}

body {
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--font-sans), Arial, Helvetica, sans-serif;
}
`;

// Write the generated CSS to globals.css
const outputPath = join(__dirname, '../src/app/globals.css');
writeFileSync(outputPath, cssContent, 'utf-8');

console.log('✅ Theme CSS generated successfully!');
console.log(`📝 Written to: ${outputPath}`);
console.log(`🎨 Dark theme tokens: ${Object.keys(darkThemeTokens).length}`);
console.log(`☀️  Light theme tokens: ${Object.keys(lightThemeTokens).length}`);
