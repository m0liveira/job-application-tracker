import { useEffect } from 'react';
import { createLocalStore } from './localStore';

// index.html has an inline copy of loadTheme + applyTheme that runs before first paint.
// Keep the two in sync.

export type ThemePref = 'light' | 'dark' | 'system';

export const THEME_KEY = 'jat.theme';
export const THEME_PREFS: readonly ThemePref[] = ['light', 'dark', 'system'];
const DARK_QUERY = '(prefers-color-scheme: dark)';

const store = createLocalStore<ThemePref>(
  THEME_KEY,
  (raw) => (raw === 'light' || raw === 'dark' ? raw : 'system'),
  (pref) => pref,
);

export const loadTheme = (): ThemePref => store.get();
export const saveTheme = (pref: ThemePref): void => store.set(pref);

function systemIsDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

export function applyTheme(pref: ThemePref): void {
  const dark = pref === 'dark' || (pref === 'system' && systemIsDark());
  document.documentElement.classList.toggle('dark', dark);
}

/** The stored preference and a setter. Applies it, and follows the OS while it is `system`. */
export function useTheme(): [ThemePref, (pref: ThemePref) => void] {
  const [pref, setPref] = store.use();

  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(DARK_QUERY);
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  return [pref, setPref];
}
