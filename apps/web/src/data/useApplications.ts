import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  applyLocally,
  planEdit,
  todayISO,
  TrackerError,
  type Application,
  type EditAction,
  type TrackerClient,
} from '@jat/shared';

export interface ApplicationsApi {
  rows: Application[];
  /** True while a load or refresh is in flight; rows stay visible meanwhile. */
  loading: boolean;
  /** True until the first load settles (success or error). */
  initialLoad: boolean;
  error: TrackerError | null;
  clearError(): void;
  /** Never rejects: failures land in `error` and the old rows are kept. */
  refresh(): Promise<void>;
  /**
   * Optimistic edit. A no-op action makes no call. On failure the previous row is restored,
   * `error` is set and the TrackerError is re-thrown so callers can toast and flash the rollback.
   * An action planEdit rejects (markApplied on a non-Saved row) fails the same way with `bad_request`
   * and no network call.
   */
  edit(id: string, action: EditAction): Promise<void>;
}

export const ApplicationsContext = createContext<ApplicationsApi | null>(null);

/** Shared rows from the ApplicationsProvider mounted in the app layout. */
export function useApplications(): ApplicationsApi {
  const api = useContext(ApplicationsContext);
  if (!api) throw new Error('useApplications must be used inside an ApplicationsProvider');
  return api;
}

const toTrackerError = (e: unknown): TrackerError =>
  e instanceof TrackerError ? e : new TrackerError('server', e instanceof Error ? e.message : undefined);

/** The state behind ApplicationsProvider. Reloads (clearing rows first) whenever `client` changes. */
export function useApplicationsState(client: TrackerClient): ApplicationsApi {
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState<TrackerError | null>(null);
  const rowsRef = useRef<Application[]>([]);
  const loadSeq = useRef(0);

  // Functional updates keyed by id, mirrored in a ref so edit() can read the current row.
  const updateRows = useCallback((fn: (prev: Application[]) => Application[]) => {
    rowsRef.current = fn(rowsRef.current);
    setRows(rowsRef.current);
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const next = await client.list();
      if (seq !== loadSeq.current) return;
      updateRows(() => next);
      setError(null);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(toTrackerError(e));
    } finally {
      if (seq === loadSeq.current) {
        setLoading(false);
        setInitialLoad(false);
      }
    }
  }, [client, updateRows]);

  useEffect(() => {
    updateRows(() => []);
    setInitialLoad(true);
    setError(null);
    void refresh();
    return () => {
      loadSeq.current++;
    };
  }, [refresh, updateRows]);

  const edit = useCallback(
    async (id: string, action: EditAction) => {
      const previous = rowsRef.current.find((r) => r.id === id);
      if (!previous) {
        const err = new TrackerError('not_found');
        setError(err);
        throw err;
      }
      let changes;
      try {
        changes = planEdit(previous, action, todayISO());
      } catch (e) {
        const err = new TrackerError('bad_request', e instanceof Error ? e.message : undefined);
        setError(err);
        throw err;
      }
      if (Object.keys(changes).length === 0) return;

      const replace = (row: Application) => updateRows((prev) => prev.map((r) => (r.id === id ? row : r)));
      replace(applyLocally(previous, changes));
      try {
        replace(await client.update(id, changes));
      } catch (e) {
        replace(previous);
        const err = toTrackerError(e);
        setError(err);
        throw err;
      }
    },
    [client, updateRows],
  );

  const clearError = useCallback(() => setError(null), []);

  return { rows, loading, initialLoad, error, clearError, refresh, edit };
}
