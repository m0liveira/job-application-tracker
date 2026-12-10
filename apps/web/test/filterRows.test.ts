import { describe, expect, it } from 'vitest';
import { filterRows, type RowQuery } from '../src/data/filterRows';
import { app } from './fixtures';

const ALL: RowQuery = { search: '', status: 'all', source: 'all', sort: 'date_desc' };
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

const ROWS = [
  app({ id: '1', company: 'Acme', role: 'Backend', date_applied: '2026-11-01', source: 'LinkedIn' }),
  app({ id: '2', company: 'Globex', role: 'ACME tools', date_applied: '2026-12-01', source: 'Indeed', status: 'Interviewing' }),
  app({ id: '3', company: 'Stark', role: 'Dev', date_applied: '', status: 'Saved' }),
  app({ id: '4', company: 'initech', role: 'SRE', date_applied: '2026-11-20', source: 'Indeed' }),
  app({ id: '5', company: 'Hooli', role: 'Data', date_applied: '', status: 'Saved' }),
  app({ id: '6', company: 'Initech', role: 'Backend', date_applied: '2026-10-01', status: 'Rejected' }),
];

describe('filterRows', () => {
  it('searches company and role, trimmed and case-insensitive', () => {
    expect(ids(filterRows(ROWS, { ...ALL, search: '  acm ' }))).toEqual(['2', '1']);
    expect(ids(filterRows(ROWS, { ...ALL, search: 'BACKEND' }))).toEqual(['1', '6']);
    expect(ids(filterRows(ROWS, { ...ALL, search: '   ' }))).toHaveLength(ROWS.length);
  });

  it('filters by exact status', () => {
    expect(ids(filterRows(ROWS, { ...ALL, status: 'Saved' }))).toEqual(['3', '5']);
    expect(filterRows(ROWS, { ...ALL, status: 'Offer' })).toEqual([]);
  });

  it('filters by exact source', () => {
    expect(ids(filterRows(ROWS, { ...ALL, source: 'Indeed' }))).toEqual(['2', '4']);
    expect(filterRows(ROWS, { ...ALL, source: 'indeed' })).toEqual([]);
  });

  it('date_desc: newest first, blank dates (Saved) last in sheet order', () => {
    expect(ids(filterRows(ROWS, ALL))).toEqual(['2', '4', '1', '6', '3', '5']);
  });

  it('date_asc: oldest first, blank dates still last in sheet order', () => {
    expect(ids(filterRows(ROWS, { ...ALL, sort: 'date_asc' }))).toEqual(['6', '1', '4', '2', '3', '5']);
  });

  it('sorts a hand-typed non-ISO date (10/12/2026) with the blank dates, in both directions', () => {
    const rows = [...ROWS, app({ id: '7', company: 'Typed', date_applied: '10/12/2026' })];
    expect(ids(filterRows(rows, ALL))).toEqual(['2', '4', '1', '6', '3', '5', '7']);
    expect(ids(filterRows(rows, { ...ALL, sort: 'date_asc' }))).toEqual(['6', '1', '4', '2', '3', '5', '7']);
  });

  it('company: base-sensitivity compare, then role', () => {
    expect(ids(filterRows(ROWS, { ...ALL, sort: 'company' }))).toEqual(['1', '2', '5', '6', '4', '3']);
  });

  it('combines filters and does not mutate its input', () => {
    const before = [...ROWS];
    expect(ids(filterRows(ROWS, { search: 'i', status: 'Applied', source: 'Indeed', sort: 'company' }))).toEqual(['4']);
    expect(ROWS).toEqual(before);
  });
});
