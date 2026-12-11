import { useRef, type CSSProperties } from 'react';
import { daysBetween, daysWaiting, type Application, type EditAction } from '@jat/shared';
import { canEdit } from '../../data/useApplications';
import { RowActions } from '../RowActions';
import { detailsClick, useOpenDetails } from '../details/detailsContext';
import { useRollbackFlash } from '../rowActions/useEditFeedback';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';

export type AttentionKind = 'followUp' | 'awaiting' | 'saved';

export interface AttentionRowProps {
  kind: AttentionKind;
  row: Application;
  today: string;
  ghostedAfterDays: number;
  onEdit: (id: string, action: EditAction) => void;
  flash: number;
  leaving: boolean;
  /** Extra rows revealed by "Show all" fade in with this delay. */
  enterDelay?: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Meta({ kind, row, today, ghostedAfterDays }: Pick<AttentionRowProps, 'kind' | 'row' | 'today' | 'ghostedAfterDays'>) {
  if (kind === 'followUp') {
    const overdue = daysBetween(row.follow_up_date, today);
    return <span className="shrink-0 text-sm font-medium whitespace-nowrap text-warning tabular">{overdue <= 0 ? 'Due today' : `${plural(overdue, 'day')} overdue`}</span>;
  }
  if (kind === 'awaiting') {
    const days = daysWaiting(row, today);
    // Past the ghosted threshold the wait turns amber: the oldest silences stand out at a glance.
    return (
      <span className={`shrink-0 text-sm whitespace-nowrap tabular ${days > ghostedAfterDays ? 'font-medium text-warning' : 'text-muted-foreground'}`}>
        {plural(days, 'day')}
      </span>
    );
  }
  return null;
}

/** 48 px row: company · role, meta on the right, then the actions (§5 AttentionRow). */
export function AttentionRow({ kind, row, today, ghostedAfterDays, onEdit, flash, leaving, enterDelay }: AttentionRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  useRollbackFlash(ref, flash);
  const edit = (action: EditAction) => onEdit(row.id, action);
  const openDetails = useOpenDetails();
  // Fill `backwards` only: a filled opacity animation keeps a stacking context for as long as the
  // list stays expanded, trapping this row's ⋯ menu under the rows after it.
  const style: CSSProperties | undefined =
    enterDelay === undefined ? undefined : { animationDelay: `${enterDelay}ms`, animationFillMode: 'backwards' };

  return (
    <li className="presence-row" data-key={row.id} data-leaving={leaving || undefined} inert={leaving}>
      <div className={enterDelay === undefined ? '' : 'animate-fade-in'} style={style}>
        <div
          ref={ref}
          data-row-id={row.id}
          onClick={detailsClick(openDetails, row.id)}
          className={`-mx-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 transition-[background-color] duration-(--ds-duration-fast) ease-out hover:bg-surface-sunken ${openDetails ? 'cursor-pointer' : ''}`}
        >
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
            <span className="max-w-full shrink-0 truncate font-medium" title={row.company}>
              {row.company || 'Untitled'}
            </span>
            {row.role && (
              <>
                <span aria-hidden className="hidden text-subtle-foreground sm:inline">
                  ·
                </span>
                <span className="min-w-0 truncate text-sm text-muted-foreground" title={row.role}>
                  {row.role}
                </span>
              </>
            )}
          </div>
          {kind === 'followUp' && <StatusBadge status={row.status} className="max-sm:hidden" />}
          <Meta kind={kind} row={row} today={today} ghostedAfterDays={ghostedAfterDays} />
          {kind === 'saved' && (
            <Button size="sm" disabled={!canEdit(row)} onClick={() => edit({ kind: 'markApplied' })}>
              Mark as applied
            </Button>
          )}
          <RowActions row={row} onEdit={edit} />
        </div>
      </div>
    </li>
  );
}
