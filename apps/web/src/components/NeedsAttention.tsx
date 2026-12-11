import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { awaitingReply, followUpsDue, savedToApply, type Application, type EditAction } from '@jat/shared';
import { useReducedMotion } from '../motion';
import { AttentionRow, type AttentionKind } from './attention/AttentionRow';
import { usePresence } from './attention/usePresence';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const LIMIT = 5;
const STAGGER_MS = 30;
const MAX_STAGGER = 8;
/** 200 ms exit + 200 ms track close starting at 150 ms (see `presence-row` in styles.css). */
const EXIT_MS = 350;

const LISTS: { kind: AttentionKind; title: string }[] = [
  { kind: 'followUp', title: 'Follow-ups due' },
  { kind: 'awaiting', title: 'Awaiting reply' },
  { kind: 'saved', title: 'Saved to apply' },
];

interface ListProps {
  kind: AttentionKind;
  title: string;
  rows: Application[];
  today: string;
  ghostedAfterDays: number;
  onEdit: (id: string, action: EditAction) => void;
  flashes: Record<string, number>;
  className?: string;
  style?: CSSProperties;
}

function AttentionList({ kind, title, rows, today, ghostedAfterDays, onEdit, flashes, className, style }: ListProps) {
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const entries = usePresence(rows, (r) => r.id, reduced ? 0 : EXIT_MS);
  const listRef = useRef<HTMLUListElement>(null);
  const visible = expanded ? entries : entries.slice(0, LIMIT);

  // A row that leaves (inert) drops keyboard focus to <body>: park it on the list instead.
  const focusedKey = useRef<string | null>(null);
  useEffect(() => {
    const leavingKeys = entries.filter((e) => e.leaving).map((e) => e.key);
    const lost = document.activeElement === document.body || listRef.current?.querySelector('[data-leaving]')?.contains(document.activeElement);
    if (focusedKey.current && leavingKeys.includes(focusedKey.current) && lost) listRef.current?.focus({ preventScroll: true });
  }, [entries]);

  // Nothing to show: leave the card out (only once a leaving last row has finished its exit).
  if (entries.length === 0) return null;

  return (
    <Card title={title} count={rows.length} aria-label={title} className={className} style={style}>
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-label={title}
        className="flex flex-col outline-none"
        onFocus={(e) => {
          focusedKey.current = (e.target as HTMLElement).closest('li')?.dataset.key ?? null;
        }}
        onBlur={(e) => {
          // Focus moved somewhere else on purpose; a null relatedTarget may be the inert row dropping it.
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) focusedKey.current = null;
        }}
      >
        {visible.map((e, i) => (
          <AttentionRow
            key={e.key}
            kind={kind}
            row={e.item}
            today={today}
            ghostedAfterDays={ghostedAfterDays}
            onEdit={onEdit}
            flash={flashes[e.key] ?? 0}
            leaving={e.leaving}
            enterDelay={expanded && i >= LIMIT ? Math.min(i - LIMIT, MAX_STAGGER - 1) * STAGGER_MS : undefined}
          />
        ))}
      </ul>
      {rows.length > LIMIT && (
        <Button variant="ghost" size="sm" className="mt-2 -ml-2" aria-expanded={expanded} onClick={() => setExpanded((x) => !x)}>
          {expanded ? 'Show less' : `Show all (${rows.length})`}
        </Button>
      )}
    </Card>
  );
}

export interface NeedsAttentionProps {
  rows: Application[];
  today: string;
  ghostedAfterDays: number;
  onEdit: (id: string, action: EditAction) => void;
  flashes: Record<string, number>;
  /** Per-card style, for the first-load stagger. */
  sectionStyle?: (index: number) => { className?: string; style?: CSSProperties };
}

/**
 * Follow-ups due and awaiting reply side by side (≥ 768), saved to apply full width below (§4).
 * Empty lists are left out and the one beside them takes the whole row; all empty shows one all-clear card.
 */
export function NeedsAttention({ rows, today, sectionStyle, ...rest }: NeedsAttentionProps) {
  const lists = useMemo(
    () => ({ followUp: followUpsDue(rows, today), awaiting: awaitingReply(rows), saved: savedToApply(rows) }),
    [rows, today],
  );
  if (lists.followUp.length + lists.awaiting.length + lists.saved.length === 0) {
    const motion = sectionStyle?.(0) ?? {};
    return (
      <Card className={motion.className} style={motion.style}>
        <p className="flex min-h-12 items-center text-sm text-muted-foreground">Nothing needs you right now. Nice.</p>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap lg:gap-6">
      {LISTS.map((l, i) => {
        const motion = sectionStyle?.(i) ?? {};
        return (
          <AttentionList
            key={l.kind}
            {...l}
            {...rest}
            rows={lists[l.kind]}
            today={today}
            className={`min-w-0 ${l.kind === 'saved' ? 'md:basis-full' : 'md:flex-1 md:basis-0'} ${motion.className ?? ''}`}
            style={motion.style}
          />
        );
      })}
    </div>
  );
}
