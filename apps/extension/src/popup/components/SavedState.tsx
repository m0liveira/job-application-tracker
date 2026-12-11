import { ArrowUpRight } from 'lucide-react';
import type { Draft } from '../draft';
import { DASHBOARD_URL } from '../config';
import { ICON } from './ui';

export function SavedState({ draft }: { draft: Draft }) {
  const what = [draft.company, draft.role].filter(Boolean).join(' · ');
  return (
    <div role="status" className="flex animate-fade-in flex-col items-center gap-3 px-6 py-8 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-surface-sunken text-success">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className="animate-check-draw" />
        </svg>
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-md font-semibold tracking-tight">Saved to your tracker</h2>
        {what && (
          <p className="max-w-full truncate text-sm text-muted-foreground" title={what}>
            {what}
          </p>
        )}
      </div>
      <a
        href={DASHBOARD_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-(--button-height) items-center gap-2 rounded-md border border-border-strong bg-surface px-(--button-padding-x) text-base font-medium text-foreground transition-[scale,background-color] duration-(--ds-duration-fast) ease-out hover:bg-surface-sunken active:scale-(--button-press-scale)"
      >
        Open dashboard
        <ArrowUpRight {...ICON} />
      </a>
    </div>
  );
}
