import { useRef, type ReactNode } from 'react';
import type { Application } from '@jat/shared';
import { detailsClick, useOpenDetails } from '../details/detailsContext';
import { RowActions } from '../RowActions';
import { useRollbackFlash } from '../rowActions/useEditFeedback';
import { StatusBadge } from '../ui/StatusBadge';
import type { ApplicationListProps } from './ApplicationsTable';
import { CompanyLink, DateText, detailsLine, followUpDue } from './rowParts';

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </div>
  );
}

function ApplicationCard({
  row,
  today,
  onEdit,
  flash,
}: {
  row: Application;
  today: string;
  onEdit: ApplicationListProps['onEdit'];
  flash: number;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const openDetails = useOpenDetails();
  useRollbackFlash(ref, flash);
  const details = detailsLine(row);

  return (
    <li
      ref={ref}
      aria-label={row.company || 'Untitled'}
      data-row-id={row.id}
      onClick={detailsClick(openDetails, row.id)}
      className={`group/row flex flex-col gap-3 rounded-lg glass-card p-4 ${openDetails ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col pt-0.5">
          <CompanyLink row={row} />
          {row.role && (
            <span className="truncate text-sm text-muted-foreground" title={row.role}>
              {row.role}
            </span>
          )}
        </div>
        <RowActions row={row} onEdit={(action) => onEdit(row.id, action)} />
      </div>
      {details && (
        <p className="-mt-1 truncate text-xs text-muted-foreground" title={details}>
          {details}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <StatusBadge status={row.status} />
        <span className="truncate text-sm text-muted-foreground" title={row.source}>
          {row.source}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-3 border-t border-border pt-3">
        <Meta label="Applied">
          <DateText iso={row.date_applied} today={today} />
        </Meta>
        <Meta label="Reply">
          <DateText iso={row.reply_date} today={today} />
        </Meta>
        <Meta label="Follow-up">
          <DateText iso={row.follow_up_date} today={today} warn={followUpDue(row, today)} />
        </Meta>
      </dl>
    </li>
  );
}

/** The list under 768 px: the same data and actions as stacked cards (§4). */
export function ApplicationCards({ rows, today, onEdit, flashes }: ApplicationListProps) {
  return (
    <ul aria-label="Applications" className="flex flex-col gap-3">
      {rows.map((row) => (
        <ApplicationCard key={row.id} row={row} today={today} onEdit={onEdit} flash={flashes[row.id] ?? 0} />
      ))}
    </ul>
  );
}
