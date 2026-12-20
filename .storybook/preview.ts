import type { Preview, ReactRenderer } from '@storybook/nextjs-vite';
import type { DecoratorFunction } from 'storybook/internal/types';
import React from 'react';
import '../src/app/globals.css';
import { ThemeProvider } from '../src/contexts/ThemeContext';
import { LIFE_DEFAULT_THEME } from '../src/lib/theme';

function ThemeWrapper({
  theme,
  children,
}: {
  theme: string;
  children: React.ReactNode;
}) {
  // Same provider the app uses. The toolbar only swaps the in-memory
  // default, so nothing is written to storage; a theme picked in a story's
  // ProfileMenu (saved to Storybook's localStorage) still takes precedence.
  return React.createElement(
    ThemeProvider,
    {
      defaultTheme: { ...LIFE_DEFAULT_THEME, mode: theme === 'dark' ? 'dark' : 'light' },
    },
    React.createElement(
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
    )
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
