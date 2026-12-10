import { describe, expect, it } from 'vitest';
import { COLUMNS, createClient } from '@jat/shared';
import { handleGet, handlePost, onStatusEdited, readAll, repair, type Cell, type Deps } from '../src/core';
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
      row({ id: 'b', date_applied: '2026-01-01', status: 'Ghosted' }),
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

  it('list returns schemaVersion 1', () => {
    const r = handleGet(full({}), { action: 'list' }, deps);
    expect(r.ok && (r.data as any).schemaVersion).toBe(1);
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

  it('rejects bad input and unknown ids', () => {
    const t = full({ id: 'a', status: 'Applied' });
    const code = (b: unknown) => { const r = post(t, b); return !r.ok && r.error.code; };
    expect(code({ action: 'update', id: 'a', changes: { company: 'x' } })).toBe('bad_request');
    expect(code({ action: 'update', id: 'a', changes: { status: 'Ghosted' } })).toBe('bad_request');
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

  it('onStatusEdited advances only that row', () => {
    const t = memoryTable([...COLUMNS], [
      row({ id: 'a', status: 'Offer', furthest_status: 'Applied', date_applied: '2026-01-01' }),
      row({ id: 'b', status: 'Offer', furthest_status: 'Applied', date_applied: '2026-01-01' }),
    ]);
    onStatusEdited(t, 1, deps);
    const f = COLUMNS.indexOf('furthest_status');
    expect(t.dump()[0][f]).toBe('Applied');
    expect(t.dump()[1][f]).toBe('Offer');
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
});
