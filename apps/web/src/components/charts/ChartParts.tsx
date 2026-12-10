import type { CSSProperties, ReactNode } from 'react';
import { Card } from '../ui/Card';

export interface ChartCardProps {
  title: string;
  /** Visually hidden table: the chart's text alternative (§8). */
  table: { columns: string[]; rows: (string | number)[][] };
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Card + sr-only data table + the (aria-hidden) plot, with chart text in text tokens. */
export function ChartCard({ title, table, children, className = '', style }: ChartCardProps) {
  return (
    <Card title={title} aria-label={title} className={`flex min-w-0 flex-col ${className}`} style={style}>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r) => (
            <tr key={String(r[0])}>
              {r.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={i}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <div aria-hidden className="chart-text flex-1">
        {children}
      </div>
    </Card>
  );
}

/** Recharts tooltip content in the popover style (§5), tabular figures. */
export function ChartTooltip({ active, title, lines }: { active?: boolean; title?: string; lines?: ReactNode[] }) {
  if (!active || !title) return null;
  return (
    <div className="rounded-md border border-border bg-surface-raised px-3 py-2 text-xs shadow-popover tabular">
      <p className="font-medium text-foreground">{title}</p>
      {lines?.map((l, i) => (
        <p key={i} className="text-muted-foreground">
          {l}
        </p>
      ))}
    </div>
  );
}

/** Shared Recharts props: animate only on the first reveal (§6 Charts). */
export const barAnimation = (animate: boolean) =>
  ({ isAnimationActive: animate, animationDuration: 500, animationEasing: 'ease-out' }) as const;

export const AXIS = { tickLine: false, axisLine: false } as const;

/** Value labels wear the text token, never the series colour (Recharts would inline the bar's fill). */
export const LABEL_FILL = 'var(--ds-color-foreground)';

export const CURSOR = { fill: 'var(--ds-color-surface-sunken)' };
