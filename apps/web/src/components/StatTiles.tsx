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
      className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-(--card-padding) shadow-card md:p-4 lg:p-(--card-padding) ${className}`}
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

/** Five tiles; two columns under 768 px with the last one spanning both (§4). */
export function StatTiles({ stats, ghostedAfterDays, countUp, className = '', style }: StatTilesProps) {
  const { total, responded, responseRate, medianDaysToReply, ghosted, activeInterviews } = stats;
  return (
    <div className={`grid grid-cols-2 gap-4 md:grid-cols-5 lg:gap-6 ${className}`} style={style}>
      <Tile label="Applications" value={total} sub="Saved ones not counted" countUp={countUp} />
      <Tile
        label="Response rate"
        value={responseRate === null ? null : responseRate * 100}
        unit={() => '%'}
        sub={total ? `${responded} of ${total} heard back` : 'No applications yet'}
        countUp={countUp}
      />
      <Tile label="Median reply time" value={medianDaysToReply} unit={days} decimals={1} sub="From applying to a reply" countUp={countUp} />
      <Tile label="Ghosted" value={ghosted} sub={`No reply after ${ghostedAfterDays} days`} countUp={countUp} />
      <Tile label="Active interviews" value={activeInterviews} sub="Screening or interviewing" countUp={countUp} className="col-span-2 md:col-span-1" />
    </div>
  );
}
