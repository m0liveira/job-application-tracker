import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, useSettings } from '../src/settings';

const URL_OK = 'https://script.google.com/macros/s/abc/exec';

describe('settings', () => {
  it('returns the defaults on empty storage', () => {
    expect(loadSettings()).toEqual({ webAppUrl: null, ghostedAfterDays: 21 });
    expect(DEFAULT_SETTINGS).toEqual({ webAppUrl: null, ghostedAfterDays: 21 });
  });

  it('returns the defaults on corrupt JSON', () => {
    localStorage.setItem('jat.settings', '{broken');
    expect(loadSettings()).toEqual({ webAppUrl: null, ghostedAfterDays: 21 });
  });

  it('round-trips with saveSettings', () => {
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 30 });
    expect(JSON.parse(localStorage.getItem('jat.settings')!)).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 30 });
    expect(loadSettings()).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 30 });
  });

  it.each([0, -3, 2.5, '30', null, Number.NaN])('falls back to the default for ghostedAfterDays = %s', (days) => {
    localStorage.setItem('jat.settings', JSON.stringify({ webAppUrl: URL_OK, ghostedAfterDays: days }));
    expect(loadSettings()).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 21 });
  });

  it('drops a stored URL that is not a web app address', () => {
    localStorage.setItem('jat.settings', JSON.stringify({ webAppUrl: 42, ghostedAfterDays: 10 }));
    expect(loadSettings()).toEqual({ webAppUrl: null, ghostedAfterDays: 10 });
  });

  it('useSettings saves and re-renders', () => {
    const { result } = renderHook(() => useSettings());
    expect(result.current[0]).toEqual(DEFAULT_SETTINGS);
    act(() => result.current[1]({ webAppUrl: URL_OK, ghostedAfterDays: 14 }));
    expect(result.current[0]).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 14 });
    expect(loadSettings()).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 14 });
  });

  it('useSettings follows changes made in another tab', () => {
    const { result } = renderHook(() => useSettings());
    act(() => {
      localStorage.setItem('jat.settings', JSON.stringify({ webAppUrl: URL_OK, ghostedAfterDays: 9 }));
      window.dispatchEvent(new StorageEvent('storage', { key: 'jat.settings' }));
    });
    expect(result.current[0]).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 9 });
  });
});
