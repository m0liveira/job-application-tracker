import { describe, expect, it, vi } from 'vitest';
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

  it('keeps saved settings in memory when storage is blocked', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    try {
      expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
      saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 12 });
      expect(loadSettings()).toEqual({ webAppUrl: URL_OK, ghostedAfterDays: 12 });
    } finally {
      setItem.mockRestore();
      getItem.mockRestore();
    }
    // Once storage works again, a successful write takes over from the in-memory value.
    saveSettings({ webAppUrl: null, ghostedAfterDays: 21 });
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps the new value in memory when a write fails but reads still work (quota)', () => {
    saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 30 });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    try {
      saveSettings({ webAppUrl: URL_OK, ghostedAfterDays: 7 });
      expect(loadSettings().ghostedAfterDays).toBe(7);
    } finally {
      setItem.mockRestore();
    }
    saveSettings({ webAppUrl: null, ghostedAfterDays: 21 });
  });
});
