import type { Preview, ReactRenderer } from '@storybook/nextjs-vite';
import type { DecoratorFunction } from 'storybook/internal/types';
import React, { useEffect } from 'react';
import { TooltipProvider } from '@remos/ui';
import { setTheme as setRemosTheme } from '@remos/ui/theme';
import { applyThemeCssVars } from '@remos/ui/theme/script';
import '../src/app/globals.css';
import { LIFE_DEFAULT_THEME } from '../src/lib/theme';

function ThemeWrapper({
  theme,
  isFullscreen,
  children,
}: {
  theme: string;
  isFullscreen: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const mode = theme === 'dark' ? 'dark' : 'light';
    const nextTheme = { ...LIFE_DEFAULT_THEME, mode } as const;
    setRemosTheme(nextTheme);
    applyThemeCssVars(document.documentElement, nextTheme, mode);
  }, [theme]);

  return React.createElement(
    TooltipProvider,
    { delayDuration: 200 },
    React.createElement(
      'div',
      {
        style: {
          padding: isFullscreen ? 0 : '2rem',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          minHeight: '100vh',
          transition: 'background-color 0.2s ease',
        },
      },
      children
    )
  );
}

const withTheme: DecoratorFunction<ReactRenderer> = (Story, context) => {
  const theme = context.globals.theme || 'light';
  const isFullscreen = context.parameters?.layout === 'fullscreen';

  return React.createElement(
    ThemeWrapper,
    { theme, isFullscreen },
    React.createElement(Story)
  );
};

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'todo',
    },
    backgrounds: {
      disable: true, // We use the Remos theme toolbar instead
    },
  },
  globalTypes: {
    theme: {
      description: 'Global Remos theme mode for components',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: [
          { value: 'light', icon: 'sun', title: 'Light' },
          { value: 'dark', icon: 'moon', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  decorators: [withTheme],
};

export default preview;
