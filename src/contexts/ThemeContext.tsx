'use client';

import { createContext, useCallback, useContext, type ReactNode } from 'react';
import {
  ThemeProvider as RemosThemeProvider,
  useTheme as useRemosTheme,
  type ThemeAppearance,
  type ThemeSettings,
  type ThemeSettingsInput,
} from '@remos/ui/theme';
import { LIFE_DEFAULT_THEME } from '@/lib/theme';

/**
 * LifeTimeline's binding to the Remos UI theme engine.
 *
 * Remos's `<ThemeProvider>` owns the store, persistence, cross-tab sync and
 * every CSS variable on `<html>`. `defaultTheme` is held in memory only;
 * nothing is written to localStorage until the user changes the theme.
 * The theme controls in ProfileMenu (`useThemeSwitcherControls`) read and
 * write the same store.
 */

// Remos keeps one global store, so the outermost provider decides the
// default. Nested providers (e.g. in stories) render their children as-is.
const ProviderMounted = createContext(false);

export function ThemeProvider({
  children,
  defaultTheme = LIFE_DEFAULT_THEME,
}: {
  children: ReactNode;
  defaultTheme?: ThemeSettingsInput;
}) {
  if (useContext(ProviderMounted)) return <>{children}</>;
  return (
    <ProviderMounted.Provider value>
      <RemosThemeProvider defaultTheme={defaultTheme}>{children}</RemosThemeProvider>
    </ProviderMounted.Provider>
  );
}

type Theme = ThemeSettings['mode'];

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ThemeAppearance;
  setTheme: (theme: Theme) => void;
}

/**
 * LifeTimeline's original `useTheme()` signature, as a thin adapter over
 * Remos's `useTheme()`. Setting the mode keeps the rest of the Remos theme
 * (preset, accent, background, font, radius) intact.
 */
export function useTheme(): ThemeContextType {
  const { theme, resolvedAppearance, setTheme } = useRemosTheme();

  const setMode = useCallback(
    (mode: Theme) => setTheme({ ...theme, mode }),
    [theme, setTheme]
  );

  return {
    theme: theme.mode,
    resolvedTheme: resolvedAppearance,
    setTheme: setMode,
  };
}
