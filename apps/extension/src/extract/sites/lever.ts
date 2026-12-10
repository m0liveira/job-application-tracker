import { isLever } from '@jat/shared';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

export const lever: SiteExtractor = {
  matches: (url) => isLever(url.hostname),
  extract(doc) {
    // The page title reads "Company - Role"; the company is the text before the first " - ".
    const title = doc.title.trim();
    const i = title.indexOf(' - ');
    return compact({
      role: firstText(doc, ['.posting-headline h2', '.posting-header h2', 'h2']),
      company: i > 0 ? title.slice(0, i).trim() : '',
      location: firstText(doc, ['.posting-categories .location', '.posting-category.location', '.location']),
    });
  },
};
