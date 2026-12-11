import { useId, type CSSProperties } from 'react';
import type { Stats } from '@jat/shared';
import { useCountUp } from '../motion';

interface TileProps {
  label: string;
  /** null shows "—" (§5 StatTile). */
  value: number | null;
  unit?: (value: number) => string;
  decimals?: number;
  sub: string;
  countUp: boolean;
  className?: string;
}

const round = (n: number, decimals: number) => Number(n.toFixed(decimals));

function Tile({ label, value, unit, decimals = 0, sub, countUp, className = '' }: TileProps) {
  const id = useId();
  const shown = useCountUp(value ?? 0, countUp && value !== null);
  const final = value === null ? '—' : `${round(value, decimals)}${unit ? unit(value) : ''}`;

  return (
    <div
      role="group"
      aria-labelledby={id}
      className={`flex flex-col gap-2 rounded-lg glass-card p-(--card-padding) md:p-4 lg:p-(--card-padding) ${className}`}
    >
      <p id={id} className="text-sm text-muted-foreground">
        {label}
      </p>
      <p className="text-2xl leading-none font-semibold tracking-tight tabular">
        <span className="sr-only">{final}</span>
        {/* Keyed by the final value: a refresh that changes it cross-fades (150 ms) instead of counting. */}
        <span key={final} aria-hidden className="animate-fade-in">
          {value === null ? (
            <span className="text-subtle-foreground">—</span>
          ) : (
            <>
              {round(shown, value % 1 === 0 ? 0 : decimals)}
              {unit && <span className="text-md font-medium whitespace-pre text-muted-foreground">{unit(value)}</span>}
            </>
          )}
        </span>
      </p>
      <p className="mt-auto text-xs text-pretty text-muted-foreground">{sub}</p>
    </div>
  );
}

export interface StatTilesProps {
  stats: Stats;
  ghostedAfterDays: number;
  /** First load only: values count up from 0 (§6). */
  countUp: boolean;
  className?: string;
  style?: CSSProperties;
}

const days = (n: number) => (n === 1 ? ' day' : ' days');

/**
 * Up to five tiles in one row (two per row under 768 px, an odd last one spanning both) (§4).
 * A tile with nothing to show yet ("—") is left out and the others widen to fill the row.
 */
export function StatTiles({ stats, ghostedAfterDays, countUp, className = '', style }: StatTilesProps) {
  const { total, responded, responseRate, medianDaysToReply, ghosted, activeInterviews } = stats;
  const tiles: Omit<TileProps, 'countUp' | 'className'>[] = [
    { label: 'Applications', value: total, sub: 'Saved ones not counted' },
    {
      label: 'Response rate',
      value: responseRate === null ? null : responseRate * 100,
      unit: () => '%',
      sub: `${responded} of ${total} heard back`,
    },
    { label: 'Median reply time', value: medianDaysToReply, unit: days, decimals: 1, sub: 'From applying to a reply' },
    { label: 'Ghosted', value: ghosted, sub: `No reply after ${ghostedAfterDays} days` },
    { label: 'Active interviews', value: activeInterviews, sub: 'Screening or interviewing' },
  ];
  return (
    <div className={`flex flex-wrap gap-4 md:flex-nowrap lg:gap-6 ${className}`} style={style}>
      {tiles
        .filter((t) => t.value !== null)
        .map((t) => (
          <Tile key={t.label} {...t} countUp={countUp} className="min-w-0 grow basis-[calc(50%-0.5rem)] md:basis-0" />
        ))}
    </div>
  );
}
