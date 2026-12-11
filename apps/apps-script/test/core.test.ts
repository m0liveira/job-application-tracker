import { describe, expect, it } from 'vitest';
import { COLUMNS, SCHEMA_VERSION, createClient } from '@jat/shared';
import { assignIds, ensureReady, handleGet, handlePost, onRowsEdited, readAll, repair, type Cell, type Deps } from '../src/core';
import { memoryTable } from './memoryTable';

let n = 0;
const deps: Deps = {
  newId: () => `id${++n}`,
  formatDate: (d) => {
    const p = (x: number) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },
};

function row(o: Record<string, Cell>, headers: string[] = [...COLUMNS]): Cell[] {
  return headers.map((h) => o[h] ?? '');
}
const full = (o: Record<string, Cell>) => memoryTable([...COLUMNS], [row(o)]);
const post = (t: ReturnType<typeof memoryTable>, b: unknown) => handlePost(t, JSON.stringify(b), deps);

describe('reading', () => {
  it('maps by header name and update preserves unknown columns', () => {
    const headers = ['company', 'id', 'role', 'My extra', ...COLUMNS.filter((c) => !['company', 'id', 'role'].includes(c))];
    const t = memoryTable(headers, [row({ id: 'a', company: 'Acme', role: 'Dev', 'My extra': 'keep', status: 'Applied', date_applied: '2026-01-01' }, headers)]);
    const list = handleGet(t, { action: 'list' }, deps);
    expect(list.ok && (list.data as any).rows[0]).toMatchObject({ id: 'a', company: 'Acme', role: 'Dev' });
    const r = post(t, { action: 'update', id: 'a', changes: { notes: 'hi' } });
    expect(r.ok).toBe(true);
    const out = t.dump()[0];
    expect(out[headers.indexOf('My extra')]).toBe('keep');
    expect(out[headers.indexOf('notes')]).toBe('hi');
  });

  it('normalizes hand-edited cells', () => {
    const t = memoryTable([...COLUMNS], [
      row({ id: 'a', date_applied: new Date(2026, 10, 1), status: 'applied' }),
      row({ id: 'b', date_applied: '2026-01-01', status: 'Pending' }),
      row({ id: 'c', status: '' }),
      row({}),
      row({ id: 'd', company: 5, date_applied: '2026-01-01', status: 'Offer' }),
    ]);
    const { rows, indexById } = readAll(t, deps);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(rows[0]).toMatchObject({ date_applied: '2026-11-01', status: 'Applied', furthest_status: 'Applied' });
    expect(rows[1].status).toBe('Applied');
    expect(rows[2].status).toBe('Saved');
    expect(rows[3]).toMatchObject({ company: '5', furthest_status: 'Offer' });
    expect(indexById.get('d')).toBe(4);
  });

  it('list returns the current schemaVersion', () => {
    const r = handleGet(full({}), { action: 'list' }, deps);
    expect(r.ok && (r.data as any).schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('rejects missing or unknown get actions', () => {
    for (const p of [{} as Record<string, string>, { action: 'nope' }]) {
      const r = handleGet(full({}), p, deps);
      expect(!r.ok && r.error.code).toBe('bad_request');
    }
  });
});

describe('add', () => {
  const newRow = { company: 'Acme', role: 'Dev', link: 'https://x.com/1', date_applied: '2026-01-01', status: 'Applied', id: 'zzz', furthest_status: 'Offer' };

  it('appends with generated id and detects duplicates', () => {
    const t = memoryTable([...COLUMNS], []);
    const r = post(t, { action: 'add', row: newRow });
    expect(r.ok && (r.data as any).id).toBeTruthy();
    const d = t.dump();
    expect(d).toHaveLength(1);
    expect(d[0][0]).not.toBe('zzz');
    expect(d[0][COLUMNS.indexOf('furthest_status')]).toBe('Applied');
    const dup = post(t, { action: 'add', row: newRow });
    expect(!dup.ok && dup.error.code).toBe('duplicate');
    expect(!dup.ok && dup.error.existing?.company).toBe('Acme');
    expect(post(t, { action: 'add', row: newRow, force: true }).ok).toBe(true);
    expect(t.dump()).toHaveLength(2);
  });

  it('detects duplicates by canonical link', () => {
    const t = full({ id: 'a', company: 'Acme', link: 'https://www.linkedin.com/jobs/view/123/', status: 'Applied', date_applied: '2026-01-01' });
    for (const link of ['https://pt.linkedin.com/jobs/view/123/?trk=x', 'https://www.linkedin.com/jobs/search/?currentJobId=123']) {
      const dup = post(t, { action: 'add', row: { company: 'Acme', link } });
      expect(!dup.ok && dup.error.code).toBe('duplicate');
      expect(!dup.ok && dup.error.existing?.id).toBe('a');
    }
  });

  it('ignores blank links for duplicates, falls back to Saved, validates row', () => {
    const t = memoryTable([...COLUMNS], []);
    post(t, { action: 'add', row: { company: 'A' } });
    expect(post(t, { action: 'add', row: { company: 'B' } }).ok).toBe(true);
    expect(t.dump()[0][COLUMNS.indexOf('status')]).toBe('Saved');
    const bad = post(t, { action: 'add', row: 'x' });
    expect(!bad.ok && bad.error.code).toBe('bad_request');
  });
});

describe('update', () => {
  it('advances furthest_status and never regresses', () => {
    const t = full({ id: 'a', status: 'Applied', furthest_status: 'Applied', date_applied: '2026-01-01' });
    post(t, { action: 'update', id: 'a', changes: { status: 'Interviewing' } });
    expect(t.dump()[0][COLUMNS.indexOf('furthest_status')]).toBe('Interviewing');
    post(t, { action: 'update', id: 'a', changes: { status: 'rejected' } });
    expect(t.dump()[0][COLUMNS.indexOf('status')]).toBe('Rejected');
    expect(t.dump()[0][COLUMNS.indexOf('furthest_status')]).toBe('Interviewing');
  });

  it('accepts Ghosted, moves furthest_status to it, and lets a late reply move on', () => {
    const t = full({ id: 'a', status: 'Applied', furthest_status: 'Applied', date_applied: '2026-01-01' });
    expect(post(t, { action: 'update', id: 'a', changes: { status: 'Ghosted' } }).ok).toBe(true);
    expect(t.dump()[0][COLUMNS.indexOf('status')]).toBe('Ghosted');
    expect(t.dump()[0][COLUMNS.indexOf('furthest_status')]).toBe('Ghosted');
    post(t, { action: 'update', id: 'a', changes: { status: 'Screening', reply_date: '2026-02-01' } });
    expect(t.dump()[0][COLUMNS.indexOf('furthest_status')]).toBe('Screening');
  });

  it('rejects bad input and unknown ids', () => {
    const t = full({ id: 'a', status: 'Applied' });
    const code = (b: unknown) => { const r = post(t, b); return !r.ok && r.error.code; };
    expect(code({ action: 'update', id: 'a', changes: { company: 'x' } })).toBe('bad_request');
    expect(code({ action: 'update', id: 'a', changes: { status: 'Pending' } })).toBe('bad_request');
    expect(code({ action: 'update', id: 'a', changes: 'x' })).toBe('bad_request');
    expect(code({ action: 'update', id: 'nope', changes: { notes: 'x' } })).toBe('not_found');
  });
});

describe('post parsing', () => {
  it('rejects bad json and unknown actions', () => {
    const t = full({});
    const a = handlePost(t, 'not json', deps);
    expect(!a.ok && a.error.code).toBe('bad_request');
    const b = post(t, { action: 'zap' });
    expect(!b.ok && b.error.code).toBe('bad_request');
  });
});

describe('repair and onStatusEdited', () => {
  it('appends headers, fills ids and furthest_status', () => {
    const headers = COLUMNS.filter((c) => !['notes', 'furthest_status', 'id'].includes(c));
    const t = memoryTable([...headers, 'Extra'], [
      [...row({ company: 'A', status: 'Offer', date_applied: '2026-01-01' }, headers), 'x'],
      [...row({ company: 'B' }, headers), 'y'],
    ]);
    repair(t, deps);
    const h = (t.getHeaders());
    expect(h).toEqual([...headers, 'Extra', 'id', 'notes', 'furthest_status']);
    const d = t.dump();
    expect(d[0][h.indexOf('id')]).toBeTruthy();
    expect(d[1][h.indexOf('id')]).toBeTruthy();
    expect(d[0][h.indexOf('id')]).not.toBe(d[1][h.indexOf('id')]);
    expect(d[0][h.indexOf('furthest_status')]).toBe('Offer');
    expect(d[1][h.indexOf('furthest_status')]).toBe('Saved');
    expect(d[0][h.indexOf('Extra')]).toBe('x');
  });

  it('onRowsEdited advances only the edited rows', () => {
    const t = memoryTable([...COLUMNS], [
      row({ id: 'a', status: 'Offer', furthest_status: 'Applied', date_applied: '2026-01-01' }),
      row({ id: 'b', status: 'Offer', furthest_status: 'Applied', date_applied: '2026-01-01' }),
    ]);
    onRowsEdited(t, { rows: [1], status: true, ids: false }, deps);
    const f = COLUMNS.indexOf('furthest_status');
    expect(t.dump()[0][f]).toBe('Applied');
    expect(t.dump()[1][f]).toBe('Offer');
    expect(t.writes).toEqual([{ row: 1, col: f, value: 'Offer' }]);
  });

  it('onRowsEdited reads the sheet once for a multi-row paste', () => {
    const rows = Array.from({ length: 50 }, (_, i) => row({ id: `r${i}`, status: 'Screening', furthest_status: 'Applied', date_applied: '2026-01-01' }));
    const t = memoryTable([...COLUMNS], rows);
    onRowsEdited(t, { rows: rows.map((_, i) => i), status: true, ids: true }, deps);
    expect(t.reads).toBe(1);
    expect(t.dump().every((r) => r[COLUMNS.indexOf('furthest_status')] === 'Screening')).toBe(true);
  });

  it('onRowsEdited ignores rows outside the data and blank rows', () => {
    const t = memoryTable([...COLUMNS], [row({})]);
    onRowsEdited(t, { rows: [0, 5], status: true, ids: true }, deps);
    expect(t.writes).toEqual([]);
  });
});

describe('ids', () => {
  it('gives blank and duplicate ids a fresh id, writing only the id cell', () => {
    const t = memoryTable([...COLUMNS, 'Extra'], [
      [...row({ id: 'a', company: 'A' }), 'x'],
      [...row({ id: '', company: 'Typed' }), 'y'],
      [...row({ id: 'a', company: 'Pasted copy' }), 'z'],
      [...row({}), ''],
      [...row({ id: '  ', company: 'Spaces' }), ''],
    ]);
    assignIds(t, deps);
    const d = t.dump();
    const ids = d.map((r) => r[0]);
    expect(ids[0]).toBe('a');
    expect(ids[1]).toBeTruthy();
    expect(ids[2]).toBeTruthy();
    expect(ids[2]).not.toBe('a');
    expect(ids[3]).toBe('');
    expect(ids[4]).toBeTruthy();
    expect(new Set([ids[0], ids[1], ids[2], ids[4]]).size).toBe(4);
    expect(t.writes.map((w) => [w.row, w.col])).toEqual([[1, 0], [2, 0], [4, 0]]);
    const list = handleGet(t, { action: 'list' }, deps);
    expect(list.ok && (list.data as any).rows.map((r: any) => r.company)).toEqual(['A', 'Typed', 'Pasted copy', 'Spaces']);
  });

  it('onRowsEdited assigns ids when asked', () => {
    const t = memoryTable([...COLUMNS], [row({ id: 'a', company: 'A' }), row({ company: 'New' })]);
    onRowsEdited(t, { rows: [1], status: false, ids: true }, deps);
    expect(t.dump()[1][0]).toBeTruthy();
    expect(t.writes).toHaveLength(1);
  });

  it('ensureReady repairs missing columns, assigns ids, and does nothing on a tidy sheet', () => {
    const headers = COLUMNS.filter((c) => c !== 'notes');
    const t = memoryTable(headers, [row({ id: 'a', company: 'A', furthest_status: 'Applied', status: 'Applied' }, headers), row({ id: 'a', company: 'B', furthest_status: 'Applied', status: 'Applied' }, headers)]);
    ensureReady(t, deps);
    expect(t.getHeaders()).toContain('notes');
    expect(t.dump()[1][0]).not.toBe('a');
    const tidy = memoryTable([...COLUMNS], [row({ id: 'a', company: 'A', status: 'Applied', furthest_status: 'Applied' })]);
    ensureReady(tidy, deps);
    expect(tidy.writes).toEqual([]);
  });
});

describe('cell-level writes keep formulas in other columns', () => {
  const headers = [...COLUMNS, 'Link'];
  const L = headers.indexOf('Link');
  const make = (o: Record<string, Cell>) =>
    memoryTable(headers, [[...row(o, headers)]], { [`0:${L}`]: { formula: '=HYPERLINK(D2,"Open")', value: 'Open' } });

  it('update', () => {
    const t = make({ id: 'a', status: 'Applied', furthest_status: 'Applied', date_applied: '2026-01-01' });
    expect(post(t, { action: 'update', id: 'a', changes: { status: 'Offer', notes: 'x' } }).ok).toBe(true);
    expect(t.formulaAt(0, L)).toBe('=HYPERLINK(D2,"Open")');
    expect(new Set(t.writes.map((w) => headers[w.col]))).toEqual(new Set(['status', 'notes', 'furthest_status']));
  });

  it('onRowsEdited', () => {
    const t = make({ id: 'a', status: 'Offer', furthest_status: 'Applied', date_applied: '2026-01-01' });
    onRowsEdited(t, { rows: [0], status: true, ids: true }, deps);
    expect(t.formulaAt(0, L)).toBe('=HYPERLINK(D2,"Open")');
    expect(t.dump()[0][headers.indexOf('furthest_status')]).toBe('Offer');
  });

  it('repair', () => {
    const t = make({ id: '', status: 'Offer', furthest_status: '', date_applied: '2026-01-01' });
    repair(t, deps);
    expect(t.formulaAt(0, L)).toBe('=HYPERLINK(D2,"Open")');
    expect(new Set(t.writes.map((w) => headers[w.col]))).toEqual(new Set(['id', 'furthest_status']));
  });
});

describe('formula injection', () => {
  it('prefixes values starting with = + - @ with an apostrophe on add', () => {
    const t = memoryTable([...COLUMNS], []);
    const r = post(t, {
      action: 'add',
      row: { company: '+Acme', role: '=IMAGE("x")', notes: '-5 days', location: '@home', salary_range: '40k', date_applied: '2026-01-02', status: 'Applied' },
    });
    const d = t.dump()[0];
    const at = (c: string) => d[COLUMNS.indexOf(c as never)];
    expect(at('role')).toBe('\'=IMAGE("x")');
    expect(at('notes')).toBe("'-5 days");
    expect(at('company')).toBe("'+Acme");
    expect(at('location')).toBe("'@home");
    expect(at('salary_range')).toBe('40k');
    expect(at('date_applied')).toBe('2026-01-02');
    expect(String(at('id'))).not.toMatch(/^'/);
    // The response carries what the user typed, as the sheet will show it.
    expect(r.ok && (r.data as any).role).toBe('=IMAGE("x")');
  });

  it('escapes updated values but leaves ISO dates alone', () => {
    const t = full({ id: 'a', status: 'Applied', date_applied: '2026-01-01' });
    const r = post(t, { action: 'update', id: 'a', changes: { notes: '=1+1', interview_stage: '@hr', follow_up_date: '2026-02-01' } });
    const d = t.dump()[0];
    expect(d[COLUMNS.indexOf('notes')]).toBe("'=1+1");
    expect(d[COLUMNS.indexOf('interview_stage')]).toBe("'@hr");
    expect(d[COLUMNS.indexOf('follow_up_date')]).toBe('2026-02-01');
    expect(r.ok && (r.data as any).notes).toBe('=1+1');
  });
});

describe('dates typed by hand', () => {
  it('reads non-ISO date text as blank', () => {
    const t = full({ id: 'a', status: 'Applied', date_applied: '10/12/2026', follow_up_date: 'soon', reply_date: new Date(2026, 11, 3) });
    const [a] = readAll(t, deps).rows;
    expect(a).toMatchObject({ date_applied: '', follow_up_date: '', reply_date: '2026-12-03', status: 'Applied' });
  });
});

describe('client contract', () => {
  it('createClient().list() reads what handleGet returns', async () => {
    const t = full({ id: 'a', company: 'Acme', role: 'Dev', status: 'Applied', date_applied: '2026-01-01' });
    const fetchImpl = (async () =>
      ({ text: async () => JSON.stringify(handleGet(t, { action: 'list' }, deps)) }) as unknown as Response) as unknown as typeof fetch;
    const rows = await createClient('https://script.google.com/macros/s/x/exec', fetchImpl).list();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'a', company: 'Acme' });
  });

  it('createClient().add() and update() round-trip through handlePost', async () => {
    const t = memoryTable([...COLUMNS], []);
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      expect(init?.method).toBe('POST');
      expect(init?.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
      return { text: async () => JSON.stringify(handlePost(t, String(init?.body), deps)) };
    }) as unknown as typeof fetch;
    const client = createClient('https://script.google.com/macros/s/x/exec', fetchImpl);
    const created = await client.add({
      company: 'Acme', role: 'Dev', link: 'https://x.com/1', source: 'Lever', location: '', salary_range: '',
      date_applied: '2026-01-01', status: 'Applied', interview_stage: '', follow_up_date: '', reply_date: '', notes: '',
    });
    expect(created).toMatchObject({ company: 'Acme', status: 'Applied', furthest_status: 'Applied' });
    expect(created.id).toBeTruthy();
    const updated = await client.update(created.id, { status: 'Interviewing', notes: 'call' });
    expect(updated).toMatchObject({ id: created.id, status: 'Interviewing', furthest_status: 'Interviewing', notes: 'call' });
    await expect(client.add({ ...created, link: 'https://x.com/1?utm_source=a' } as never)).rejects.toMatchObject({ code: 'duplicate' });
    await expect(client.update('nope', { notes: 'x' })).rejects.toMatchObject({ code: 'not_found' });
  });
});
