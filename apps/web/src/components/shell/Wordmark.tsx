import { Diamond } from 'lucide-react';
import { ICON } from '../ui/icon';

/** "◆ Job Tracker". `compact` hides the text visually below 640 px (it stays readable to screen readers). */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-md font-semibold tracking-tight text-foreground">
      <Diamond {...ICON} fill="currentColor" className="shrink-0 text-primary" />
      <span className={compact ? 'max-sm:sr-only' : ''}>Job Tracker</span>
    </span>
  );
}
