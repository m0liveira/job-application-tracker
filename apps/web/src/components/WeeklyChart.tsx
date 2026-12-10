import type { CSSProperties } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Stats } from '@jat/shared';
import { AXIS, barAnimation, ChartCard, ChartTooltip, CURSOR } from './charts/ChartParts';

const DAY_MS = 86_400_000;
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Monday of an ISO week key such as '2026-W50', as "7 Dec". */
export function weekLabel(key: string): string {
  const [year, week] = key.split('-W').map(Number) as [number, number];
  const jan4 = Date.UTC(year, 0, 4);
  const mondayW1 = jan4 - (((new Date(jan4).getUTCDay() || 7) - 1) * DAY_MS);
  return DAY_MONTH.format(new Date(mondayW1 + (week - 1) * 7 * DAY_MS));
}

const plural = (n: number) => `${n} application${n === 1 ? '' : 's'}`;

export interface ChartProps {
  stats: Stats;
  animate: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Applications per week, last 12 ISO weeks: chart-1 bars with rounded tops (§3 Charts). */
export function WeeklyChart({ stats, animate, className, style }: ChartProps) {
  const data = stats.perWeek.map((w) => ({ label: weekLabel(w.week), count: w.count }));
  return (
    <ChartCard
      title="Applications per week"
      table={{ columns: ['Week of', 'Applications'], rows: data.map((d) => [d.label, d.count]) }}
      className={className}
      style={style}
    >
      <ResponsiveContainer width="100%" height={200} initialDimension={{ width: 480, height: 200 }}>
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--ds-color-chart-grid)" />
          <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={16} tickMargin={8} />
          <YAxis allowDecimals={false} width={28} {...AXIS} />
          <Tooltip
            cursor={CURSOR}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof data)[number] | undefined;
              return <ChartTooltip active={active} title={d && `Week of ${d.label}`} lines={d && [plural(d.count)]} />;
            }}
          />
          <Bar dataKey="count" fill="var(--ds-color-chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} {...barAnimation(animate)} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
