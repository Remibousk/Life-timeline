import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getThemeInitScript,
  getThemeLookPreset,
  isThemeSettings,
  matchThemeLookPreset,
  parseStoredTheme,
  resolveThemeCssVars,
  THEME_STORAGE_KEY,
} from '@remos/ui/theme/script';

import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { getLegacyThemeMigrationScript, LEGACY_THEME_STORAGE_KEY, LIFE_DEFAULT_THEME } from './theme';

function fakeStorage(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    store,
    writes,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes.push(key);
        store.set(key, value);
      },
      removeItem: (key: string) => {
        writes.push(`-${key}`);
        store.delete(key);
      },
    },
  };
}

function runMigration(initial: Record<string, string>) {
  const storage = fakeStorage(initial);
  new Function('window', getLegacyThemeMigrationScript())({ localStorage: storage.localStorage });
  return storage;
}

/** Runs the real head scripts against a fake <html> for a given OS appearance. */
function runHeadScripts(initial: Record<string, string>, osDark: boolean) {
  const storage = fakeStorage(initial);
  const classes = new Set<string>();
  const vars = new Map<string, string>();
  const el = {
    dataset: {} as Record<string, string>,
    style: { colorScheme: '', setProperty: (k: string, v: string) => vars.set(k, v) },
    classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) },
  };
  const window = {
    localStorage: storage.localStorage,
    matchMedia: (q: string) => ({ matches: q.includes('dark') && osDark }),
  };
  const script =
    getLegacyThemeMigrationScript() + getThemeInitScript({ defaultTheme: LIFE_DEFAULT_THEME });
  new Function('window', 'document', script)(window, { documentElement: el });
  return { ...storage, el, classes, vars };
}

describe('LIFE_DEFAULT_THEME', () => {
  it('follows the OS with Morning Press (Paper + Coral) light and Forest dark', () => {
    expect(isThemeSettings(LIFE_DEFAULT_THEME)).toBe(true);
    expect(LIFE_DEFAULT_THEME).toMatchObject({
      mode: 'system',
      accent: { mode: 'preset', presetId: 'coral' },
      neutral: { lightPaletteId: 'paper', darkPaletteId: 'forest' },
    });
  });

  it('matches the paired morning-press-forest preset so the picker does not show Custom', () => {
    expect(matchThemeLookPreset(LIFE_DEFAULT_THEME)?.id).toBe('morning-press-forest');
  });

  it('equals the default PR #9 seeded into storage, so seeded users see no change', () => {
    const seeded = JSON.stringify({
      ...getThemeLookPreset('morning-press').settings,
      mode: 'system',
      neutral: { lightPaletteId: 'paper', darkPaletteId: 'forest' },
    });
    expect(parseStoredTheme(seeded, LIFE_DEFAULT_THEME)).toEqual(LIFE_DEFAULT_THEME);
  });

  it('resolves different surfaces for light and dark', () => {
    const light = resolveThemeCssVars(LIFE_DEFAULT_THEME, 'light');
    const dark = resolveThemeCssVars(LIFE_DEFAULT_THEME, 'dark');
    expect(light['--gray-1']).not.toBe(dark['--gray-1']);
  });
});

describe('pre-paint head scripts', () => {
  it.each([
    [false, 'light'],
    [true, 'dark'],
  ])('first visit, OS dark=%s: paints %s and writes nothing', (osDark, appearance) => {
    const { writes, el, classes, vars } = runHeadScripts({}, osDark);
    expect(writes).toEqual([]);
    expect(el.dataset).toEqual({ themeMode: 'system', themeAppearance: appearance });
    expect(el.style.colorScheme).toBe(appearance);
    expect(classes.has('dark')).toBe(osDark);
    const expected = resolveThemeCssVars(LIFE_DEFAULT_THEME, appearance as 'light' | 'dark');
    expect(vars.get('--gray-1')).toBe(expected['--gray-1']);
  });

  it('honours a mode carried over from the pre-Remos menu', () => {
    const { el, classes, vars } = runHeadScripts({ [LEGACY_THEME_STORAGE_KEY]: 'dark' }, false);
    expect(el.dataset.themeAppearance).toBe('dark');
    expect(classes.has('dark')).toBe(true);
    const expected = resolveThemeCssVars({ ...LIFE_DEFAULT_THEME, mode: 'dark' }, 'dark');
    expect(vars.get('--gray-1')).toBe(expected['--gray-1']);
  });
});

describe('getLegacyThemeMigrationScript', () => {
  it('does nothing for visitors without a legacy choice', () => {
    expect(runMigration({}).writes).toEqual([]);
  });

  it('carries over an explicit Light/Dark choice as a partial theme', () => {
    const { store } = runMigration({ [LEGACY_THEME_STORAGE_KEY]: 'dark' });
    expect(store.has(LEGACY_THEME_STORAGE_KEY)).toBe(false);
    expect(parseStoredTheme(store.get(THEME_STORAGE_KEY)!, LIFE_DEFAULT_THEME)).toEqual({
      ...LIFE_DEFAULT_THEME,
      mode: 'dark',
    });
  });

  it.each(['system', 'sepia'])('drops legacy %s without storing a theme', (legacy) => {
    const { store } = runMigration({ [LEGACY_THEME_STORAGE_KEY]: legacy });
    expect(store.has(LEGACY_THEME_STORAGE_KEY)).toBe(false);
    expect(store.has(THEME_STORAGE_KEY)).toBe(false);
  });

  it('never overwrites a theme the user already saved', () => {
    const saved = JSON.stringify({ ...LIFE_DEFAULT_THEME, mode: 'light' });
    const { store } = runMigration({
      [THEME_STORAGE_KEY]: saved,
      [LEGACY_THEME_STORAGE_KEY]: 'dark',
    });
    expect(store.get(THEME_STORAGE_KEY)).toBe(saved);
  });

  it('survives storage access errors', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() =>
      new Function('window', getLegacyThemeMigrationScript())({ localStorage: throwing })
    ).not.toThrow();
  });
});

describe('ThemeProvider / useTheme', () => {
  it('keeps the { theme, resolvedTheme, setTheme } shape, seeded from LIFE_DEFAULT_THEME', () => {
    function Probe() {
      const { theme, resolvedTheme, setTheme } = useTheme();
      return createElement('span', {
        'data-theme': theme,
        'data-resolved': resolvedTheme,
        'data-has-setter': String(typeof setTheme === 'function'),
      });
    }
    const html = renderToString(createElement(ThemeProvider, null, createElement(Probe)));
    expect(html).toContain('data-theme="system"');
    expect(html).toContain('data-resolved="light"');
    expect(html).toContain('data-has-setter="true"');
  });
});
