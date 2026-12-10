import { isWorkday } from '@jat/shared';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

export const workday: SiteExtractor = {
  matches: (url) => isWorkday(url.hostname),
  extract(doc, url) {
    // acme.wd5.myworkdayjobs.com -> "Acme"
    const sub = /^([^.]+)\.wd\d+\./i.exec(url.hostname)?.[1] ?? '';
    return compact({
      role: firstText(doc, ['[data-automation-id="jobPostingHeader"]', 'h2[data-automation-id="jobPostingHeader"]', 'h1']),
      company: sub.charAt(0).toUpperCase() + sub.slice(1),
      location: firstText(doc, ['[data-automation-id="locations"] dd', '[data-automation-id="location"] dd', '[data-automation-id="locations"]']),
    });
  },
};
