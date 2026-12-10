import { useRef, useState, type FormEvent } from 'react';
import { CircleCheck } from 'lucide-react';
import { isWebAppUrl, TrackerError, TRACKER_ERROR_MESSAGES, type TrackerErrorCode } from '@jat/shared';
import { useClientFactory } from '../client';
import { useSettings } from '../settings';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { ICON } from './ui/icon';

export interface ConnectFormProps {
  initialUrl?: string;
  /** Called after the URL passed the check and was saved. */
  onSaved?: (url: string) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

type Busy = 'test' | 'save' | null;

const plural = (n: number) => `${n} application${n === 1 ? '' : 's'}`;

/** Web app URL field with Test and Save. Checks the address locally, then with list(), before saving. */
export function ConnectForm({ initialUrl = '', onSaved, onCancel, autoFocus }: ConnectFormProps) {
  const [settings, saveSettings] = useSettings();
  const makeClient = useClientFactory();
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<TrackerErrorCode | null>(null);
  const [found, setFound] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const input = useRef<HTMLInputElement>(null);

  /** Resolves with the row count, or null after showing the error. */
  async function check(value: string): Promise<number | null> {
    if (!isWebAppUrl(value)) {
      setError('not_tracker');
      input.current?.focus();
      return null;
    }
    try {
      const rows = await makeClient(value).list();
      return rows.length;
    } catch (err) {
      setError(err instanceof TrackerError ? err.code : 'network');
      input.current?.focus();
      return null;
    }
  }

  async function run(kind: Exclude<Busy, null>) {
    if (busy) return;
    const value = url.trim();
    setError(null);
    setFound(null);
    setBusy(kind);
    const count = await check(value);
    setBusy(null);
    if (count === null) return;
    if (kind === 'test') {
      setFound(count);
      return;
    }
    saveSettings({ ...settings, webAppUrl: value });
    onSaved?.(value);
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void run('save');
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Input
          ref={input}
          label="Web app URL"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="https://script.google.com/macros/s/…/exec"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
            setFound(null);
          }}
          error={error ? TRACKER_ERROR_MESSAGES[error] : undefined}
          hint="Stored only in this browser."
          sunken
          className="font-mono md:text-sm"
        />
        {found !== null && (
          <p role="status" className="flex animate-fade-in items-center gap-1.5 text-xs text-success">
            <CircleCheck {...ICON} size={14} />
            Connected. Your sheet has {plural(found)}.
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={busy !== null}>
            Cancel
          </Button>
        )}
        <Button onClick={() => void run('test')} loading={busy === 'test'} disabled={busy === 'save'}>
          Test
        </Button>
        <Button type="submit" variant="primary" loading={busy === 'save'} disabled={busy === 'test'}>
          Save
        </Button>
      </div>
    </form>
  );
}
