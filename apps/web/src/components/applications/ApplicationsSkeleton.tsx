import { Skeleton } from '../ui/Skeleton';

const ROWS = 8;

/** Skeleton rows in the table's (or the cards') final sizes, so nothing shifts when data lands (§5). */
export function ApplicationsSkeleton({ cards }: { cards: boolean }) {
  return (
    <div role="status" aria-label="Loading applications" aria-busy className="flex flex-col gap-3">
      <Skeleton className="h-5 w-32" />
      {cards ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card">
              <div className="flex items-start gap-2">
                <div className="flex flex-1 flex-col gap-2 pt-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-44" />
                </div>
                <Skeleton className="size-9 rounded-full" />
              </div>
              <Skeleton className="h-(--badge-height) w-24 rounded-full" />
              <div className="grid grid-cols-3 gap-3 border-t border-border pt-3">
                <Skeleton className="h-9" />
                <Skeleton className="h-9" />
                <Skeleton className="h-9" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-surface shadow-card">
          <div className="h-9.5 rounded-t-lg border-b border-border bg-surface-sunken" />
          {Array.from({ length: ROWS }, (_, i) => (
            <div key={i} className="flex h-13 items-center gap-6 border-b border-border px-4 last:border-b-0">
              <Skeleton className="h-4 w-1/6" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-(--badge-height) w-24 rounded-full" />
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-14 max-lg:hidden" />
              <Skeleton className="h-4 w-14" />
              <Skeleton className="size-8 rounded-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
