import { describe, expect, it } from 'vitest';
import { app } from './fixtures';
import { awaitingReply, computeStats, daysWaiting, dueForGhosting, followUpsDue, isResponded, savedToApply } from '../src/stats';

const rows = [
  app({ id: 'A', date_applied: '2026-11-01' }), // ghosted
  app({ id: 'B', date_applied: '2026-12-01' }), // awaiting
  app({ id: 'C', status: 'Rejected', date_applied: '2026-11-10', reply_date: '2026-11-20' }),
  app({ id: 'D', status: 'Interviewing', furthest_status: 'Interviewing', source: 'Indeed', date_applied: '2026-11-15', reply_date: '2026-11-19', follow_up_date: '2026-12-09' }),
  app({ id: 'E', status: 'Withdrawn', source: 'Indeed', date_applied: '2026-11-20' }), // not a response
  app({ id: 'F', status: 'Saved', furthest_status: 'Saved', date_applied: '' }), // excluded
  app({ id: 'G', status: 'Rejected', furthest_status: 'Screening', source: 'Greenhouse', date_applied: '2026-11-25' }),
];
const opts = { today: '2026-12-10', ghostedAfterDays: 21 };

describe('computeStats', () => {
  it('computes the fixture statistics', () => {
    const s = computeStats(rows, opts);
    expect(s.total).toBe(6);
    expect(s.responded).toBe(3);
    expect(s.responseRate).toBe(0.5);
    expect(s.medianDaysToReply).toBe(7);
    expect(s.ghosted).toBe(1);
    expect(s.activeInterviews).toBe(1);
    expect(s.pipeline).toEqual([
      { stage: 'Applied', count: 6 },
      { stage: 'Screening', count: 2 },
      { stage: 'Interviewing', count: 1 },
      { stage: 'Offer', count: 0 },
      { stage: 'Accepted', count: 0 },
    ]);
    expect(s.rejected).toBe(2);
    expect(s.withdrawn).toBe(1);
    expect(s.bySource).toEqual([{ source: 'LinkedIn', total: 3, responded: 1, rate: 1 / 3 }]);
    expect(s.perWeek).toHaveLength(12);
    const wk = Object.fromEntries(s.perWeek.map((w) => [w.week, w.count]));
    expect(wk['2026-W44']).toBe(1);
    expect(wk['2026-W46']).toBe(2);
    expect(wk['2026-W49']).toBe(1);
    expect(wk['2026-W50']).toBe(0);
  });

  it('handles empty and Saved-only input without NaN', () => {
    for (const input of [[], [app({ status: 'Saved', furthest_status: 'Saved', date_applied: '' })]]) {
      const e = computeStats(input, opts);
      expect(e.total).toBe(0);
      expect(e.responseRate).toBeNull();
      expect(e.medianDaysToReply).toBeNull();
      expect(e.perWeek.every((w) => w.count === 0)).toBe(true);
      expect(e.bySource).toEqual([]);
    }
  });

  it('ignores blank dates and treats blank furthest_status as reaching Applied', () => {
    const s = computeStats(
      [
        app({ id: 'x', date_applied: '', reply_date: '2026-12-01', furthest_status: '' as never }),
        app({ id: 'y', date_applied: '2026-12-01', reply_date: '' }),
      ],
      opts,
    );
    expect(s.medianDaysToReply).toBeNull();
    expect(s.ghosted).toBe(0);
    expect(s.pipeline[0]).toEqual({ stage: 'Applied', count: 2 });
    expect(s.perWeek.reduce((n, w) => n + w.count, 0)).toBe(1);
  });

  it('treats non-ISO dates such as 10/12/2026 as blank, never NaN', () => {
    const typed = '10/12/2026';
    const s = computeStats(
      [
        app({ id: 'x', date_applied: typed, reply_date: '2026-12-01' }),
        app({ id: 'y', date_applied: '2026-11-01', reply_date: typed }),
        app({ id: 'z', date_applied: typed }),
      ],
      opts,
    );
    expect(s.medianDaysToReply).toBeNull();
    expect(s.ghosted).toBe(1); // only y, whose typed reply date counts as no reply
    expect(s.responded).toBe(1); // x has an ISO reply date
    expect(s.perWeek.reduce((n, w) => n + w.count, 0)).toBe(1); // only y's ISO date is bucketed
    expect(JSON.stringify(s)).not.toContain('NaN');
  });

  it('counts Screening and Interviewing as active interviews', () => {
    const s = computeStats(
      [
        app({ status: 'Screening', furthest_status: 'Screening', date_applied: '2026-12-01' }),
        app({ status: 'Interviewing', furthest_status: 'Interviewing', date_applied: '2026-12-01' }),
      ],
      opts,
    );
    expect(s.activeInterviews).toBe(2);
  });

  it('sorts bySource by total desc then name', () => {
    const mk = (src: string, n: number) => Array.from({ length: n }, () => app({ source: src, date_applied: '2026-12-01' }));
    const s = computeStats([...mk('Zed', 3), ...mk('Alpha', 3), ...mk('Big', 4), ...mk('Small', 2)], opts);
    expect(s.bySource.map((b) => b.source)).toEqual(['Big', 'Alpha', 'Zed']);
  });
});

describe('lists', () => {
  it('followUpsDue, awaitingReply, savedToApply', () => {
    expect(followUpsDue(rows, '2026-12-10').map((r) => r.id)).toEqual(['D']);
    expect(awaitingReply(rows).map((r) => r.id)).toEqual(['A', 'B']);
    expect(savedToApply(rows).map((r) => r.id)).toEqual(['F']);
  });
  it('excludes terminal rows from followUpsDue and sorts ascending', () => {
    const r = [
      app({ id: 't', status: 'Rejected', follow_up_date: '2026-12-01' }),
      app({ id: 'b', follow_up_date: '2026-12-05' }),
      app({ id: 'a', follow_up_date: '2026-12-02' }),
      app({ id: 'future', follow_up_date: '2026-12-11' }),
    ];
    expect(followUpsDue(r, '2026-12-10').map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('skips non-ISO dates in followUpsDue and awaitingReply, and daysWaiting is never NaN', () => {
    const typed = '10/12/2026';
    expect(followUpsDue([app({ id: 'a', follow_up_date: typed })], '2026-12-10')).toEqual([]);
    expect(awaitingReply([app({ id: 'a', date_applied: typed })])).toEqual([]);
    expect(daysWaiting(app({ date_applied: typed }), '2026-12-10')).toBe(0);
    expect(daysWaiting(app({ date_applied: '' }), '2026-12-10')).toBe(0);
    expect(isResponded(app({ reply_date: typed }))).toBe(false);
  });
  it('daysWaiting and isResponded', () => {
    expect(daysWaiting(app({ date_applied: '2026-12-01' }), '2026-12-10')).toBe(9);
    expect(isResponded(app({ status: 'Withdrawn' }))).toBe(false);
    expect(isResponded(app({ status: 'Rejected' }))).toBe(true);
    expect(isResponded(app({ furthest_status: 'Screening' }))).toBe(true);
  });
});

describe('ghosted', () => {
  const ghostedA = app({ id: 'A', status: 'Ghosted', furthest_status: 'Ghosted', date_applied: '2026-11-01', follow_up_date: '2026-12-01' });
  const withGhost = [ghostedA, ...rows.slice(1)];

  it('finds Applied rows with no reply for longer than the setting', () => {
    expect(dueForGhosting(rows, opts.today, opts.ghostedAfterDays).map((r) => r.id)).toEqual(['A']);
    expect(dueForGhosting(rows, opts.today, 60)).toEqual([]);
    expect(dueForGhosting(withGhost, opts.today, opts.ghostedAfterDays)).toEqual([]);
  });

  it('counts a Ghosted row once, as not responded, at the Applied stage of the pipeline', () => {
    const before = computeStats(rows, opts);
    const after = computeStats(withGhost, opts);
    expect(after.ghosted).toBe(1);
    expect(after.total).toBe(before.total);
    expect(after.responded).toBe(before.responded);
    expect(after.pipeline).toEqual(before.pipeline);
    expect(isResponded(ghostedA)).toBe(false);
  });

  it('leaves Awaiting reply but still shows a due follow-up', () => {
    expect(awaitingReply(withGhost).map((r) => r.id)).toEqual(['B']);
    expect(followUpsDue(withGhost, opts.today).map((r) => r.id)).toEqual(['A', 'D']);
  });
});
