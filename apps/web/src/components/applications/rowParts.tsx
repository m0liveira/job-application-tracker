import { ExternalLink } from 'lucide-react';
import { TERMINAL_STATUSES, type Application } from '@jat/shared';
import { formatDay } from '../../format';
import { TOUCH_TARGET } from '../ui/Button';
import { ICON } from '../ui/icon';

/** Only web links become anchors: a `javascript:` value typed into the sheet must never run. */
export const safeHref = (link: string) => (/^https?:\/\//i.test(link.trim()) ? link.trim() : undefined);

/** The company as the posting link (new tab); the external-link icon shows on row hover or focus (§5 Table). */
export function CompanyLink({ row, className = '' }: { row: Application; className?: string }) {
  const name = row.company || 'Untitled';
  const href = safeHref(row.link);
  if (!href) {
    return (
      <span className={`flex min-h-8 items-center font-medium ${className}`} title={row.company}>
        <span className="truncate">{name}</span>
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={row.company}
      className={`inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-sm ${TOUCH_TARGET} font-medium text-foreground transition-[color] duration-(--ds-duration-fast) ease-out hover:text-primary ${className}`}
    >
      <span className="truncate">{name}</span>
      <ExternalLink
        {...ICON}
        size={14}
        className="shrink-0 text-muted-foreground opacity-0 transition-opacity duration-(--ds-duration-fast) ease-out group-hover/row:opacity-100 group-focus-within/row:opacity-100 pointer-coarse:opacity-100"
      />
    </a>
  );
}

/** Location · salary · notes, the secondary line under the role. */
export const detailsLine = (row: Application) => [row.location, row.salary_range, row.notes].filter(Boolean).join(' · ');

export const followUpDue = (row: Application, today: string) =>
  !!row.follow_up_date && row.follow_up_date <= today && !TERMINAL_STATUSES.includes(row.status);

/** A table/card date: mono, tabular, "—" when blank (§3, §7). */
export function DateText({ iso, today, warn = false }: { iso: string; today: string; warn?: boolean }) {
  return (
    <span
      className={`font-mono text-sm whitespace-nowrap tabular ${!iso ? 'text-subtle-foreground' : warn ? 'font-medium text-warning' : 'text-foreground'}`}
    >
      {formatDay(iso, today)}
      {warn && <span className="sr-only"> (due)</span>}
    </span>
  );
}
