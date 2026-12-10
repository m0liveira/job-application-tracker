const KEY = 'webAppUrl';

export async function getWebAppUrl(): Promise<string | null> {
  const items = await chrome.storage.local.get(KEY);
  const value: unknown = items[KEY];
  return typeof value === 'string' && value ? value : null;
}

export async function setWebAppUrl(url: string): Promise<void> {
  await chrome.storage.local.set({ [KEY]: url });
}
