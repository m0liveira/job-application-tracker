import { isIndeed } from '../../link';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

export const indeed: SiteExtractor = {
  matches: (url) => isIndeed(url.hostname),
  extract: (doc) =>
    compact({
      // "- job post" is a visually-hidden suffix Indeed appends inside the title.
      role: firstText(doc, ['[data-testid="jobsearch-JobInfoHeader-title"] > span:first-child', '[data-testid="jobsearch-JobInfoHeader-title"]', 'h1.jobsearch-JobInfoHeader-title'])
        .replace(/\s*-\s*job post$/i, ''),
      company: firstText(doc, ['[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]', '.jobsearch-CompanyInfoContainer a']),
      location: firstText(doc, ['[data-testid="inlineHeader-companyLocation"]', '[data-testid="job-location"]', '.jobsearch-JobInfoHeader-subtitle > div:last-child']),
      // Salary text is first, job type ("- Full-time") follows after a dash.
      salary_range: firstText(doc, ['#salaryInfoAndJobType > span:first-child', '#salaryInfoAndJobType', '[data-testid="jobsearch-OtherJobDetailsContainer"] [id*="salary"]']),
    }),
};
