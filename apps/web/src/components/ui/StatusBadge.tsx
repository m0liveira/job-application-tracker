import type { Status } from '@jat/shared';
import { Bookmark, Check, ChevronDown, Ghost } from 'lucide-react';

// Full class names so Tailwind can see them (§3 Status colours).
const STYLES: Record<Status, string> = {
  Saved: 'bg-status-saved-bg text-status-saved-fg',
  Applied: 'bg-status-applied-bg text-status-applied-fg',
  Screening: 'bg-status-screening-bg text-status-screening-fg',
  Interviewing: 'bg-status-interviewing-bg text-status-interviewing-fg',
  Offer: 'bg-status-offer-bg text-status-offer-fg',
  Accepted: 'bg-status-accepted-bg text-status-accepted-fg',
  Rejected: 'bg-status-rejected-bg text-status-rejected-fg',
  // Dashed border tells it apart from Saved, which shares the slate hue.
  Withdrawn: 'border border-dashed border-border-strong bg-status-withdrawn-bg text-status-withdrawn-fg',
  Ghosted: 'bg-status-ghosted-bg text-status-ghosted-fg',
};

const GLYPH = { size: 12, strokeWidth: 2, 'aria-hidden': true } as const;

function Marker({ status }: { status: Status }) {
  if (status === 'Saved') return <Bookmark {...GLYPH} />;
  if (status === 'Accepted') return <Check {...GLYPH} strokeWidth={2.5} />;
  if (status === 'Ghosted') return <Ghost {...GLYPH} />;
  return <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />;
}

export interface StatusBadgeProps {
  status: Status;
  /** Trigger look for a status menu: adds a chevron. */
  interactive?: boolean;
  className?: string;
}

/** Status pill: colour + marker + the text label, so status is never colour-only (§8). */
export function StatusBadge({ status, interactive, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex h-(--badge-height) shrink-0 items-center gap-1.5 rounded-full px-(--badge-padding-x) text-xs font-medium whitespace-nowrap transition-[background-color,color] duration-(--ds-duration-fast) ease-out ${STYLES[status]} ${className}`}
    >
      <Marker status={status} />
      {status}
      {interactive && <ChevronDown {...GLYPH} className="-mr-0.5 opacity-70" />}
    </span>
  );
}
