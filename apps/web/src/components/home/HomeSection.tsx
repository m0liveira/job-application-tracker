import type { ReactNode } from 'react';
import { useReveal } from './useReveal';

export interface HomeSectionProps {
  /** Id of the heading: header links jump to it and focus it. */
  id: string;
  title: string;
  intro?: ReactNode;
  /** Sunken band behind the section, to separate it from its neighbours without a border. */
  band?: boolean;
  children: ReactNode;
}

/** A home section: heading + intro, revealed once as it scrolls into view. */
export function HomeSection({ id, title, intro, band = false, children }: HomeSectionProps) {
  const reveal = useReveal<HTMLDivElement>();
  return (
    <section aria-labelledby={id} className={band ? 'border-y border-border/60 bg-surface-sunken/60' : ''}>
      <div {...reveal} className="reveal mx-auto max-w-300 px-4 py-16 md:px-6 md:py-24">
        <div className="max-w-2xl">
          <h2 id={id} tabIndex={-1} className="scroll-target text-2xl leading-tight font-semibold tracking-tight text-balance outline-none">
            {title}
          </h2>
          {intro && <p className="mt-3 text-md text-pretty text-muted-foreground">{intro}</p>}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}
