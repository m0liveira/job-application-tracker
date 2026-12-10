import { useCallback, useEffect, useReducer, useRef, type FormEvent } from 'react';
import { CircleAlert, CornerDownLeft, RotateCw } from 'lucide-react';
import { canonicalizeLink, todayISO, TrackerError, TRACKER_ERROR_MESSAGES } from '@jat/shared';
import type { Application, TrackerClient } from '@jat/shared';
import type { Extracted } from '../extract/index';
import { buildDraft } from './draft';
import { initialState, LIST_ERRORS_BLOCKING, reducer } from './state';
import { DuplicateNotice } from './components/DuplicateNotice';
import { Header } from './components/Header';
import { Preview } from './components/Preview';
import { PreviewSkeleton } from './components/PreviewSkeleton';
import { SavedState } from './components/SavedState';
import { SetupPanel } from './components/SetupPanel';
import { Button, ICON } from './components/ui';

export interface TabInfo {
  url: string;
  extracted: Extracted | null;
}

export interface PopupDeps {
  getTabInfo: () => Promise<TabInfo>;
  storage: { get: () => Promise<string | null>; set: (url: string) => Promise<void> };
  makeClient: (url: string) => TrackerClient;
  today?: () => string;
  close?: () => void;
}

export function App({ deps }: { deps: PopupDeps }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const client = useRef<TrackerClient | null>(null);
  const today = deps.today ?? (() => todayISO());
  const close = deps.close ?? (() => window.close());
  const { phase, draft } = state;

  /** Start the preview: extraction and the duplicate-check list() run in parallel. */
  const load = useCallback(
    (url: string, rows?: Application[]) => {
      const c = deps.makeClient(url);
      client.current = c;
      dispatch({ type: 'connect', url, rows });
      if (!rows) {
        c.list().then(
          (r) => dispatch({ type: 'rowsLoaded', rows: r }),
          (err) => dispatch({ type: 'listFailed', code: err instanceof TrackerError ? err.code : 'server' }),
        );
      }
      deps
        .getTabInfo()
        .catch((): TabInfo => ({ url: '', extracted: null }))
        .then((info) => dispatch({ type: 'tabLoaded', draft: buildDraft(info.extracted ?? {}, info.url, (deps.today ?? todayISO)()) }));
    },
    [deps],
  );

  useEffect(() => {
    let live = true;
    deps.storage.get().then(
      (url) => live && (url ? load(url) : dispatch({ type: 'needsSetup' })),
      () => live && dispatch({ type: 'needsSetup' }),
    );
    return () => {
      live = false;
    };
  }, [deps, load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // An old script or a wrong address can't take a save either: say so up front and don't try.
  const blocked = state.listError !== null && LIST_ERRORS_BLOCKING.includes(state.listError);

  async function save(force: boolean) {
    if (!draft || !client.current || blocked) return;
    dispatch({ type: 'saveStart', force });
    try {
      await client.current.add({ ...draft, link: canonicalizeLink(draft.link) }, force ? { force: true } : undefined);
      dispatch({ type: 'saveOk' });
    } catch (err) {
      const e = err instanceof TrackerError ? err : new TrackerError('server');
      dispatch({ type: 'saveFailed', code: e.code, existing: e.existing });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (phase === 'preview') void save(false);
    else if (phase === 'error') void save(state.force);
  }

  const saving = phase === 'saving';
  const alert = (phase === 'error' && state.error) || state.listError;
  const showDuplicate = phase === 'duplicate' || (saving && state.force);

  return (
    <div className="flex max-h-140 w-(--popup-width) animate-fade-in flex-col bg-surface text-foreground">
      <Header
        title={phase === 'setup' ? 'Job Tracker' : 'Save application'}
        source={phase !== 'setup' ? draft?.source : undefined}
        onSettings={['preview', 'duplicate', 'error', 'saved'].includes(phase) ? () => dispatch({ type: 'openSetup' }) : undefined}
      />

      {phase === 'setup' && (
        <SetupPanel
          initialUrl={state.webAppUrl ?? ''}
          test={(url) => deps.makeClient(url).list()}
          onConnected={async (url, rows) => {
            await deps.storage.set(url);
            load(url, rows);
          }}
          onBack={state.resume ? () => dispatch({ type: 'closeSetup' }) : undefined}
        />
      )}

      {phase === 'loading' && <PreviewSkeleton />}

      {phase === 'saved' && draft && <SavedState draft={draft} />}

      {draft && ['preview', 'saving', 'duplicate', 'error'].includes(phase) && (
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Scroll on a div: a <fieldset> doesn't clip its overflow reliably. */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <fieldset disabled={saving} className="min-w-0">
              <legend className="sr-only">Application details</legend>
              <Preview
                draft={draft}
                onEdit={(field, value) => dispatch({ type: 'edit', field, value })}
                onToggle={() => dispatch({ type: 'toggleSaved', today: today() })}
              />
            </fieldset>
          </div>

          <footer className="flex shrink-0 flex-col gap-3 border-t border-border px-4 py-3">
            {alert && (
              <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-pretty text-danger">
                <CircleAlert {...ICON} className="mt-0.5 shrink-0" />
                <p>{TRACKER_ERROR_MESSAGES[alert]}</p>
              </div>
            )}
            {showDuplicate ? (
              <DuplicateNotice
                existing={state.existing}
                today={today()}
                saving={saving}
                onSaveAnyway={() => void save(true)}
                onCancel={close}
              />
            ) : (
              <div className="flex justify-end gap-2">
                <Button onClick={close}>Cancel</Button>
                {phase === 'error' ? (
                  <Button type="submit" variant="primary" disabled={blocked} icon={<RotateCw {...ICON} />}>
                    Retry
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" disabled={blocked} loading={saving}>
                    Save
                    <kbd aria-hidden className="-mr-1 inline-flex items-center opacity-70">
                      <CornerDownLeft {...ICON} size={14} />
                    </kbd>
                  </Button>
                )}
              </div>
            )}
          </footer>
        </form>
      )}
    </div>
  );
}
