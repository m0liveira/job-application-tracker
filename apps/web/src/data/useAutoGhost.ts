import { useEffect, useRef } from 'react';
import { dueForGhosting, todayISO } from '@jat/shared';
import { useSettings } from '../settings';
import { canEdit, type ApplicationsApi } from './useApplications';

/**
 * Marks Applied rows with no reply past the ghosted-after setting as Ghosted, in the sheet.
 * Runs after each load, through the normal edit queue, so the change shows at once and a
 * failure rolls back like any edit. Each row is tried once per load: a failing write waits
 * for the next refresh instead of retrying in a loop.
 */
export function useAutoGhost({ rows, loading, initialLoad, loads, edit }: ApplicationsApi): void {
  const [{ ghostedAfterDays }] = useSettings();
  const tried = useRef(new Set<string>());

  // Fresh rows from the sheet: every row gets one more try.
  useEffect(() => {
    tried.current.clear();
  }, [loads]);

  useEffect(() => {
    if (loading || initialLoad) return;
    for (const row of dueForGhosting(rows, todayISO(), ghostedAfterDays)) {
      if (!canEdit(row) || tried.current.has(row.id)) continue;
      tried.current.add(row.id);
      // A failure is already rolled back and reported by edit(); nothing more to do here.
      edit(row.id, { kind: 'setStatus', status: 'Ghosted' }).catch(() => {});
    }
  }, [rows, loading, initialLoad, ghostedAfterDays, edit]);
}
