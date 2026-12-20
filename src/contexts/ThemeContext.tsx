'use client';

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import {
  applyThemeCssVars,
  DEFAULT_THEME_SETTINGS,
  parseStoredTheme,
  setTheme as setRemosTheme,
  THEME_STORAGE_KEY,
  useSettings,
  type ThemeAppearance,
  type ThemeSettings,
} from '@remos/ui/theme';
import { LIFE_DEFAULT_THEME } from '@/lib/theme';

/**
 * LifeTimeline's binding to the Remos UI theme engine.
 *
 * The Remos store (`@remos/ui/theme`) is the single source of truth: it owns
 * persistence, cross-tab sync and every CSS variable. The theme controls in
 * ProfileMenu (`useThemeSwitcherControls`) read and write the same store.
 *
 * Why not render Remos's own `<ThemeProvider>`? In the current remos-ui
 * branch it (a) hydrates with Remos's built-in default before reading
 * storage and (b) resolves "system" to dark on its first effect. On a
 * light-mode OS that paints two dark frames on every load. This provider
 * does the same two jobs (hydrate the store, sync <html>) but reads
 * `matchMedia` at effect time and skips the pre-hydration pass. Swap back
 * to `<ThemeProvider>` from `@remos/ui/theme` once that's fixed upstream.
 */

const DARK_QUERY = '(prefers-color-scheme: dark)';

function readStoredTheme(): ThemeSettings | null {
  try {
    return parseStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

function getSystemAppearance(): ThemeAppearance {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DARK_QUERY).matches
    ? 'dark'
    : 'light';
}

function subscribeToSystemAppearance(onChange: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function useSystemAppearance(): ThemeAppearance {
  return useSyncExternalStore(
    subscribeToSystemAppearance,
    getSystemAppearance,
    (): ThemeAppearance => 'light'
  );
}

function ThemeRootSync() {
  const { theme } = useSettings();

  useEffect(() => {
    // Until hydrated, the Remos store returns its built-in default object
    // (imported from the same `@remos/ui/theme` bundle, so identity holds).
    // Load the persisted (or seeded) theme instead of applying that default:
    // the blocking script already painted the right theme. `setTheme` also
    // refreshes Remos's CSS-var cache so the next load takes the fast path.
    // Comparing by identity (not a ref) keeps StrictMode's effect replay and
    // a cross-tab "storage cleared" reset on the LifeTimeline default.
    if (theme === DEFAULT_THEME_SETTINGS) {
      setRemosTheme(readStoredTheme() ?? LIFE_DEFAULT_THEME);
      return;
    }

    const root = document.documentElement;
    if (theme.mode !== 'system') {
      applyThemeCssVars(root, theme, theme.mode);
      return;
    }
    const query = window.matchMedia(DARK_QUERY);
    const apply = () => applyThemeCssVars(root, theme, query.matches ? 'dark' : 'light');
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);

  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <ThemeRootSync />
      {children}
    </>
  );
}

type Theme = ThemeSettings['mode'];

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ThemeAppearance;
  setTheme: (theme: Theme) => void;
}

/**
 * LifeTimeline's original `useTheme()` signature, now backed by the Remos
 * store. Setting the mode keeps the rest of the Remos theme (preset,
 * accent, background, font, radius) intact.
 */
export function useTheme(): ThemeContextType {
  const { theme } = useSettings();
  const systemAppearance = useSystemAppearance();

  const setMode = useCallback(
    (mode: Theme) => setRemosTheme({ ...theme, mode }),
    [theme]
  );

  return {
    theme: theme.mode,
    resolvedTheme: theme.mode === 'system' ? systemAppearance : theme.mode,
    setTheme: setMode,
  };
}
