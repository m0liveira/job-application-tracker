import { useEffect, useRef, useState, type RefObject } from 'react';
import { ConnectForm } from '../components/ConnectForm';
import { ThemeSegmented } from '../components/ThemeSegmented';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';
import { isValidGhostedDays, useSettings } from '../settings';

const MASK_LENGTH = 30;
export const maskUrl = (url: string) => (url.length > MASK_LENGTH ? `${url.slice(0, MASK_LENGTH)}…` : url);

type ConnectionMode = 'view' | 'change' | 'confirm';

function ConnectionCard() {
  const [settings, save] = useSettings();
  const [mode, setMode] = useState<ConnectionMode>('view');
  const disconnectRef = useRef<HTMLButtonElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const url = settings.webAppUrl ?? '';

  // Where focus goes once the view mode has rendered again (the buttons don't exist before).
  const focusNext = useRef<RefObject<HTMLButtonElement | null> | null>(null);
  useEffect(() => {
    if (mode !== 'view' || !focusNext.current) return;
    focusNext.current.current?.focus();
    focusNext.current = null;
  }, [mode]);

  const back = (focus: RefObject<HTMLButtonElement | null>) => {
    focusNext.current = focus;
    setMode('view');
  };

  return (
    <Card title="Connection">
      {mode === 'change' ? (
        <ConnectForm
          initialUrl={url}
          autoFocus
          onCancel={() => back(changeRef)}
          onSaved={() => {
            back(changeRef);
            toast({ message: 'Sheet connected.' });
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-sm font-medium text-muted-foreground">Web app URL</span>
            <span className="truncate rounded-md bg-surface-sunken px-(--input-padding-x) py-2 font-mono text-sm text-foreground">
              {maskUrl(url)}
            </span>
          </div>
          {mode === 'confirm' ? (
            <div role="group" aria-labelledby="disconnect-question" className="flex animate-fade-in flex-col gap-3 rounded-md border border-border p-3 sm:flex-row sm:items-center">
              <p id="disconnect-question" className="flex-1 text-sm text-pretty">
                <span className="font-medium">Disconnect this sheet?</span>{' '}
                <span className="text-muted-foreground">Your applications stay in the sheet. This browser forgets its address.</span>
              </p>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" autoFocus onClick={() => back(disconnectRef)}>
                  Cancel
                </Button>
                <Button size="sm" variant="danger" onClick={() => save({ ...settings, webAppUrl: null })}>
                  Yes, disconnect
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button ref={changeRef} onClick={() => setMode('change')}>
                Change
              </Button>
              <Button ref={disconnectRef} variant="danger" onClick={() => setMode('confirm')}>
                Disconnect
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function GhostedCard() {
  const [settings, save] = useSettings();
  const [draft, setDraft] = useState(String(settings.ghostedAfterDays));
  const trimmed = draft.trim();
  const valid = /^\d+$/.test(trimmed) && isValidGhostedDays(Number(trimmed));
  const error = trimmed !== '' && !valid ? 'Enter a whole number of 1 or more.' : undefined;

  // Saved when the field is committed (blur or Enter), so "2.5" never saves a transient "2".
  const commit = () => {
    if (trimmed === '') setDraft(String(settings.ghostedAfterDays));
    else if (valid && Number(trimmed) !== settings.ghostedAfterDays) save({ ...settings, ghostedAfterDays: Number(trimmed) });
  };

  return (
    <Card title="Follow-ups">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          commit();
        }}
      >
        <Input
          label="Mark as ghosted after"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          sunken
          suffix="days"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          error={error}
          hint="Applications with no reply after this many days count as ghosted."
          inputWidth="w-24"
          className="tabular"
        />
      </form>
    </Card>
  );
}

export function Settings() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 lg:gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      <ConnectionCard />
      <GhostedCard />
      <Card title="Appearance">
        <ThemeSegmented />
      </Card>
    </div>
  );
}
