import type { Application, NewApplication } from '@jat/shared';
import type { Extracted } from '../extract/index';
import { canonicalizeLink, detectSource } from '../link';

export type Draft = NewApplication;

export function buildDraft(extracted: Extracted, tabUrl: string, today: string): Draft {
  return {
    company: extracted.company ?? '',
    role: extracted.role ?? '',
    link: canonicalizeLink(tabUrl),
    source: detectSource(tabUrl),
    location: extracted.location ?? '',
    salary_range: extracted.salary_range ?? '',
    date_applied: today,
    status: 'Applied',
    interview_stage: '',
    follow_up_date: '',
    reply_date: '',
    notes: '',
  };
}

/** Applied -> Saved clears the applied date; Saved -> Applied sets it to today. */
export function toggleSaved(draft: Draft, today: string): Draft {
  return draft.status === 'Saved'
    ? { ...draft, status: 'Applied', date_applied: today }
    : { ...draft, status: 'Saved', date_applied: '' };
}

export function findDuplicate(rows: Application[], link: string): Application | undefined {
  if (!link.trim()) return undefined;
  const target = canonicalizeLink(link);
  return rows.find((r) => r.link.trim() !== '' && canonicalizeLink(r.link) === target);
}
