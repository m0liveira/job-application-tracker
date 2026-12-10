import { isGreenhouse } from '@jat/shared';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

export const greenhouse: SiteExtractor = {
  matches: (url) => isGreenhouse(url.hostname),
  extract(doc, url) {
    let company = firstText(doc, ['.company-name']).replace(/^at\s+/i, '');
    if (!company && url.hostname === 'job-boards.greenhouse.io') {
      // New job boards put the company slug first in the path: /acme/jobs/123.
      const slug = url.pathname.split('/').filter(Boolean)[0] ?? '';
      company = slug.charAt(0).toUpperCase() + slug.slice(1);
    }
    return compact({
      role: firstText(doc, ['.app-title', 'h1.section-header', 'h1']),
      company,
      location: firstText(doc, ['.location', '.job__location']),
    });
  },
};
