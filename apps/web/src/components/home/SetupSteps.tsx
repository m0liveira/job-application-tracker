import type { ReactNode } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { APPS_SCRIPT_GUIDE_URL, RELEASES_URL, TEMPLATE_SHEET_URL } from '../../links';
import { buttonClass } from '../ui/Button';
import { ICON } from '../ui/icon';
import { HomeSection } from './HomeSection';
import { PrimaryAction } from './HomeHeader';

/** A label as it appears on screen in Google Sheets or Chrome. */
function Ui({ children }: { children: ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
}

function Mono({ children }: { children: ReactNode }) {
  return <code className="rounded-sm bg-surface-sunken px-1 py-0.5 font-mono text-sm text-foreground">{children}</code>;
}

function External({ href, children, button = false }: { href: string; children: ReactNode; button?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        button
          ? `${buttonClass('secondary', 'sm')} mt-4`
          : 'font-medium text-primary underline-offset-4 transition-[color] duration-(--ds-duration-fast) ease-out hover:text-primary-hover hover:underline'
      }
    >
      {children}
    </a>
  );
}

interface Step {
  title: string;
  body: ReactNode;
}

function steps(connected: boolean): Step[] {
  return [
    {
      title: 'Get your own copy of the sheet',
      body: TEMPLATE_SHEET_URL ? (
        <>
          <p>
            Open the template and click <Ui>Make a copy</Ui>. The copy comes with the tracker's script already attached.
          </p>
          <External href={TEMPLATE_SHEET_URL} button>
            Copy the template sheet
            <ArrowUpRight {...ICON} />
          </External>
        </>
      ) : (
        <>
          <p>
            Download <Mono>Code.gs</Mono> from the{' '}
            <External href={RELEASES_URL}>latest release</External>. In a blank Google Sheet, open{' '}
            <Ui>Extensions → Apps Script</Ui>, paste it over the existing code and save.
          </p>
          <p className="mt-2">
            Pick <Mono>setupOrRepair</Mono> in the function menu and click <Ui>Run</Ui>. It creates the{' '}
            <Ui>Applications</Ui> tab with the right columns.
          </p>
        </>
      ),
    },
    {
      title: 'Deploy it as a web app',
      body: (
        <>
          <p>
            In <Ui>Extensions → Apps Script</Ui>, click <Ui>Deploy → New deployment</Ui>, choose <Ui>Web app</Ui> and set{' '}
            <Ui>Execute as: Me</Ui> and <Ui>Who has access: Anyone</Ui>.
          </p>
          <p className="mt-2">
            Google warns that it hasn't verified the app. That's expected, because the script is your own copy: click{' '}
            <Ui>Advanced → Go to (project name) (unsafe)</Ui>, then <Ui>Allow</Ui>.
          </p>
        </>
      ),
    },
    {
      title: 'Copy the web app address',
      body: (
        <p>
          It ends in <Mono>/exec</Mono>. Treat it like a password: anyone with the address can read and write your tracker.
        </p>
      ),
    },
    {
      title: 'Connect this website',
      body: (
        <>
          <p>Paste the address on the connect screen. It's kept in this browser only.</p>
          <PrimaryAction connected={connected} className="mt-4" />
        </>
      ),
    },
    {
      title: 'Install the extension',
      body: (
        <>
          <p>
            Download <Mono>job-tracker-extension.zip</Mono> and unzip it somewhere you'll keep. Open{' '}
            <Mono>chrome://extensions</Mono>, turn on <Ui>Developer mode</Ui>, click <Ui>Load unpacked</Ui> and pick the
            folder. Open the extension and paste the same address.
          </p>
          <External href={RELEASES_URL} button>
            <Download {...ICON} />
            Download the extension
          </External>
        </>
      ),
    },
  ];
}

export function SetupSteps({ connected }: { connected: boolean }) {
  return (
    <HomeSection
      id="setup"
      title="Set it up in about 10 minutes"
      band
      intro={
        <>
          Nothing to install on a server and nothing to build. You need a Google account and Chrome, or another
          Chromium browser. More detail is in the <External href={APPS_SCRIPT_GUIDE_URL}>script guide</External>.
        </>
      }
    >
      <ol aria-label="Setup steps" className="flex max-w-3xl flex-col">
        {steps(connected).map((step, i, all) => (
          <li key={step.title} className="relative flex gap-4 pb-10 last:pb-0 sm:gap-6">
            {i < all.length - 1 && (
              <span aria-hidden className="absolute top-10 bottom-2 left-4 w-px -translate-x-1/2 bg-border-strong" />
            )}
            <span
              aria-hidden
              className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-sm font-semibold tabular"
            >
              {i + 1}
            </span>
            <div className="min-w-0 pt-1 text-base text-pretty text-muted-foreground">
              <h3 className="text-md font-semibold tracking-tight text-foreground">{step.title}</h3>
              <div className="mt-2">{step.body}</div>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-10 max-w-3xl rounded-lg border border-border bg-surface p-4 text-base text-foreground">
        That's it. Open a job posting, click the extension and save. Your dashboard fills up as you go.
      </p>
    </HomeSection>
  );
}
