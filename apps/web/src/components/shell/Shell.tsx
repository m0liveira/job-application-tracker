import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { RefreshCw, Settings as SettingsIcon } from 'lucide-react';
import { ICON_BUTTON, IconButton } from '../ui/Button';
import { ICON } from '../ui/icon';
import { NavTabs } from './NavTabs';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

const TITLES: Record<string, string> = { '/dashboard': 'Dashboard', '/applications': 'Applications', '/settings': 'Settings' };

export interface ShellProps {
  /** Refresh slot: the data pages wire this up (the button stays disabled without it). */
  onRefresh?: () => void;
  refreshing?: boolean;
  children: ReactNode;
}

/** Sticky 56 px top bar + centred content (max 1200 px) that fades up on each route change (§4, §6). */
export function Shell({ onRefresh, refreshing = false, children }: ShellProps) {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = TITLES[pathname];
    document.title = page ? `${page} · Job Tracker` : 'Job Tracker';
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        onClick={(e) => {
          // Hash routing: move focus without changing the route.
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only z-50 rounded-md bg-surface-raised px-3 py-2 text-sm font-medium shadow-popover focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-border/60 glass-float">
        <div className="mx-auto flex h-full max-w-300 items-center gap-1 px-4 sm:gap-6 md:px-6">
          <NavLink to="/" aria-label="Job Tracker, home" className="flex h-11 min-w-11 items-center rounded-md max-sm:justify-center md:h-8">
            <Wordmark compact />
          </NavLink>
          <NavTabs />
          <div className="ml-auto flex items-center gap-1">
            <IconButton
              label={refreshing ? 'Refreshing' : 'Refresh'}
              onClick={onRefresh}
              disabled={!onRefresh || refreshing}
              aria-busy={refreshing || undefined}
            >
              <RefreshCw {...ICON} className={refreshing ? 'animate-spin' : ''} />
            </IconButton>
            <ThemeToggle />
            <NavLink
              to="/settings"
              aria-label="Settings"
              title="Settings"
              className={({ isActive }) => `${ICON_BUTTON} ${isActive ? 'bg-surface-sunken text-foreground' : ''}`}
            >
              <SettingsIcon {...ICON} />
            </NavLink>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} key={pathname} className="mx-auto w-full max-w-300 flex-1 animate-page-in px-4 py-6 outline-none md:px-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
