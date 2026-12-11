import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ExternalLink, X } from 'lucide-react';
import { daysBetween, isISODate, todayISO, type Application } from '@jat/shared';
import { formatDay } from '../../format';
import { useApplications } from '../../data/useApplications';
import { followUpDue, safeHref } from '../applications/rowParts';
import { RowActions } from '../RowActions';
import { useEditFeedback } from '../rowActions/useEditFeedback';
import { buttonClass, IconButton } from '../ui/Button';
import { ICON } from '../ui/icon';
import { StatusBadge } from '../ui/StatusBadge';
import { DetailsContext, type OpenDetails } from './detailsContext';

const PARAM = 'app';
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm break-words">{children}</dd>
    </div>
  );
}

const Blank = () => <span className="text-subtle-foreground">—</span>;
const text = (value: string) => (value.trim() ? value : <Blank />);

function DateLine({ iso, today, note, warn }: { iso: string; today: string; note?: string; warn?: boolean }) {
  if (!iso) return <Blank />;
  return (
    <>
      <span className={`font-mono tabular ${warn ? 'font-medium text-warning' : ''}`}>{formatDay(iso, today)}</span>
      {note && <span className="text-muted-foreground"> · {note}</span>}
    </>
  );
}

function Details({ row, today, titleId, onClose }: { row: Application; today: string; titleId: string; onClose(): void }) {
  const { edit } = useEditFeedback();
  const href = safeHref(row.link);
  const applied = isISODate(row.date_applied);
  const sinceApplied = applied ? daysBetween(row.date_applied, today) : null;
  const replyAfter = applied && isISODate(row.reply_date) ? daysBetween(row.date_applied, row.reply_date) : null;
  const due = followUpDue(row, today);

  return (
    <div className="flex max-h-[inherit] flex-col">
      <header className="flex items-start gap-2 border-b border-border/60 px-5 pt-4 pb-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight break-words">
            {row.company || 'Untitled'}
          </h2>
          {row.role && <p className="text-sm text-muted-foreground break-words">{row.role}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={row.status} />
            {row.furthest_status !== row.status && row.status !== 'Saved' && (
              <span className="text-xs text-muted-foreground">Got as far as {row.furthest_status}</span>
            )}
          </div>
        </div>
        <RowActions row={row} onEdit={(action) => edit(row.id, action)} />
        <IconButton label="Close" data-details-close onClick={onClose}>
          <X {...ICON} />
        </IconButton>
      </header>

      <div className="flex flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Field label="Applied">
            <DateLine
              iso={row.date_applied}
              today={today}
              note={sinceApplied === null ? undefined : sinceApplied === 0 ? 'today' : `${plural(sinceApplied, 'day')} ago`}
            />
          </Field>
          <Field label="Reply">
            <DateLine iso={row.reply_date} today={today} note={replyAfter === null ? undefined : `${plural(replyAfter, 'day')} after applying`} />
          </Field>
          <Field label="Follow-up">
            <DateLine iso={row.follow_up_date} today={today} warn={due} note={due ? (row.follow_up_date === today ? 'due today' : 'overdue') : undefined} />
          </Field>
          <Field label="Interview stage">{text(row.interview_stage)}</Field>
          <Field label="Source">{text(row.source)}</Field>
          <Field label="Location">{text(row.location)}</Field>
          <Field label="Salary">{text(row.salary_range)}</Field>
        </dl>
        <section aria-label="Notes" className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">Notes</h3>
          {row.notes.trim() ? (
            <p className="rounded-md bg-surface-sunken/70 px-3 py-2 text-sm whitespace-pre-wrap break-words">{row.notes}</p>
          ) : (
            <p className="text-sm text-subtle-foreground">No notes yet. Add some from the ⋯ menu.</p>
          )}
        </section>
      </div>

      {href && (
        <footer className="flex justify-end border-t border-border/60 px-5 py-3">
          <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
            Open posting
            <ExternalLink {...ICON} size={16} />
          </a>
        </footer>
      )}
    </div>
  );
}

/**
 * Details of one application in a modal (§5 Application details). The open id lives in the URL as
 * `?app=`, so Back closes it and a link opens it. Mount once per page, around its rows.
 */
export function DetailsProvider({ children }: { children: ReactNode }) {
  const { rows, initialLoad } = useApplications();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const id = params.get(PARAM);
  const row = id ? rows.find((r) => r.id === id) : undefined;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<{ id: string; el: Element | null } | null>(null);
  const titleId = useId();
  // The last row shown stays rendered while the dialog animates out.
  const [shown, setShown] = useState<Application | undefined>(row);
  if (row && row !== shown) setShown(row);

  const open = useCallback<OpenDetails>(
    (next, from) => {
      returnTo.current = { id: next, el: from ?? document.activeElement };
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.set(PARAM, next);
          return p;
        },
        { state: { details: true } },
      );
    },
    [setParams],
  );

  const close = useCallback(() => {
    // Opened from here: step back, so Back after closing doesn't reopen it. Opened from a link: just drop the param.
    if ((location.state as { details?: boolean } | null)?.details) navigate(-1);
    else
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.delete(PARAM);
          return p;
        },
        { replace: true },
      );
  }, [location.state, navigate, setParams]);

  // An id that isn't in the sheet (deleted, or a stale link): drop it once the rows are in.
  useEffect(() => {
    if (id && !initialLoad && !row) {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.delete(PARAM);
          return p;
        },
        { replace: true },
      );
    }
  }, [id, initialLoad, row, setParams]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (row && !dialog.open) {
      dialog.showModal();
      // Start on Close: browsers differ on where showModal puts focus, and it keeps the ⋯ menu from opening by accident.
      dialog.querySelector<HTMLElement>('[data-details-close]')?.focus();
    }
    if (!row && dialog.open) {
      dialog.close();
      const back = returnTo.current;
      returnTo.current = null;
      // Back to where it was opened from: the ⋯ button for "View details", otherwise the row's ⋯ button
      // (a click on the row itself leaves focus on <main>, which would lose the reader's place).
      const rowEl = back && [...document.querySelectorAll<HTMLElement>('[data-row-id]')].find((el) => el.dataset.rowId === back.id);
      const target =
        back?.el instanceof HTMLElement && back.el.isConnected && rowEl?.contains(back.el)
          ? back.el
          : (rowEl?.querySelector<HTMLElement>('[aria-haspopup="menu"]') ?? null);
      target?.focus();
    }
  }, [row]);

  return (
    <DetailsContext.Provider value={open}>
      {children}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(e) => {
          e.preventDefault(); // close through the URL, so the address and the dialog agree
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // a click on the backdrop
        }}
        className="details-dialog glass-popover border border-border/60 text-foreground shadow-popover"
      >
        {/* Already open: the ⋯ menu in here shouldn't offer "View details". */}
        <DetailsContext.Provider value={null}>
          {shown && <Details row={row ?? shown} today={todayISO()} titleId={titleId} onClose={close} />}
        </DetailsContext.Provider>
      </dialog>
    </DetailsContext.Provider>
  );
}
