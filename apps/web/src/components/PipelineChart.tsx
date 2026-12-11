import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Status } from '@jat/shared';
import { AXIS, barAnimation, ChartCard, ChartTooltip, CURSOR, LABEL_FILL } from './charts/ChartParts';
import type { ChartProps } from './WeeklyChart';

interface Datum {
  name: string;
  count: number;
  fill: string;
}

const ROW_PX = 32;
const LABEL_W = 92;

/** The stage's status hue (§3 Charts: the pipeline uses status colours). */
const statusFill = (s: Status) => `var(--ds-color-status-${s.toLowerCase()}-fg)`;
const MUTED = 'var(--ds-color-chart-muted)';

function Bars({ data, max, animate, total }: { data: Datum[]; max: number; animate: boolean; total: number }) {
  return (
    <ResponsiveContainer width="100%" height={data.length * ROW_PX} initialDimension={{ width: 480, height: data.length * ROW_PX }}>
      <BarChart layout="vertical" data={data} margin={{ top: 0, right: 36, bottom: 0, left: 0 }} barCategoryGap={6} accessibilityLayer={false}>
        <XAxis type="number" hide domain={[0, Math.max(max, 1)]} />
        <YAxis type="category" dataKey="name" width={LABEL_W} {...AXIS} />
        <Tooltip
          cursor={CURSOR}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const d = payload?.[0]?.payload as Datum | undefined;
            const share = d && total ? ` · ${Math.round((d.count / total) * 100)}% of applications` : '';
            return <ChartTooltip active={active} title={d?.name} lines={d && [`${d.count}${share}`]} />;
          }}
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} minPointSize={2} {...barAnimation(animate)}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.fill} />
          ))}
          <LabelList fill={LABEL_FILL} dataKey="count" position="right" offset={8} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** How far applications got (Applied → Accepted), with the ones that ended or went quiet (Rejected, Withdrawn, Ghosted) muted beside it. */
export function PipelineChart({ stats, animate, className, style }: ChartProps) {
  const stages: Datum[] = stats.pipeline.map((p) => ({ name: p.stage, count: p.count, fill: statusFill(p.stage) }));
  const closed: Datum[] = [
    { name: 'Rejected', count: stats.rejected, fill: MUTED },
    { name: 'Withdrawn', count: stats.withdrawn, fill: MUTED },
    { name: 'Ghosted', count: stats.ghosted, fill: MUTED },
  ];
  // One scale for both groups so their bars compare.
  const max = Math.max(...stages.map((d) => d.count), ...closed.map((d) => d.count));
  return (
    <ChartCard
      title="Pipeline"
      table={{
        columns: ['Stage', 'Applications'],
        rows: [...stages, ...closed].map((d) => [d.name, d.count]),
      }}
      className={className}
      style={style}
    >
      <p className="mb-1 text-xs text-muted-foreground">Reached each stage</p>
      <Bars data={stages} max={max} animate={animate} total={stats.total} />
      <div className="my-3 border-t border-border" />
      <p className="mb-1 text-xs text-muted-foreground">Closed or no reply</p>
      <Bars data={closed} max={max} animate={animate} total={stats.total} />
    </ChartCard>
  );
}
