import { useId, useRef, useState, type FormEvent } from 'react';
import { isWebAppUrl, TrackerError, TRACKER_ERROR_MESSAGES, type Application, type TrackerErrorCode } from '@jat/shared';
import { Button, INPUT } from './ui';

interface SetupPanelProps {
  initialUrl: string;
  /** Calls list() on the given URL; resolves with the rows or rejects with a TrackerError. */
  test: (url: string) => Promise<Application[]>;
  onConnected: (url: string, rows: Application[]) => Promise<void> | void;
  onBack?: () => void;
}

export function SetupPanel({ initialUrl, test, onConnected, onBack }: SetupPanelProps) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<TrackerErrorCode | null>(null);
  const [testing, setTesting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = url.trim();
    if (!isWebAppUrl(value)) {
      setError('not_tracker');
      input.current?.focus();
      return;
    }
    setError(null);
    setTesting(true);
    try {
      const rows = await test(value);
      await onConnected(value, rows);
    } catch (err) {
      setError(err instanceof TrackerError ? err.code : 'network');
      setTesting(false);
      input.current?.focus();
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex animate-fade-in flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-md font-semibold tracking-tight">Connect your sheet</h2>
        <p className="text-sm text-pretty text-muted-foreground">
          Paste the Web app URL from your sheet's Apps Script (Deploy → Manage deployments). It ends in /exec.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
          Web app URL
        </label>
        <input
          id={id}
          ref={input}
          type="url"
          inputMode="url"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder="https://script.google.com/macros/s/…/exec"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${INPUT} font-mono text-sm ${error ? 'border-danger' : ''}`}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-xs text-pretty text-danger">
            {TRACKER_ERROR_MESSAGES[error]}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            Back
          </Button>
        )}
        <Button type="submit" variant="primary" loading={testing}>
          Test connection
        </Button>
      </div>
    </form>
  );
}
