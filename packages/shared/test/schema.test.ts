import { describe, expect, it } from 'vitest';
import { COLUMNS, SCHEMA_VERSION, STATUSES, advanceFurthest, parseStatus } from '../src/schema';

describe('schema', () => {
  it('has exact column order', () => {
    expect(COLUMNS).toEqual(['id','company','role','link','source','location','salary_range','date_applied','status','interview_stage','follow_up_date','reply_date','notes','furthest_status']);
  });
  it('parseStatus', () => {
    expect(parseStatus(' interviewing ')).toBe('Interviewing');
    expect(parseStatus(' ghosted ')).toBe('Ghosted');
    expect(parseStatus('Pending')).toBeNull();
    expect(parseStatus('')).toBeNull();
  });
  it('advanceFurthest', () => {
    expect(advanceFurthest('Applied', 'Interviewing')).toBe('Interviewing');
    expect(advanceFurthest('Interviewing', 'Screening')).toBe('Interviewing');
    expect(advanceFurthest('Screening', 'Rejected')).toBe('Screening');
    expect(advanceFurthest(null, 'Rejected')).toBe('Applied');
    expect(advanceFurthest(null, 'Saved')).toBe('Saved');
    expect(advanceFurthest('Saved', 'Applied')).toBe('Applied');
  });
  it('ranks Ghosted just past Applied: it replaces Applied, and any real progress replaces it', () => {
    expect(advanceFurthest('Applied', 'Ghosted')).toBe('Ghosted');
    expect(advanceFurthest('Saved', 'Ghosted')).toBe('Ghosted');
    expect(advanceFurthest(null, 'Ghosted')).toBe('Ghosted');
    expect(advanceFurthest('Screening', 'Ghosted')).toBe('Screening');
    expect(advanceFurthest('Ghosted', 'Screening')).toBe('Screening');
    expect(advanceFurthest('Ghosted', 'Applied')).toBe('Ghosted');
    expect(advanceFurthest('Ghosted', 'Rejected')).toBe('Ghosted');
  });
  it('lists Ghosted last and bumps the schema version for it', () => {
    expect(STATUSES.at(-1)).toBe('Ghosted');
    expect(SCHEMA_VERSION).toBe(2);
  });
});
