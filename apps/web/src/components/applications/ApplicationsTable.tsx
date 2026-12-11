import { useRef } from 'react';
import type { Application, EditAction } from '@jat/shared';
import { formatDay } from '../../format';
import { detailsClick, useOpenDetails } from '../details/detailsContext';
import { RowActions } from '../RowActions';
import { useRollbackFlash } from '../rowActions/useEditFeedback';
import { StatusBadge } from '../ui/StatusBadge';
import { CompanyLink, DateText, detailsLine, followUpDue } from './rowParts';

export interface ApplicationListProps {
  rows: Application[];
  today: string;
  onEdit: (id: string, action: EditAction) => void;
  flashes: Record<string, number>;
}

// Hover is painted on the cells so the last row's outer cells can round into the container's corners.
const CELL =
  'h-11 border-b border-border px-3 py-2 align-middle transition-[background-color] duration-(--ds-duration-fast) ease-out first:pl-4 last:pr-2 group-last/row:border-b-0 group-hover/row:bg-surface-sunken group-last/row:first:rounded-bl-lg group-last/row:last:rounded-br-lg';
const HEAD =
  'sticky top-14 z-10 border-b border-border bg-surface-sunken px-3 py-2.5 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase first:rounded-tl-lg first:pl-4 last:rounded-tr-lg last:pr-2';

function Row({ row, today, onEdit, flash }: { row: Application; today: string; onEdit: ApplicationListProps['onEdit']; flash: number }) {
  const ref = useRef<HTMLTableRowElement>(null);
  const openDetails = useOpenDetails();
  useRollbackFlash(ref, flash);
  const details = detailsLine(row);
  // Under 1024 px the Reply and Source columns fold into the secondary line.
  const narrowExtras = [row.source, row.reply_date && `Reply ${formatDay(row.reply_date, today)}`].filter(Boolean).join(' · ');
  const secondary = [narrowExtras, details].filter(Boolean).join(' · ');

  return (
    <tr ref={ref} data-row-id={row.id} onClick={detailsClick(openDetails, row.id)} className={`group/row ${openDetails ? 'cursor-pointer' : ''}`}>
      <td className={CELL}>
        <CompanyLink row={row} />
      </td>
      <td className={CELL}>
        <div className="flex min-w-0 flex-col">
          <span className={`truncate text-sm ${row.role ? '' : 'text-subtle-foreground'}`} title={row.role}>
            {row.role || '—'}
          </span>
          {details && (
            <span className="truncate text-xs text-muted-foreground max-lg:hidden" title={details}>
              {details}
            </span>
          )}
          {secondary && (
            <span className="truncate text-xs text-muted-foreground lg:hidden" title={secondary}>
              {secondary}
            </span>
          )}
        </div>
      </td>
      <td className={CELL}>
        <StatusBadge status={row.status} />
      </td>
      <td className={CELL}>
        <DateText iso={row.date_applied} today={today} />
      </td>
      <td className={`${CELL} max-lg:hidden`}>
        <DateText iso={row.reply_date} today={today} />
      </td>
      <td className={CELL}>
        <DateText iso={row.follow_up_date} today={today} warn={followUpDue(row, today)} />
      </td>
      <td className={`${CELL} max-lg:hidden`}>
        <span className="block truncate text-sm text-muted-foreground" title={row.source}>
          {row.source || '—'}
        </span>
      </td>
      <td className={`${CELL} text-right`}>
        <RowActions row={row} onEdit={(action) => onEdit(row.id, action)} />
      </td>
    </tr>
  );
}

/** The list at ≥ 768 px (§5 Table): sticky header under the top bar, 44 px rows, hover tint. */
export function ApplicationsTable({ rows, today, onEdit, flashes }: ApplicationListProps) {
  return (
    // No overflow clipping: it would trap the row menus and unstick the header. The header's corners round instead.
    <div className="rounded-lg glass-card">
      <table aria-label="Applications" className="w-full table-fixed border-separate border-spacing-0 text-sm">
        <colgroup>
          <col />
          <col />
          <col className="w-34" />
          <col className="w-28" />
          <col className="w-28 max-lg:hidden" />
          <col className="w-28" />
          <col className="w-30 max-lg:hidden" />
          <col className="w-14" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={HEAD}>
              Company
            </th>
            <th scope="col" className={HEAD}>
              Role
            </th>
            <th scope="col" className={HEAD}>
              Status
            </th>
            <th scope="col" className={HEAD}>
              Applied
            </th>
            <th scope="col" className={`${HEAD} max-lg:hidden`}>
              Reply
            </th>
            <th scope="col" className={HEAD}>
              Follow-up
            </th>
            <th scope="col" className={`${HEAD} max-lg:hidden`}>
              Source
            </th>
            <th scope="col" className={HEAD}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.id} row={row} today={today} onEdit={onEdit} flash={flashes[row.id] ?? 0} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
