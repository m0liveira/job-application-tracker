import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Inbox, SearchX } from 'lucide-react';
import { STATUSES, todayISO, type EditAction, type Status } from '@jat/shared';
import { ApplicationCards } from '../components/applications/ApplicationCards';
import { ApplicationsSkeleton } from '../components/applications/ApplicationsSkeleton';
import { ApplicationsTable } from '../components/applications/ApplicationsTable';
import { StatusTabs, statusTabId, type StatusTab } from '../components/applications/StatusTabs';
import { Toolbar } from '../components/applications/Toolbar';
import { ErrorBanner } from '../components/ErrorBanner';
import { NoApplicationsYet } from '../components/NoApplicationsYet';
import { useEditFeedback } from '../components/rowActions/useEditFeedback';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { filterRows, SORTS, type SortKey } from '../data/filterRows';
import { useApplications } from '../data/useApplications';
import { useFirstReveal, useReducedMotion } from '../motion';
import { useMediaQuery } from '../useMediaQuery';
import { DetailsProvider } from '../components/details/ApplicationDetails';

const SEARCH_DEBOUNCE_MS = 150;
const NO_PINS = { key: '', ids: new Set<string>() };

const asStatus = (v: string | null): Status | 'all' => ((STATUSES as readonly string[]).includes(v ?? '') ? (v as Status) : 'all');
const asSort = (v: string | null): SortKey => ((SORTS as readonly string[]).includes(v ?? '') ? (v as SortKey) : 'date_desc');
const plural = (n: number) => `${n} application${n === 1 ? '' : 's'}`;

/** Every application, filterable; the filters live in the URL query so a refresh or a shared link keeps them. */
function ApplicationsPage() {
  const { rows, loading, initialLoad, error, refresh, clearError } = useApplications();
  const { edit, flashes } = useEditFeedback();
  const wide = useMediaQuery('(min-width: 768px)');
  const reduced = useReducedMotion();
  const reveal = useFirstReveal(initialLoad) && !reduced;
  const today = todayISO();
  const tabsId = useId();

  const [params, setParams] = useSearchParams();
  const urlSearch = params.get('q') ?? '';
  const status = asStatus(params.get('status'));
  const source = params.get('source') || 'all';
  const sort = asSort(params.get('sort'));

  const setParam = useCallback(
    (key: string, value: string, fallback: string) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value === fallback) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  // Search filters instantly on the local value; the URL follows after a short debounce.
  const [search, setSearch] = useState(urlSearch);
  const written = useRef(urlSearch);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    // The URL changed from outside (back/forward, a pasted link): follow it.
    if (urlSearch === written.current) return;
    clearTimeout(timer.current);
    written.current = urlSearch;
    setSearch(urlSearch);
  }, [urlSearch]);

  const onSearch = (value: string) => {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      written.current = value.trim();
      setParam('q', value.trim(), '');
    }, SEARCH_DEBOUNCE_MS);
  };

  const clearFilters = () => {
    clearTimeout(timer.current);
    written.current = '';
    setSearch('');
    setParams({}, { replace: true });
  };

  // Rows edited here stay visible while these filters stand, even if the edit no longer matches,
  // so a row never vanishes under the cursor. Any filter or sort change (or a reload) drops them.
  const filterKey = JSON.stringify([search.trim(), status, source, sort]);
  const [pins, setPins] = useState(NO_PINS);
  useEffect(() => {
    if (!loading) setPins(NO_PINS);
  }, [loading]);
  const pinned = pins.key === filterKey ? pins.ids : NO_PINS.ids;

  const onEdit = (id: string, action: EditAction) => {
    setPins((p) => ({ key: filterKey, ids: new Set([...(p.key === filterKey ? p.ids : []), id]) }));
    edit(id, action);
  };

  // Search and source narrow every tab; the tab then picks a status.
  const inTabs = useMemo(() => filterRows(rows, { search, status: 'all', source, sort }), [rows, search, source, sort]);
  const counts = useMemo(() => {
    const c = Object.fromEntries([['all', inTabs.length], ...STATUSES.map((s) => [s, 0])]) as Record<StatusTab, number>;
    for (const r of inTabs) c[r.status]++;
    return c;
  }, [inTabs]);
  const matched = useMemo(() => (status === 'all' ? inTabs : inTabs.filter((r) => r.status === status)), [inTabs, status]);
  const visible = useMemo(() => {
    if (pinned.size === 0) return matched;
    const ids = new Set(matched.map((r) => r.id));
    return filterRows(rows, { search: '', status: 'all', source: 'all', sort }).filter((r) => ids.has(r.id) || pinned.has(r.id));
  }, [matched, pinned, rows, sort]);

  const sources = useMemo(() => {
    const set = new Set(rows.map((r) => r.source).filter(Boolean));
    if (source !== 'all') set.add(source); // a shared link's source still shows as selected
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [rows, source]);

  const filtered = !!search.trim() || status !== 'all' || source !== 'all';
  const onlyStatus = status !== 'all' && !search.trim() && source === 'all';
  const loadFailed = !!error && rows.length === 0;
  const List = wide ? ApplicationsTable : ApplicationCards;

  let body;
  if (initialLoad) body = <ApplicationsSkeleton cards={!wide} />;
  else if (loadFailed) body = null;
  else if (rows.length === 0)
    body = (
      <Card>
        <NoApplicationsYet />
      </Card>
    );
  else
    body = (
      <div className={`flex flex-col gap-3 ${reveal ? 'animate-fade-in' : ''}`}>
        <p aria-live="polite" className="text-sm text-muted-foreground tabular">
          {filtered ? `${visible.length} of ${plural(rows.length)}` : plural(rows.length)}
        </p>
        {visible.length === 0 ? (
          <Card>
            {onlyStatus ? (
              <EmptyState
                icon={Inbox}
                title={`No ${status} applications`}
                description={`Applications show up here once their status is ${status}.`}
                action={<Button onClick={clearFilters}>Show all</Button>}
              />
            ) : (
              <EmptyState
                icon={SearchX}
                title="No applications match these filters"
                description="Try another search or filter, or clear them to see everything."
                action={<Button onClick={clearFilters}>Clear filters</Button>}
              />
            )}
          </Card>
        ) : (
          <List rows={visible} today={today} onEdit={onEdit} flashes={flashes} />
        )}
      </div>
    );

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Applications</h1>
      <ErrorBanner error={error} onRetry={() => void refresh()} onDismiss={clearError} />
      {!loadFailed && (
        <div className="flex flex-col gap-4">
          {(initialLoad || rows.length > 0) && (
            <Toolbar
              search={search}
              source={source}
              sort={sort}
              sources={sources}
              onSearch={onSearch}
              onSource={(v) => setParam('source', v, 'all')}
              onSort={(v) => setParam('sort', v, 'date_desc')}
            />
          )}
          {!initialLoad && rows.length > 0 ? (
            <div className="flex flex-col gap-4">
              <StatusTabs idBase={tabsId} value={status} counts={counts} onChange={(v) => setParam('status', v, 'all')} />
              <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={statusTabId(tabsId, status)}>
                {body}
              </div>
            </div>
          ) : (
            body
          )}
        </div>
      )}
    </div>
  );
}

/** The page, with its rows able to open an application's details (`?app=`). */
export function Applications() {
  return (
    <DetailsProvider>
      <ApplicationsPage />
    </DetailsProvider>
  );
}
