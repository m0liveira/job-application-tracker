import { describe, expect, it } from 'vitest';
import { app } from './fixtures';
import { applyLocally, planEdit } from '../src/edits';

const T = '2026-12-10';

describe('planEdit', () => {
  it('sets reply_date to today on the first reply', () => {
    expect(planEdit(app(), { kind: 'replyReceived' }, T)).toEqual({ reply_date: T });
  });

  it('keeps the first reply date', () => {
    expect(planEdit(app({ reply_date: '2026-12-01' }), { kind: 'replyReceived' }, T)).toEqual({});
  });

  it('marks a Saved row as applied', () => {
    expect(planEdit(app({ status: 'Saved', date_applied: '' }), { kind: 'markApplied' }, T)).toEqual({
      status: 'Applied',
      date_applied: T,
    });
  });

  it('rejects mark-applied on a non-Saved row', () => {
    expect(() => planEdit(app(), { kind: 'markApplied' }, T)).toThrow();
  });

  it('sets reply_date when moving to an active status with no reply yet', () => {
    expect(planEdit(app(), { kind: 'setStatus', status: 'Interviewing' }, T)).toEqual({
      status: 'Interviewing',
      reply_date: T,
    });
  });

  it('does not set reply_date when withdrawing', () => {
    expect(planEdit(app(), { kind: 'setStatus', status: 'Withdrawn' }, T)).toEqual({ status: 'Withdrawn' });
  });

  it('keeps an existing reply_date when rejecting', () => {
    expect(planEdit(app({ reply_date: '2026-12-01' }), { kind: 'setStatus', status: 'Rejected' }, T)).toEqual({
      status: 'Rejected',
    });
  });

  it('clears the follow-up date', () => {
    expect(planEdit(app(), { kind: 'setFollowUp', date: '' }, T)).toEqual({ follow_up_date: '' });
  });

  it('sets a text field', () => {
    expect(planEdit(app(), { kind: 'setText', field: 'notes', value: 'hi' }, T)).toEqual({ notes: 'hi' });
  });
});

describe('applyLocally', () => {
  it('recomputes furthest_status from a status change', () => {
    expect(applyLocally(app(), { status: 'Offer' }).furthest_status).toBe('Offer');
  });

  it('merges changes without mutating the input row', () => {
    const row = app({ notes: 'old' });
    const next = applyLocally(row, { notes: 'new' });
    expect(next.notes).toBe('new');
    expect(row.notes).toBe('old');
    expect(next).not.toBe(row);
  });
});

describe('Ghosted edits', () => {
  it('setting Ghosted records no reply, and furthest_status follows', () => {
    const row = app({ status: 'Applied', furthest_status: 'Applied' });
    const changes = planEdit(row, { kind: 'setStatus', status: 'Ghosted' }, '2026-12-10');
    expect(changes).toEqual({ status: 'Ghosted' });
    expect(applyLocally(row, changes).furthest_status).toBe('Ghosted');
  });

  it('a late reply moves a Ghosted application on', () => {
    const row = app({ status: 'Ghosted', furthest_status: 'Ghosted' });
    const changes = planEdit(row, { kind: 'setStatus', status: 'Screening' }, '2026-12-10');
    expect(changes).toEqual({ status: 'Screening', reply_date: '2026-12-10' });
    expect(applyLocally(row, changes).furthest_status).toBe('Screening');
  });
});
