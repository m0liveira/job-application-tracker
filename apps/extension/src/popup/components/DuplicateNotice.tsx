import { CopyCheck } from 'lucide-react';
import type { Application } from '@jat/shared';
import { formatShortDate } from '../format';
import { Button, ICON } from './ui';

interface DuplicateNoticeProps {
  existing?: Application;
  today: string;
  saving: boolean;
  onSaveAnyway: () => void;
  onCancel: () => void;
}

export function DuplicateNotice({ existing, today, saving, onSaveAnyway, onCancel }: DuplicateNoticeProps) {
  const when = existing
    ? existing.date_applied
      ? `applied ${formatShortDate(existing.date_applied, today)}`
      : 'saved'
    : null;
  return (
    <div className="flex animate-fade-in flex-col gap-3">
      <div role="status" className="flex items-start gap-2 rounded-lg border border-border bg-surface-sunken px-3 py-2.5">
        <CopyCheck {...ICON} className="mt-0.5 shrink-0 text-warning" />
        <p className="text-sm text-pretty text-foreground">
          <span className="font-medium">Already in your tracker</span>
          {when && ` — ${when}`}
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" loading={saving} onClick={onSaveAnyway}>
          Save anyway
        </Button>
      </div>
    </div>
  );
}
