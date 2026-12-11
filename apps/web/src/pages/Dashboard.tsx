import { useMemo, type CSSProperties } from 'react';
import { computeStats, todayISO } from '@jat/shared';
import { DashboardSkeleton } from '../components/DashboardSkeleton';
import { ErrorBanner } from '../components/ErrorBanner';
import { NeedsAttention } from '../components/NeedsAttention';
import { NoApplicationsYet } from '../components/NoApplicationsYet';
import { PipelineChart } from '../components/PipelineChart';
import { useEditFeedback } from '../components/rowActions/useEditFeedback';
import { SourceChart } from '../components/SourceChart';
import { StatTiles } from '../components/StatTiles';
import { Card } from '../components/ui/Card';
import { WeeklyChart } from '../components/WeeklyChart';
import { useApplications } from '../data/useApplications';
import { useFirstReveal, useReducedMotion } from '../motion';
import { useSettings } from '../settings';
import { DetailsProvider } from '../components/details/ApplicationDetails';

const STAGGER_MS = 40;
const MAX_STEPS = 6;
const LONG_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function DashboardPage() {
  const { rows, initialLoad, error, refresh, clearError } = useApplications();
  const [{ ghostedAfterDays }] = useSettings();
  const { edit, flashes } = useEditFeedback();
  const reduced = useReducedMotion();
  const reveal = useFirstReveal(initialLoad) && !reduced;
  const today = todayISO();
  const stats = useMemo(() => computeStats(rows, { today, ghostedAfterDays }), [rows, today, ghostedAfterDays]);

  // First load only: sections rise in 40 ms apart, at most 6 steps (§6). Never on Refresh.
  const step = (i: number): { className?: string; style?: CSSProperties } =>
    reveal ? { className: 'animate-page-in', style: { animationDelay: `${Math.min(i, MAX_STEPS - 1) * STAGGER_MS}ms` } } : {};

  const loadFailed = !!error && rows.length === 0;
  const charts = useMemo(() => {
    const shown = {
      weekly: stats.perWeek.some((w) => w.count > 0),
      pipeline: stats.total > 0,
      source: stats.bySource.length > 0,
    };
    return { ...shown, count: Object.values(shown).filter(Boolean).length };
  }, [stats]);

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">{LONG_DATE.format(new Date())}</p>
      </header>

      <ErrorBanner error={error} onRetry={() => void refresh()} onDismiss={clearError} />

      {initialLoad ? (
        <DashboardSkeleton />
      ) : loadFailed ? null : (
        <>
          <section aria-labelledby="needs-attention" className="flex flex-col gap-4">
            <h2 id="needs-attention" className={`text-lg font-semibold tracking-tight ${step(0).className ?? ''}`} style={step(0).style}>
              Needs attention
            </h2>
            {rows.length === 0 ? (
              <Card {...step(0)}>
                <NoApplicationsYet />
              </Card>
            ) : (
              <NeedsAttention rows={rows} today={today} ghostedAfterDays={ghostedAfterDays} onEdit={edit} flashes={flashes} sectionStyle={step} />
            )}
          </section>

          <StatTiles stats={stats} ghostedAfterDays={ghostedAfterDays} countUp={reveal} {...step(3)} />

          {charts.count > 0 && (
            // Charts with nothing to draw are left out; the rest fill the space. The pipeline spans
            // both rows only when the weekly and source charts are both beside it.
            <div className={`grid gap-4 lg:gap-6 ${charts.count > 1 ? 'lg:grid-cols-2' : ''}`}>
              {charts.weekly && <WeeklyChart stats={stats} animate={reveal} {...step(4)} />}
              {charts.pipeline && (
                <PipelineChart
                  stats={stats}
                  animate={reveal}
                  className={`${charts.count === 3 ? 'lg:row-span-2' : ''} ${step(5).className ?? ''}`}
                  style={step(5).style}
                />
              )}
              {charts.source && <SourceChart stats={stats} animate={reveal} {...step(5)} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** The page, with its rows able to open an application's details (`?app=`). */
export function Dashboard() {
  return (
    <DetailsProvider>
      <DashboardPage />
    </DetailsProvider>
  );
}
