import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { useReducedMotion } from '../../motion';
import { REPO_URL } from '../../links';
import { ThemeToggle } from '../shell/ThemeToggle';
import { Wordmark } from '../shell/Wordmark';
import { buttonClass } from '../ui/Button';
import { ICON } from '../ui/icon';
import { jumpTo } from './useReveal';

const SECTIONS = [
  { id: 'features', label: 'Features' },
  { id: 'setup', label: 'Setup' },
] as const;

const TEXT_LINK =
  'inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-base font-medium text-muted-foreground transition-[color,background-color] duration-(--ds-duration-fast) ease-out hover:bg-surface-sunken hover:text-foreground cursor-pointer';

/** The call to action: the connect screen until a sheet is connected, then the dashboard. */
export function PrimaryAction({ connected, className = '' }: { connected: boolean; className?: string }) {
  return (
    <Link to="/dashboard" className={`${buttonClass('primary')} ${className}`}>
      {connected ? 'Open dashboard' : 'Connect your sheet'}
      <ArrowRight {...ICON} />
    </Link>
  );
}

/** Sticky 56 px bar, like the app's (§4), with section jumps instead of tabs. */
export function HomeHeader({ connected }: { connected: boolean }) {
  const reduced = useReducedMotion();
  return (
    <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-border/60 glass-float">
      <div className="mx-auto flex h-full max-w-300 items-center gap-2 px-4 md:gap-6 md:px-6">
        <Link to="/" aria-label="Job Tracker, home" className="flex h-11 min-w-11 items-center rounded-md max-sm:justify-center md:h-8">
          <Wordmark compact />
        </Link>
        <nav aria-label="Sections" className="flex items-center max-md:hidden">
          {SECTIONS.map(({ id, label }) => (
            <button key={id} type="button" className={TEXT_LINK} onClick={() => jumpTo(id, reduced)}>
              {label}
            </button>
          ))}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
            GitHub
            <ArrowUpRight {...ICON} />
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <PrimaryAction connected={connected} className="max-sm:h-(--button-height-sm) max-sm:px-3 max-sm:text-sm" />
        </div>
      </div>
    </header>
  );
}
