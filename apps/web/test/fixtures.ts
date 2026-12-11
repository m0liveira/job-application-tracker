import { vi } from 'vitest';
import type { Application, TrackerClient } from '@jat/shared';

export function app(overrides: Partial<Application> = {}): Application {
  return {
    id: '',
    company: '',
    role: '',
    link: '',
    source: 'LinkedIn',
    location: '',
    salary_range: '',
    date_applied: '',
    status: 'Applied',
    interview_stage: '',
    follow_up_date: '',
    reply_date: '',
    notes: '',
    furthest_status: 'Applied',
    ...overrides,
  };
}

/** The Task 2 stats fixture (rows A–G), with names so the UI has something to show. Today is 2026-12-10. */
export const FIXTURE_ROWS: Application[] = [
  app({ id: 'A', company: 'Acme', role: 'Backend Engineer', date_applied: '2026-11-01' }), // ghosted
  app({ id: 'B', company: 'Globex', role: 'SRE', date_applied: '2026-12-01' }), // awaiting
  app({ id: 'C', company: 'Initech', role: 'Frontend Dev', status: 'Rejected', date_applied: '2026-11-10', reply_date: '2026-11-20' }),
  app({
    id: 'D', company: 'Umbrella', role: 'Platform Engineer', status: 'Interviewing', furthest_status: 'Interviewing',
    source: 'Indeed', date_applied: '2026-11-15', reply_date: '2026-11-19', follow_up_date: '2026-12-09',
  }),
  app({ id: 'E', company: 'Hooli', role: 'Data Engineer', status: 'Withdrawn', source: 'Indeed', date_applied: '2026-11-20' }),
  app({ id: 'F', company: 'Stark', role: 'Fullstack Dev', status: 'Saved', furthest_status: 'Saved', date_applied: '' }),
  app({ id: 'G', company: 'Wayne', role: 'Go Developer', status: 'Rejected', furthest_status: 'Screening', source: 'Greenhouse', date_applied: '2026-11-25' }),
];

export type FakeClient = TrackerClient & { list: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };

export function fakeClient(rows: Application[] = FIXTURE_ROWS): FakeClient {
  // update answers like the script: the stored row with this and every earlier change applied.
  const stored = new Map(rows.map((r) => [r.id, r]));
  const update = vi.fn(async (id: string, changes: Partial<Application>) => {
    const next = { ...stored.get(id)!, ...changes };
    stored.set(id, next);
    return next;
  });
  return { list: vi.fn().mockResolvedValue(rows), add: vi.fn(), update } as never;
}
