import type { Preview, ReactRenderer } from '@storybook/nextjs-vite';
import type { DecoratorFunction } from 'storybook/internal/types';
import React, { useEffect } from 'react';
import { applyThemeCssVars } from '@remos/ui/theme/script';
import '../src/app/globals.css';
import { LIFE_DEFAULT_THEME } from '../src/lib/theme';

function ThemeWrapper({
  theme,
  children,
}: {
  theme: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    // Same engine the app uses: Remos writes `.dark`, data attributes and
    // every CSS variable that remos-bridge.css maps onto `--theme-*`.
    applyThemeCssVars(
      document.documentElement,
      { ...LIFE_DEFAULT_THEME, mode: theme === 'dark' ? 'dark' : 'light' }
    );
  }, [theme]);

  return React.createElement(
    'div',
    {
      style: {
        padding: '2rem',
        backgroundColor: 'var(--theme-elevation-default)',
        minHeight: '100vh',
        transition: 'background-color 0.2s ease',
      },
    },
    children
  );
}

// Theme decorator that sets the theme on the document root
const withTheme: DecoratorFunction<ReactRenderer> = (Story, context) => {
  const theme = context.globals.theme || 'light';

  return React.createElement(
    ThemeWrapper,
    { theme },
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
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo',
    },
    backgrounds: {
      disable: true, // We use the theme system instead
    },
  },
  globalTypes: {
    theme: {
      description: 'Global theme for components',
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
