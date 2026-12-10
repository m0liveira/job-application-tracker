import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './popup.css';
import { createRoot } from 'react-dom/client';
import { createClient } from '@jat/shared';
import type { Extracted } from '../extract/index';
import { App, type PopupDeps, type TabInfo } from './App';
import { getWebAppUrl, setWebAppUrl } from './storage';

// Follow the browser's colour scheme.
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => document.documentElement.classList.toggle('dark', dark.matches);
applyTheme();
dark.addEventListener('change', applyTheme);

async function getTabInfo(): Promise<TabInfo> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? '';
  if (tab?.id === undefined) return { url, extracted: null };
  try {
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: ['extract.js'] });
    const [res] = await chrome.scripting.executeScript({
      target,
      func: () => (globalThis as unknown as { __jatExtract: () => unknown }).__jatExtract(),
    });
    const result = res?.result;
    return { url, extracted: result && typeof result === 'object' ? (result as Extracted) : null };
  } catch {
    // chrome:// pages, the Web Store and similar refuse injection: show an empty preview.
    return { url, extracted: null };
  }
}

const deps: PopupDeps = {
  getTabInfo,
  storage: { get: getWebAppUrl, set: setWebAppUrl },
  makeClient: (url) => createClient(url),
};

createRoot(document.getElementById('root')!).render(<App deps={deps} />);
