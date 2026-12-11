import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '../../motion';
import { Button } from '../ui/Button';
import { DashboardPreview } from './DashboardPreview';
import { PrimaryAction } from './HomeHeader';
import { jumpTo } from './useReveal';

/**
 * One entrance for the first view (§6 "First dashboard load" timing): each block rises 6 px
 * and fades in over 200 ms ease-out, on uneven delays so it reads as one motion, not a queue.
 */
const DELAYS = [0, 50, 90, 130, 170] as const;

function Rise({ step, className = '', children }: { step: number; className?: string; children: ReactNode }) {
  const style: CSSProperties = { animationDelay: `${DELAYS[step]}ms` };
  return (
    <div className={`animate-page-in ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Hero({ connected }: { connected: boolean }) {
  const reduced = useReducedMotion();
  return (
    <section aria-labelledby="hero-title" className="mx-auto grid max-w-300 items-center gap-12 px-4 pt-12 pb-16 md:px-6 md:pt-20 md:pb-24 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
      <div>
        <Rise step={0}>
          <p className="text-sm font-medium text-primary">Free and open source</p>
        </Rise>
        <Rise step={1}>
          <h1 id="hero-title" className="mt-3 text-3xl leading-[1.1] font-semibold tracking-tight text-balance md:text-4xl">
            Track every application in a sheet you own
          </h1>
        </Rise>
        <Rise step={2}>
          <p className="mt-5 max-w-xl text-md text-pretty text-muted-foreground">
            Save job postings from your browser in one click. See which applications need a reply, what to follow up on
            and how your search is going. Everything stays in your own Google Sheet.
          </p>
        </Rise>
        <Rise step={3} className="mt-8 flex flex-wrap items-center gap-3">
          <PrimaryAction connected={connected} />
          <Button variant="secondary" onClick={() => jumpTo('setup', reduced)}>
            See how to set it up
          </Button>
        </Rise>
        <Rise step={3}>
          <p className="mt-6 text-sm text-muted-foreground">About 10 minutes to set up · No account · No server of ours</p>
        </Rise>
      </div>
      <Rise step={4}>
        <DashboardPreview />
      </Rise>
    </section>
  );
}
