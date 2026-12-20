import { describe, expect, it } from 'vitest';
import {
  isThemeSettings,
  resolveThemeCssVars,
  THEME_STORAGE_KEY,
} from '@remos/ui/theme/script';

import { getThemeSeedScript, LEGACY_THEME_STORAGE_KEY, LIFE_DEFAULT_THEME } from './theme';

function runSeedScript(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial));
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  new Function('window', getThemeSeedScript())({ localStorage });
  return store;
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

  it('resolves different surfaces for light and dark', () => {
    const light = resolveThemeCssVars(LIFE_DEFAULT_THEME, 'light');
    const dark = resolveThemeCssVars(LIFE_DEFAULT_THEME, 'dark');
    expect(light['--gray-1']).not.toBe(dark['--gray-1']);
  });
});

describe('getThemeSeedScript', () => {
  it('seeds the LifeTimeline default for first-time visitors', () => {
    const store = runSeedScript({});
    expect(JSON.parse(store.get(THEME_STORAGE_KEY)!)).toEqual(LIFE_DEFAULT_THEME);
  });

  it('carries over a mode chosen in the pre-Remos theme menu', () => {
    const store = runSeedScript({ [LEGACY_THEME_STORAGE_KEY]: 'dark' });
    expect(JSON.parse(store.get(THEME_STORAGE_KEY)!)).toEqual({
      ...LIFE_DEFAULT_THEME,
      mode: 'dark',
    });
  });

  it('ignores invalid legacy values', () => {
    const store = runSeedScript({ [LEGACY_THEME_STORAGE_KEY]: 'sepia' });
    expect(JSON.parse(store.get(THEME_STORAGE_KEY)!).mode).toBe('system');
  });

  it('never overwrites a theme the user already saved', () => {
    const saved = JSON.stringify({ ...LIFE_DEFAULT_THEME, mode: 'light' });
    const store = runSeedScript({ [THEME_STORAGE_KEY]: saved });
    expect(store.get(THEME_STORAGE_KEY)).toBe(saved);
  });

  it('survives storage access errors', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() =>
      new Function('window', getThemeSeedScript())({ localStorage: throwing })
    ).not.toThrow();
  });
});
