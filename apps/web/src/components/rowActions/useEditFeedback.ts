import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { TRACKER_ERROR_MESSAGES, TrackerError, type EditAction } from '@jat/shared';
import { useApplications } from '../../data/useApplications';
import { useToast } from '../ui/Toast';

export interface EditFeedback {
  /** Runs an optimistic edit; on failure toasts (with Retry) and flashes the row. Never rejects. */
  edit(id: string, action: EditAction): void;
  /** Bumps each time an edit to that row is rolled back; rows pass it to useRollbackFlash. */
  flashes: Record<string, number>;
}

/** Shared by the dashboard lists and the applications table (Task 14). */
export function useEditFeedback(): EditFeedback {
  const { edit: applyEdit, clearError } = useApplications();
  const toast = useToast();
  const [flashes, setFlashes] = useState<Record<string, number>>({});

  const edit = useCallback(
    (id: string, action: EditAction) => {
      applyEdit(id, action).catch((e: unknown) => {
        const code = e instanceof TrackerError ? e.code : 'server';
        setFlashes((f) => ({ ...f, [id]: (f[id] ?? 0) + 1 }));
        toast({
          message: `Couldn't save — change undone. ${TRACKER_ERROR_MESSAGES[code]}`,
          action: { label: 'Retry', onClick: () => edit(id, action) },
        });
        // The toast reports it; keep the page banner for load errors and an outdated script.
        if (code !== 'schema_mismatch') clearError();
      });
    },
    [applyEdit, clearError, toast],
  );

  return { edit, flashes };
}

const FLASH_MS = 600;

/** Plays the rollback flash (danger-soft -> transparent, 600 ms ease-out, §6) each time `count` goes up. */
export function useRollbackFlash(ref: RefObject<HTMLElement | null>, count: number) {
  const seen = useRef(count);
  useEffect(() => {
    if (count === seen.current) return;
    seen.current = count;
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;
    const styles = getComputedStyle(document.documentElement);
    el.animate(
      [{ backgroundColor: styles.getPropertyValue('--ds-color-danger-soft').trim() }, { backgroundColor: 'transparent' }],
      // A colour change, not movement: it stays under reduced motion.
      { duration: FLASH_MS, easing: styles.getPropertyValue('--ds-ease-out').trim() || 'ease-out' },
    );
  }, [ref, count]);
}
