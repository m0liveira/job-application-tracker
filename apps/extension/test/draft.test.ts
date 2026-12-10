import { describe, expect, it } from 'vitest';
import type { Application } from '@jat/shared';
import { buildDraft, findDuplicate, toggleSaved } from '../src/popup/draft';
import { formatShortDate } from '../src/popup/format';

const TODAY = '2026-12-10';

function row(over: Partial<Application>): Application {
  return {
    id: 'r1', company: '', role: '', link: '', source: '', location: '', salary_range: '',
    date_applied: '', status: 'Applied', interview_stage: '', follow_up_date: '', reply_date: '',
    notes: '', furthest_status: 'Applied', ...over,
  };
}

describe('buildDraft', () => {
  it('fills extracted fields, canonical link, source and Applied defaults', () => {
    const d = buildDraft(
      { company: 'Acme', role: 'Backend Engineer', location: 'Lisbon', salary_range: 'EUR 40k' },
      'https://www.linkedin.com/jobs/view/123/?trk=abc',
      TODAY,
    );
    expect(d).toEqual({
      company: 'Acme', role: 'Backend Engineer', link: 'https://www.linkedin.com/jobs/view/123/',
      source: 'LinkedIn', location: 'Lisbon', salary_range: 'EUR 40k', date_applied: TODAY,
      status: 'Applied', interview_stage: '', follow_up_date: '', reply_date: '', notes: '',
    });
  });

  it('uses empty strings when nothing was extracted', () => {
    const d = buildDraft({}, 'https://jobs.lever.co/acme/1', TODAY);
    expect([d.company, d.role, d.location, d.salary_range]).toEqual(['', '', '', '']);
    expect(d.source).toBe('Lever');
  });
});

describe('toggleSaved', () => {
  it('round-trips Applied -> Saved -> Applied, restoring today', () => {
    const applied = buildDraft({}, 'https://x.com/j', '2026-12-01');
    const saved = toggleSaved(applied, TODAY);
    expect(saved.status).toBe('Saved');
    expect(saved.date_applied).toBe('');
    const back = toggleSaved(saved, TODAY);
    expect(back.status).toBe('Applied');
    expect(back.date_applied).toBe(TODAY);
  });
});

describe('findDuplicate', () => {
  it('matches links that differ only in ?trk= tracking', () => {
    const rows = [row({ id: 'a', link: 'https://example.com/other' }), row({ id: 'b', link: 'https://www.linkedin.com/jobs/view/123/?trk=x' })];
    expect(findDuplicate(rows, 'https://www.linkedin.com/jobs/view/123/?trk=other&refId=y')?.id).toBe('b');
  });
  it('returns undefined when nothing matches or the link is blank', () => {
    const rows = [row({ link: '' }), row({ link: 'https://example.com/a' })];
    expect(findDuplicate(rows, 'https://example.com/b')).toBeUndefined();
    expect(findDuplicate(rows, '')).toBeUndefined();
  });
});

describe('formatShortDate', () => {
  it('omits the year for dates in the current year', () => {
    expect(formatShortDate('2026-12-02', TODAY)).toBe('2 Dec');
  });
  it('includes the year otherwise', () => {
    expect(formatShortDate('2025-12-02', TODAY)).toBe('2 Dec 2025');
  });
  it('returns unparseable input unchanged', () => {
    expect(formatShortDate('soon', TODAY)).toBe('soon');
  });
});
