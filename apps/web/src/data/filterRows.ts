import type { Application, Status } from '@jat/shared';

export const SORTS = ['date_desc', 'date_asc', 'company'] as const;
export type SortKey = (typeof SORTS)[number];

export interface RowQuery {
  search: string;
  status: Status | 'all';
  source: string | 'all';
  sort: SortKey;
}

const byCompany = (a: Application, b: Application) =>
  a.company.localeCompare(b.company, undefined, { sensitivity: 'base' }) ||
  a.role.localeCompare(b.role, undefined, { sensitivity: 'base' });

/**
 * Pure: the rows matching `q`, sorted. Search is a trimmed, case-insensitive substring of company or role;
 * status and source compare exactly. Date sorts keep blank dates (Saved) last, in sheet order.
 */
export function filterRows(rows: Application[], q: RowQuery): Application[] {
  const needle = q.search.trim().toLowerCase();
  const matched = rows.filter(
    (r) =>
      (q.status === 'all' || r.status === q.status) &&
      (q.source === 'all' || r.source === q.source) &&
      (!needle || r.company.toLowerCase().includes(needle) || r.role.toLowerCase().includes(needle)),
  );
  if (q.sort === 'company') return matched.sort(byCompany);

  const dir = q.sort === 'date_desc' ? -1 : 1;
  // Array.prototype.sort is stable, so equal dates and the blank tail keep their sheet order.
  return matched.sort((a, b) => {
    if (!a.date_applied || !b.date_applied) return Number(!a.date_applied) - Number(!b.date_applied);
    return dir * a.date_applied.localeCompare(b.date_applied);
  });
}
