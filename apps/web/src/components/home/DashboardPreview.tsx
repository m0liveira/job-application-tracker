import type { Status } from '@jat/shared';
import { StatusBadge } from '../ui/StatusBadge';

const TILES = [
  { label: 'Reply rate', value: '42%' },
  { label: 'Median reply', value: '6 days' },
  { label: 'Interviews', value: '3' },
] as const;

const ROWS: { company: string; role: string; status: Status; meta: string }[] = [
  { company: 'Northwind', role: 'Frontend engineer', status: 'Applied', meta: '12 days' },
  { company: 'Umbra Labs', role: 'Product designer', status: 'Interviewing', meta: 'Follow up today' },
  { company: 'Kestrel', role: 'Data analyst', status: 'Screening', meta: '4 days' },
];

/** Applications per week: decorative bars, heights in % of the tallest week. */
const WEEKS = [30, 55, 40, 70, 45, 85, 60, 100, 75, 50, 90, 65];

/**
 * A still picture of the dashboard for the hero, drawn with the app's own tokens and badges.
 * Screen readers get one label instead of a pile of made-up numbers.
 */
export function DashboardPreview() {
  return (
    <div
      role="img"
      aria-label="Preview of the dashboard: response rate, median reply time, interviews, applications per week and a list of applications waiting on a reply."
      className="rounded-xl border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div aria-hidden className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {TILES.map((t) => (
            <div key={t.label} className="rounded-lg border border-border bg-background p-3">
              <p className="truncate text-xs text-muted-foreground">{t.label}</p>
              <p className="mt-1 text-xl leading-none font-semibold tracking-tight tabular">{t.value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">Applications per week</p>
          <div className="mt-3 flex h-16 items-end gap-1.5">
            {WEEKS.map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className={`flex-1 rounded-t-sm ${i === WEEKS.length - 1 ? 'bg-primary' : 'bg-chart-1 opacity-70'}`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background">
          <p className="border-b border-border px-3 py-2 text-xs font-medium text-muted-foreground">Awaiting reply</p>
          <ul>
            {ROWS.map((r) => (
              <li key={r.company} className="flex items-center gap-3 border-b border-border px-3 py-2.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.company}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.role}</p>
                </div>
                <StatusBadge status={r.status} className="max-[420px]:hidden" />
                <span className="w-24 shrink-0 text-right text-xs text-muted-foreground tabular">{r.meta}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
