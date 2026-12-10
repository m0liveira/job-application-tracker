import { ExternalLink, X } from 'lucide-react';
import { TRACKER_ERROR_MESSAGES, type TrackerError } from '@jat/shared';
import { Banner } from './ui/Banner';
import { Button, IconButton } from './ui/Button';
import { ICON } from './ui/icon';

export const UPDATE_STEPS_URL = 'https://github.com/m0liveira/job-application-tracker#updating-the-script';

export interface ErrorBannerProps {
  error: TrackerError | null;
  /** Retry (refresh); not offered for schema_mismatch, which needs the script updated first. */
  onRetry?: () => void;
  onDismiss?: () => void;
}

/** The page-level error (§5 Banner, danger). Always the friendly message for the code, never `err.message`. */
export function ErrorBanner({ error, onRetry, onDismiss }: ErrorBannerProps) {
  if (!error) return null;
  const message = TRACKER_ERROR_MESSAGES[error.code];

  if (error.code === 'schema_mismatch') {
    return (
      <Banner
        tone="danger"
        action={
          <a
            href={UPDATE_STEPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-(--button-height-sm) items-center gap-1.5 rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Open the update steps
            <ExternalLink {...ICON} />
          </a>
        }
      >
        {message}
      </Banner>
    );
  }

  return (
    <Banner
      tone="danger"
      action={
        <div className="-my-1 flex items-center gap-1">
          {onRetry && (
            <Button variant="ghost" size="sm" onClick={onRetry} className="text-foreground">
              Retry
            </Button>
          )}
          {onDismiss && (
            <IconButton label="Dismiss" onClick={onDismiss} className="size-(--button-height-sm)">
              <X {...ICON} />
            </IconButton>
          )}
        </div>
      }
    >
      {message}
    </Banner>
  );
}
