/** A placeholder block: give it the final element's size so nothing shifts when data lands (§5). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-skeleton rounded-md bg-surface-sunken ${className}`} />;
}
