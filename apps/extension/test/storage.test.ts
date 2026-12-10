import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWebAppUrl, setWebAppUrl } from '../src/popup/storage';

function fakeChrome() {
  const data: Record<string, unknown> = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: vi.fn(async (key: string) => (key in data ? { [key]: data[key] } : {})),
        set: vi.fn(async (items: Record<string, unknown>) => Object.assign(data, items)),
      },
    },
  });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe('web app URL storage', () => {
  it('returns null when nothing is stored', async () => {
    fakeChrome();
    expect(await getWebAppUrl()).toBeNull();
  });
  it('stores under the webAppUrl key and reads it back', async () => {
    const data = fakeChrome();
    await setWebAppUrl('https://script.google.com/macros/s/abc/exec');
    expect(data.webAppUrl).toBe('https://script.google.com/macros/s/abc/exec');
    expect(await getWebAppUrl()).toBe('https://script.google.com/macros/s/abc/exec');
  });
});
