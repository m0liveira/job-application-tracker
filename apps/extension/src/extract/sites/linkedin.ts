import { clean } from '../clean';
import { isLinkedIn } from '@jat/shared';
import type { SiteExtractor } from '../types';
import { compact, firstText } from './dom';

const TOP = ['.job-details-jobs-unified-top-card__', '.jobs-unified-top-card__', '.top-card-layout__'];
const pick = (suffixes: string[]) => TOP.flatMap((p) => suffixes.map((s) => p + s));
const MONEY = /[€$£]|\/yr/i;

export const linkedin: SiteExtractor = {
  matches: (url) => isLinkedIn(url.hostname),
  extract(doc) {
    // Location: first " · "-separated segment of the primary description container
    // ("Lisbon, Portugal · 2 weeks ago · 41 applicants").
    const desc = firstText(doc, pick(['primary-description-container', 'bullet', 'primary-description']));
    // Salary: first pill in the fit-level preferences area containing a currency symbol or "/yr".
    const pills = Array.from(
      doc.querySelectorAll('.job-details-fit-level-preferences button, .job-details-fit-level-preferences span, .job-details-preferences-and-skills span'),
    );
    const salary = pills.map((e) => clean(e.textContent)).find((t) => MONEY.test(t));
    return compact({
      role: firstText(doc, pick(['job-title', 'title', 'title-link']).concat('h1')),
      company: firstText(doc, pick(['company-name', 'org-name', 'flavor--company-name'])),
      location: desc.split(' · ')[0] ?? '',
      salary_range: salary ?? '',
    });
  },
};
