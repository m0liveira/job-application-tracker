import { clean } from '../clean';
import { isIndeed } from '@jat/shared';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

const TITLE = '[data-testid="jobsearch-JobInfoHeader-title"]';
const SALARY = '#salaryInfoAndJobType';
const MONEY = /\d/;
const SIGN = /[€$£¥₹]|\b(?:a|an|per) (?:year|hour|month|week|day)\b/i;

/** First salary candidate that looks like money; job type alone ("Full-time") is rejected. */
const salary = (doc: Document): string => {
  const sels = [`${SALARY} > span:first-child`, SALARY, '[data-testid="jobsearch-OtherJobDetailsContainer"] [id*="salary"]'];
  for (const sel of sels) {
    const t = clean(doc.querySelector(sel)?.textContent);
    if (MONEY.test(t) && SIGN.test(t)) return t;
  }
  return '';
};

export const indeed: SiteExtractor = {
  matches: (url) => isIndeed(url.hostname),
  extract: (doc) =>
    compact({
      // "- job post" is a visually-hidden suffix Indeed appends inside the title.
      role: firstText(doc, [`${TITLE} > span:first-child`, TITLE, 'h1.jobsearch-JobInfoHeader-title']).replace(
        /\s*-\s*job post$/i,
        '',
      ),
      company: firstText(doc, [
        '[data-testid="inlineHeader-companyName"]',
        '[data-company-name="true"]',
        '.jobsearch-CompanyInfoContainer a',
      ]),
      location: firstText(doc, [
        '[data-testid="inlineHeader-companyLocation"]',
        '[data-testid="job-location"]',
        '.jobsearch-JobInfoHeader-subtitle > div:last-child',
      ]),
      salary_range: salary(doc),
    }),
};
