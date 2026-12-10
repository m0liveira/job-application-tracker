import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { applyTheme, loadTheme, saveTheme, useTheme } from '../src/theme';

type Listener = (e: { matches: boolean }) => void;

function mockMatchMedia(initial: boolean) {
  const state = { matches: initial, listeners: new Set<Listener>() };
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return state.matches;
    },
    media: query,
    addEventListener: (_: string, l: Listener) => state.listeners.add(l),
    removeEventListener: (_: string, l: Listener) => state.listeners.delete(l),
  }));
  return {
    set(matches: boolean) {
      state.matches = matches;
      state.listeners.forEach((l) => l({ matches }));
    },
  };
}

const isDark = () => document.documentElement.classList.contains('dark');

afterEach(() => vi.unstubAllGlobals());

describe('theme', () => {
  it('defaults to system and ignores unknown values', () => {
    expect(loadTheme()).toBe('system');
    localStorage.setItem('jat.theme', 'sepia');
    expect(loadTheme()).toBe('system');
    saveTheme('dark');
    expect(localStorage.getItem('jat.theme')).toBe('dark');
    expect(loadTheme()).toBe('dark');
  });

  it('applyTheme toggles the dark class, following the OS for system', () => {
    const mq = mockMatchMedia(true);
    applyTheme('light');
    expect(isDark()).toBe(false);
    applyTheme('dark');
    expect(isDark()).toBe(true);
    mq.set(false);
    applyTheme('system');
    expect(isDark()).toBe(false);
  });

  it('useTheme follows OS changes only while the preference is system', () => {
    const mq = mockMatchMedia(false);
    const { result } = renderHook(() => useTheme());
    expect(result.current[0]).toBe('system');
    act(() => mq.set(true));
    expect(isDark()).toBe(true);
    act(() => result.current[1]('light'));
    expect(isDark()).toBe(false);
    expect(loadTheme()).toBe('light');
    act(() => mq.set(true));
    expect(isDark()).toBe(false);
  });
});
