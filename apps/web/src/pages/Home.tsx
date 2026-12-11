import { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Features } from '../components/home/Features';
import { Hero } from '../components/home/Hero';
import { HomeHeader } from '../components/home/HomeHeader';
import { SetupSteps } from '../components/home/SetupSteps';
import { SitesAndPrivacy } from '../components/home/SitesAndPrivacy';
import { Wordmark } from '../components/shell/Wordmark';
import { ICON } from '../components/ui/icon';
import { ISSUES_URL, REPO_URL, UPDATE_STEPS_URL } from '../links';
import { useSettings } from '../settings';

const FOOTER_LINK =
  'inline-flex min-h-11 items-center gap-1 rounded-sm text-sm text-muted-foreground transition-[color] duration-(--ds-duration-fast) ease-out hover:text-foreground md:min-h-8';

/** The site root: what the tracker does and how to set it up. Open to everyone, connected or not. */
export function Home() {
  const [settings] = useSettings();
  const connected = Boolean(settings.webAppUrl);

  useEffect(() => {
    document.title = 'Job Tracker · Track your job applications in your own Google Sheet';
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <HomeHeader connected={connected} />
      <main id="main" className="flex-1">
        <Hero connected={connected} />
        <Features />
        <SetupSteps connected={connected} />
        <SitesAndPrivacy />
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-300 flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <Wordmark />
          <nav aria-label="Project" className="flex flex-wrap gap-x-6">
            {[
              { href: REPO_URL, label: 'Source code' },
              { href: UPDATE_STEPS_URL, label: 'Updating the script' },
              { href: ISSUES_URL, label: 'Report a problem' },
            ].map(({ href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>
                {label}
                <ArrowUpRight {...ICON} />
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
