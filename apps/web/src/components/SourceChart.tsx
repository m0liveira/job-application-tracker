import { ChartColumn } from 'lucide-react';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, barAnimation, ChartCard, ChartTooltip, CURSOR, LABEL_FILL } from './charts/ChartParts';
import { EmptyState } from './ui/EmptyState';
import type { ChartProps } from './WeeklyChart';

const ROW_PX = 32;

interface Datum {
  name: string;
  rate: number;
  responded: number;
  total: number;
}

/** Response rate per source with ≥ 3 applications, as % bars (§3 Charts). */
export function SourceChart({ stats, animate, className, style }: ChartProps) {
  const data: Datum[] = stats.bySource.map((s) => ({
    name: s.source || 'Unknown',
    rate: Math.round(s.rate * 100),
    responded: s.responded,
    total: s.total,
  }));
  const height = data.length * ROW_PX;
  return (
    <ChartCard
      title="Response rate by source"
      table={{ columns: ['Source', 'Response rate', 'Applications'], rows: data.map((d) => [d.name, `${d.rate}%`, d.total]) }}
      className={className}
      style={style}
    >
      {data.length === 0 ? (
        <EmptyState icon={ChartColumn} title="Not enough data yet" description="Needs 3+ applications from a source" className="py-6" />
      ) : (
        <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 480, height }}>
          <BarChart layout="vertical" data={data} margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap={6} accessibilityLayer={false}>
            <XAxis type="number" hide domain={[0, 100]} />
            <YAxis type="category" dataKey="name" width={92} {...AXIS} />
            <Tooltip
              cursor={CURSOR}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as Datum | undefined;
                return <ChartTooltip active={active} title={d?.name} lines={d && [`${d.rate}% heard back`, `${d.responded} of ${d.total} applications`]} />;
              }}
            />
            <Bar dataKey="rate" fill="var(--ds-color-chart-1)" radius={[0, 4, 4, 0]} minPointSize={2} {...barAnimation(animate)}>
              <LabelList fill={LABEL_FILL} dataKey="rate" position="right" offset={8} formatter={(v: unknown) => `${v}%`} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
