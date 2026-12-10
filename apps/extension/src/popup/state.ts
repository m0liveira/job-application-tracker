import type { Application, TrackerErrorCode } from '@jat/shared';
import { findDuplicate, toggleSaved, type Draft } from './draft';

export type Phase = 'init' | 'setup' | 'loading' | 'preview' | 'saving' | 'saved' | 'duplicate' | 'error';

export interface PopupState {
  phase: Phase;
  webAppUrl: string | null;
  draft: Draft | null;
  /** Rows from list(), kept for the duplicate check; null until they arrive. */
  rows: Application[] | null;
  /** The matching row when the job is already in the tracker (undefined if the server didn't send it). */
  existing?: Application;
  error: TrackerErrorCode | null;
  /** Why the duplicate-check list() failed, when that's worth telling (see LIST_ERRORS_SHOWN). */
  listError: TrackerErrorCode | null;
  /** Whether the last save was forced, so Retry repeats it the same way. */
  force: boolean;
  /** Phase to return to when the setup panel is closed without changes. */
  resume: Phase | null;
}

export type Action =
  | { type: 'needsSetup' }
  | { type: 'openSetup' }
  | { type: 'closeSetup' }
  | { type: 'connect'; url: string; rows?: Application[] }
  | { type: 'tabLoaded'; draft: Draft }
  | { type: 'rowsLoaded'; rows: Application[] }
  | { type: 'listFailed'; code: TrackerErrorCode }
  | { type: 'edit'; field: keyof Draft; value: string }
  | { type: 'toggleSaved'; today: string }
  | { type: 'saveStart'; force: boolean }
  | { type: 'saveOk' }
  | { type: 'saveFailed'; code: TrackerErrorCode; existing?: Application };

export const initialState: PopupState = {
  phase: 'init',
  webAppUrl: null,
  draft: null,
  rows: null,
  error: null,
  listError: null,
  force: false,
  resume: null,
};

/** list() failures the popup shows; others (network, server) stay silent since Save may still work. */
export const LIST_ERRORS_SHOWN: readonly TrackerErrorCode[] = ['schema_mismatch', 'not_tracker', 'unreachable_script'];
/** list() failures that mean Save can't work either: the script is old or the address is wrong. */
export const LIST_ERRORS_BLOCKING: readonly TrackerErrorCode[] = ['schema_mismatch', 'not_tracker'];

/** Only an untouched preview switches to the duplicate notice when the list arrives. */
function withDuplicateCheck(state: PopupState): PopupState {
  if (state.phase !== 'preview' || !state.draft || !state.rows) return state;
  const existing = findDuplicate(state.rows, state.draft.link);
  return existing ? { ...state, phase: 'duplicate', existing } : state;
}

export function reducer(state: PopupState, action: Action): PopupState {
  switch (action.type) {
    case 'needsSetup':
      return { ...state, phase: 'setup', resume: null };
    case 'openSetup':
      return { ...state, phase: 'setup', resume: state.phase };
    case 'closeSetup':
      return state.resume ? { ...state, phase: state.resume, resume: null } : state;
    case 'connect':
      return {
        ...initialState,
        phase: 'loading',
        webAppUrl: action.url,
        rows: action.rows ?? null,
      };
    case 'tabLoaded':
      if (state.phase !== 'loading') return state;
      return withDuplicateCheck({ ...state, phase: 'preview', draft: action.draft });
    case 'rowsLoaded':
      return withDuplicateCheck({ ...state, rows: action.rows });
    case 'listFailed':
      return LIST_ERRORS_SHOWN.includes(action.code) ? { ...state, listError: action.code } : state;
    case 'edit': {
      if (!state.draft) return state;
      const next = { ...state, draft: { ...state.draft, [action.field]: action.value } };
      if (action.field !== 'link' || (state.phase !== 'preview' && state.phase !== 'duplicate')) return next;
      // A new link gets a fresh duplicate check; the old verdict no longer applies.
      return withDuplicateCheck({ ...next, phase: 'preview', existing: undefined });
    }
    case 'toggleSaved':
      if (!state.draft) return state;
      return { ...state, draft: toggleSaved(state.draft, action.today) };
    case 'saveStart':
      return { ...state, phase: 'saving', force: action.force, error: null };
    case 'saveOk':
      return { ...state, phase: 'saved', error: null };
    case 'saveFailed':
      if (action.code === 'duplicate') {
        return { ...state, phase: 'duplicate', existing: action.existing ?? state.existing, error: null };
      }
      return { ...state, phase: 'error', error: action.code };
  }
}
