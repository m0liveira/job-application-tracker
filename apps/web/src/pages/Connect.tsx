import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { ConnectForm } from '../components/ConnectForm';
import { Wordmark } from '../components/shell/Wordmark';
import { ICON } from '../components/ui/icon';
import { SETUP_GUIDE_URL } from '../links';

export { SETUP_GUIDE_URL };

/** First run (or after Disconnect): every route shows this until a web app URL is saved. */
export function Connect() {
  return (
    <main className="flex min-h-dvh animate-page-in flex-col items-center justify-center gap-8 px-4 py-12">
      <Wordmark />
      <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-card sm:p-8">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">Connect your sheet</h1>
        <p className="mt-3 text-base text-pretty text-muted-foreground">
          Your applications live in your own Google Sheet. Paste the Web app URL from the sheet's Apps Script
          (Deploy → Manage deployments). It ends in <span className="font-mono text-sm">/exec</span>.
        </p>
        <a
          href={SETUP_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1 rounded-sm md:mt-2 md:min-h-8 text-sm font-medium text-primary underline-offset-4 transition-[color] duration-(--ds-duration-fast) ease-out hover:text-primary-hover hover:underline"
        >
          Read the setup guide
          <ArrowUpRight {...ICON} />
        </a>
        <div className="mt-6">
          <ConnectForm autoFocus />
        </div>
      </div>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground transition-[color] duration-(--ds-duration-fast) ease-out hover:text-foreground md:min-h-8"
      >
        <ArrowLeft {...ICON} />
        What is Job Tracker?
      </Link>
    </main>
  );
}
