import { describe, expect, it } from 'vitest';
import { COLUMNS, advanceFurthest, parseStatus } from '../src/schema';

describe('schema', () => {
  it('has exact column order', () => {
    expect(COLUMNS).toEqual(['id','company','role','link','source','location','salary_range','date_applied','status','interview_stage','follow_up_date','reply_date','notes','furthest_status']);
  });
  it('parseStatus', () => {
    expect(parseStatus(' interviewing ')).toBe('Interviewing');
    expect(parseStatus('Ghosted')).toBeNull();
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
});
