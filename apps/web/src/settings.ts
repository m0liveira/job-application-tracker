import { isWebAppUrl } from '@jat/shared';
import { createLocalStore } from './localStore';

export interface Settings {
  webAppUrl: string | null;
  ghostedAfterDays: number;
}

export const SETTINGS_KEY = 'jat.settings';
export const DEFAULT_SETTINGS: Settings = Object.freeze({ webAppUrl: null, ghostedAfterDays: 21 });

export function isValidGhostedDays(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function parse(raw: string | null): Settings {
  if (raw === null) return DEFAULT_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
  const { webAppUrl, ghostedAfterDays } = data as Record<string, unknown>;
  return {
    webAppUrl: typeof webAppUrl === 'string' && isWebAppUrl(webAppUrl) ? webAppUrl : null,
    ghostedAfterDays: isValidGhostedDays(ghostedAfterDays) ? ghostedAfterDays : DEFAULT_SETTINGS.ghostedAfterDays,
  };
}

const store = createLocalStore<Settings>(SETTINGS_KEY, parse, (s) =>
  JSON.stringify({ webAppUrl: s.webAppUrl, ghostedAfterDays: s.ghostedAfterDays }),
);

export const loadSettings = (): Settings => store.get();
export const saveSettings = (s: Settings): void => store.set(s);
/** Current settings plus a setter; re-renders when they change in this tab or another one. */
export const useSettings = (): [Settings, (s: Settings) => void] => store.use();
