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
  /** Counts successful loads: changes each time fresh rows arrive from the sheet. */
  loads: number;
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

/** Stand-in id for a row whose sheet id is blank or repeats an earlier row's (typed or pasted by hand). */
const UNSAVED_PREFIX = 'unsaved:';

/** False for a row the sheet hasn't given its own id yet: it shows, but can't be edited until a refresh. */
export const canEdit = (row: Application): boolean => !row.id.startsWith(UNSAVED_PREFIX);

/**
 * Rows whose id is blank or already used keep their place with a stable stand-in id (by position),
 * so React keys stay unique and no row is ever merged into another.
 */
function withUniqueIds(rows: Application[]): Application[] {
  const seen = new Set<string>();
  return rows.map((r, i) => {
    if (r.id === '' || seen.has(r.id) || !canEdit(r)) return { ...r, id: `${UNSAVED_PREFIX}${i}` };
    seen.add(r.id);
    return r;
  });
}

const toTrackerError = (e: unknown): TrackerError =>
  e instanceof TrackerError ? e : new TrackerError('server', e instanceof Error ? e.message : undefined);

/** The state behind ApplicationsProvider. Reloads (clearing rows first) whenever `client` changes. */
export function useApplicationsState(client: TrackerClient): ApplicationsApi {
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [loads, setLoads] = useState(0);
  const [error, setError] = useState<TrackerError | null>(null);
  const rowsRef = useRef<Application[]>([]);
  const loadSeq = useRef(0);
  const epoch = useRef(0);
  // Last server-confirmed row per id, plus the optimistic changes still in flight on top of it.
  // The displayed row is always base + pending, so a failure just drops its own entry.
  const bases = useRef(new Map<string, Application>());
  const pending = useRef(new Map<string, Partial<Application>[]>());
  // Per-row promise chain: network calls for one row run strictly in order.
  const chains = useRef(new Map<string, Promise<unknown>>());

  const show = useCallback((fn: (prev: Application[]) => Application[]) => {
    rowsRef.current = fn(rowsRef.current);
    setRows(rowsRef.current);
  }, []);

  const overlay = (id: string): Application | undefined => {
    const base = bases.current.get(id);
    return base && (pending.current.get(id) ?? []).reduce(applyLocally, base);
  };

  const refresh = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const next = withUniqueIds(await client.list());
      if (seq !== loadSeq.current) return;
      bases.current = new Map(next.filter(canEdit).map((r) => [r.id, r]));
      // Keep in-flight optimistic edits visible over the fresh data.
      show(() => next.map((r) => overlay(r.id) ?? r));
      setError(null);
      setLoads((n) => n + 1);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(toTrackerError(e));
    } finally {
      if (seq === loadSeq.current) {
        setLoading(false);
        setInitialLoad(false);
      }
    }
  }, [client, show]);

  useEffect(() => {
    epoch.current++;
    bases.current = new Map();
    pending.current = new Map();
    chains.current = new Map();
    show(() => []);
    setInitialLoad(true);
    setError(null);
    void refresh();
    return () => {
      loadSeq.current++;
    };
  }, [refresh, show]);

  const edit = useCallback(
    async (id: string, action: EditAction) => {
      const current = rowsRef.current.find((r) => r.id === id);
      if (!current || !canEdit(current)) {
        const err = new TrackerError('not_found');
        setError(err);
        throw err;
      }
      let changes;
      try {
        changes = planEdit(current, action, todayISO());
      } catch (e) {
        const err = new TrackerError('bad_request', e instanceof Error ? e.message : undefined);
        setError(err);
        throw err;
      }
      if (Object.keys(changes).length === 0) return;

      const myEpoch = epoch.current;
      const render = () => {
        const row = overlay(id);
        if (row) show((prev) => prev.map((r) => (r.id === id ? row : r)));
      };
      const settle = () => {
        const list = pending.current.get(id) ?? [];
        pending.current.set(id, list.filter((c) => c !== changes));
      };
      const idle = (pending.current.get(id) ?? []).length === 0;
      pending.current.set(id, [...(pending.current.get(id) ?? []), changes]);
      render();

      const run = async () => {
        try {
          const server = await client.update(id, changes);
          if (myEpoch !== epoch.current) return;
          bases.current.set(id, server);
          settle();
          render();
        } catch (e) {
          if (myEpoch !== epoch.current) return;
          settle();
          render();
          const err = toTrackerError(e);
          setError(err);
          throw err;
        }
      };
      // An idle row sends at once; otherwise wait for the previous edit to settle.
      const result = idle ? run() : (chains.current.get(id) ?? Promise.resolve()).then(run);
      chains.current.set(id, result.catch(() => {}));
      await result;
    },
    [client, show],
  );

  const clearError = useCallback(() => setError(null), []);

  return { rows, loading, initialLoad, loads, error, clearError, refresh, edit };
}
