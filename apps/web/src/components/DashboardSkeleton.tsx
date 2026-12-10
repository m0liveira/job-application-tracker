import { Card } from './ui/Card';
import { Skeleton } from './ui/Skeleton';

/** Matches Card's title row (min height of a small button, 16 px below). */
function TitleSkeleton({ width }: { width: string }) {
  return (
    <div className="mb-4 flex min-h-(--button-height-sm) items-center">
      <Skeleton className={`h-5 ${width}`} />
    </div>
  );
}

function ListSkeleton({ rows, className = '' }: { rows: number; className?: string }) {
  return (
    <Card className={className}>
      <TitleSkeleton width="w-32" />
      <div className="flex flex-col">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex min-h-12 items-center gap-3 py-1.5">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="size-9 rounded-full" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function TileSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-(--card-padding) shadow-card md:p-4 lg:p-(--card-padding) ${className}`}>
      <Skeleton className="h-5 w-24 max-w-full" />
      <Skeleton className="h-8 w-16" />
      <Skeleton className="h-4.5 w-28 max-w-full" />
    </div>
  );
}

function ChartSkeleton({ plot, className = '' }: { plot: string; className?: string }) {
  return (
    <Card className={className}>
      <TitleSkeleton width="w-40" />
      <Skeleton className={`w-full ${plot}`} />
    </Card>
  );
}

/** Same grid and block sizes as the loaded dashboard, so nothing shifts when data lands (§5 Skeleton). */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" aria-busy className="flex flex-col gap-4 lg:gap-6">
      <Skeleton className="h-7 w-40" />
      <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
        <ListSkeleton rows={2} />
        <ListSkeleton rows={2} />
        <ListSkeleton rows={1} className="md:col-span-2" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5 lg:gap-6">
        <TileSkeleton />
        <TileSkeleton />
        <TileSkeleton />
        <TileSkeleton />
        <TileSkeleton className="col-span-2 md:col-span-1" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <ChartSkeleton plot="h-50" />
        <ChartSkeleton plot="h-72" className="lg:row-span-2" />
        <ChartSkeleton plot="h-24" />
      </div>
    </div>
  );
}
