import { Check } from 'lucide-react';
import { ICON } from '../ui/icon';
import { HomeSection } from './HomeSection';

const SITES = ['LinkedIn', 'Indeed', 'Greenhouse', 'Lever', 'Workday'] as const;

const PRIVACY = [
  'Your applications live in a Google Sheet in your account. There is no database of ours.',
  'The website keeps your script address in this browser only and sends it nowhere but your own script.',
  'The extension asks for no access to your browsing. It reads a page only when you click it.',
  'The code is open source, so you can read exactly what it does.',
] as const;

export function SitesAndPrivacy() {
  return (
    <HomeSection
      id="sites"
      title="Works where you apply"
      intro="The extension knows these job sites, and any page that describes its posting with schema.org JobPosting data. Everywhere else it uses the page title, and you fill in the rest."
    >
      <ul aria-label="Supported job sites" className="flex flex-wrap gap-2">
        {SITES.map((site) => (
          <li key={site} className="inline-flex h-9 items-center rounded-full border border-border bg-surface px-4 text-base font-medium shadow-card">
            {site}
          </li>
        ))}
      </ul>

      <div className="mt-16 grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <h3 className="text-xl leading-tight font-semibold tracking-tight">Private by design</h3>
          <p className="mt-3 text-md text-pretty text-muted-foreground">
            Your job search is your business. The tracker is built so nothing about it leaves your Google account.
          </p>
        </div>
        <ul className="flex flex-col gap-4">
          {PRIVACY.map((line) => (
            <li key={line} className="flex gap-3 text-base text-pretty">
              <Check {...ICON} className="mt-0.5 shrink-0 text-success" />
              {line}
            </li>
          ))}
        </ul>
      </div>
    </HomeSection>
  );
}
