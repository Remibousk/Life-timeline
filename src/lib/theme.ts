/**
 * LifeTimeline's Remos UI theme defaults.
 *
 * Server-safe (imports only `@remos/ui/theme/script`), so `app/layout.tsx`
 * can use it to build the blocking pre-paint script.
 *
 * Default look: follow the OS appearance. Light renders the Morning Press
 * preset (Paper neutrals + Coral accent); dark renders its paired Forest
 * neutrals with the same Coral accent.
 */
import {
  getThemeLookPreset,
  isThemeSettings,
  THEME_STORAGE_KEY,
  type ThemeSettings,
} from '@remos/ui/theme/script';

const MORNING_PRESS = getThemeLookPreset('morning-press').settings;

export const LIFE_DEFAULT_THEME: ThemeSettings = {
  ...MORNING_PRESS,
  mode: 'system',
  neutral: { lightPaletteId: 'paper', darkPaletteId: 'forest' },
};

/** Pre-Remos LifeTimeline storage key that held `'light' | 'dark' | 'system'`. */
export const LEGACY_THEME_STORAGE_KEY = 'theme';

/**
 * Blocking script that must run before `getThemeInitScript()`.
 *
 * Remos's `ThemeProvider` falls back to its own built-in default (Morning
 * Press in fixed light mode) when nothing is stored. Seeding LifeTimeline's
 * default into storage first makes the pre-paint script, the provider and the
 * theme controls agree on "System" from the very first paint.
 */
export function getThemeSeedScript(): string {
  if (!isThemeSettings(LIFE_DEFAULT_THEME)) {
    throw new Error('LIFE_DEFAULT_THEME is not a valid Remos theme');
  }
  const config = JSON.stringify({
    key: THEME_STORAGE_KEY,
    legacyKey: LEGACY_THEME_STORAGE_KEY,
    theme: LIFE_DEFAULT_THEME,
  }).replace(/</g, '\\u003c');

  return `(function(){try{var c=${config};var s=window.localStorage;if(s.getItem(c.key))return;var t=c.theme;var l=s.getItem(c.legacyKey);if(l==='light'||l==='dark'||l==='system'){t.mode=l;}s.setItem(c.key,JSON.stringify(t));}catch(e){}})();`;
}
