/**
 * LifeTimeline's Remos UI theme defaults.
 *
 * Server-safe (imports only `@remos/ui/theme/script`), so `app/layout.tsx`
 * can use it to build the blocking pre-paint script.
 *
 * Default look: follow the OS appearance. Light renders the Morning Press
 * preset (Paper neutrals + Coral accent); dark renders its paired Forest
 * neutrals with the same Coral accent.
 *
 * Pass this same value to `getThemeInitScript({ defaultTheme })` and
 * `<ThemeProvider defaultTheme>`. Remos keeps it in memory and never writes
 * it to storage; localStorage only changes when the user picks a theme.
 */
import {
  getThemeLookPreset,
  THEME_STORAGE_KEY,
  type ThemeSettings,
} from '@remos/ui/theme/script';

export const LIFE_DEFAULT_THEME: ThemeSettings = {
  ...getThemeLookPreset('morning-press').settings,
  mode: 'system',
};

/** Pre-Remos LifeTimeline storage key that held `'light' | 'dark' | 'system'`. */
export const LEGACY_THEME_STORAGE_KEY = 'theme';

/**
 * Blocking script that must run before `getThemeInitScript()`.
 *
 * Carries over an explicit Light/Dark choice from the pre-Remos theme menu
 * (`localStorage.theme`). It writes only `{ mode }` before first paint; on
 * mount Remos's `ThemeHydrator` normalizes that partial into the full
 * `defaultTheme` and populates its vars cache, freezing migrated Light/Dark
 * users on that choice. Visitors without a legacy choice (or with `'system'`,
 * which is the default anyway) get no storage write at all and continue to
 * pick up future default theme changes.
 */
export function getLegacyThemeMigrationScript(): string {
  const config = JSON.stringify({
    key: THEME_STORAGE_KEY,
    legacyKey: LEGACY_THEME_STORAGE_KEY,
  }).replace(/</g, '\\u003c');

  return `(function(){try{var c=${config};var s=window.localStorage;var l=s.getItem(c.legacyKey);if(l===null)return;if((l==='light'||l==='dark')&&s.getItem(c.key)===null){s.setItem(c.key,JSON.stringify({mode:l}));}s.removeItem(c.legacyKey);}catch(e){}})();`;
}
