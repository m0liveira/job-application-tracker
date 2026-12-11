import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { STATUSES, todayISO, type Application, type EditAction, type Status } from '@jat/shared';
import { Button } from '../ui/Button';
import { controlClass } from '../ui/Field';
import { ICON } from '../ui/icon';
import { Input } from '../ui/Input';
import { StatusBadge } from '../ui/StatusBadge';

export interface PanelProps {
  row: Application;
  onEdit: (action: EditAction) => void;
  /** Closes the popover and returns focus to the ⋯ trigger. */
  done: () => void;
}

const ROW_BUTTON =
  'flex h-11 w-full cursor-pointer items-center justify-between rounded-md px-1.5 hover:bg-surface-sunken focus-visible:bg-surface-sunken focus-visible:-outline-offset-2 md:h-8';

/** Up/Down move between the buttons of a pick list, instantly (§6 rule 5). */
function moveFocus(e: KeyboardEvent<HTMLUListElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const buttons = [...e.currentTarget.querySelectorAll('button')];
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
  buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
}

/** Every status as a badge; the current one is marked. Enter or click picks. */
export function StatusPanel({ row, onEdit, done }: PanelProps) {
  return (
    <ul onKeyDown={moveFocus} className="flex flex-col">
      {STATUSES.map((status) => {
        const current = status === row.status;
        return (
          <li key={status}>
            <button
              type="button"
              aria-current={current || undefined}
              onClick={() => {
                if (!current) onEdit({ kind: 'setStatus', status });
                done();
              }}
              className={ROW_BUTTON}
            >
              <StatusBadge status={status} />
              {current && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Check {...ICON} />
                  Current
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Statuses a reply can move an application to. */
const AFTER_REPLY: readonly Status[] = ['Screening', 'Interviewing', 'Offer', 'Accepted', 'Rejected', 'Withdrawn'];

/**
 * Reply received (spec, Small edits): records the reply and asks for the new status in one step,
 * so the row only leaves its list once the choice is made. Esc sends nothing.
 */
export function ReplyPanel({ row, onEdit, done }: PanelProps) {
  // A ghosted application that hears back is no longer ghosted: "keep" means back to Applied.
  const keep: Status = row.status === 'Ghosted' ? 'Applied' : row.status;
  const pick = (status: Status | null) => {
    if (status === null) {
      onEdit({ kind: 'replyReceived' });
      if (keep !== row.status) onEdit({ kind: 'setStatus', status: keep });
    } else if (status === 'Withdrawn') {
      // planEdit doesn't stamp reply_date for Withdrawn: record the reply first (same-row edits are serialised).
      onEdit({ kind: 'replyReceived' });
      onEdit({ kind: 'setStatus', status });
    } else onEdit({ kind: 'setStatus', status }); // sets reply_date to today too
    done();
  };
  return (
    <ul onKeyDown={moveFocus} className="flex flex-col">
      {AFTER_REPLY.map((status) => (
        <li key={status}>
          <button type="button" onClick={() => pick(status)} className={ROW_BUTTON}>
            <StatusBadge status={status} />
          </button>
        </li>
      ))}
      <li className="mt-1 border-t border-border pt-1">
        <button type="button" onClick={() => pick(null)} className={`${ROW_BUTTON} text-sm text-foreground`}>
          {keep === row.status ? `Keep as ${keep}` : `Back to ${keep}`}
        </button>
      </li>
    </ul>
  );
}

export function FollowUpPanel({ row, onEdit, done }: PanelProps) {
  const [date, setDate] = useState(row.follow_up_date || todayISO());
  const save = (value: string) => {
    if (value !== row.follow_up_date) onEdit({ kind: 'setFollowUp', date: value });
    done();
  };
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(date);
      }}
      className="flex flex-col gap-3"
    >
      <Input label="Follow-up date" type="date" sunken required value={date} onChange={(e) => setDate(e.target.value)} className="font-mono" />
      <div className="flex justify-end gap-2">
        {row.follow_up_date && (
          <Button variant="ghost" size="sm" onClick={() => save('')}>
            Clear
          </Button>
        )}
        <Button variant="primary" size="sm" type="submit" disabled={!date}>
          Save
        </Button>
      </div>
    </form>
  );
}

export function StageNotesPanel({ row, onEdit, done }: PanelProps) {
  const [stage, setStage] = useState(row.interview_stage);
  const [notes, setNotes] = useState(row.notes);
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (stage !== row.interview_stage) onEdit({ kind: 'setText', field: 'interview_stage', value: stage });
        if (notes !== row.notes) onEdit({ kind: 'setText', field: 'notes', value: notes });
        done();
      }}
      className="flex flex-col gap-3"
    >
      <Input label="Interview stage" sunken placeholder="e.g. Technical round" value={stage} onChange={(e) => setStage(e.target.value)} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`notes-${row.id}`} className="text-sm font-medium text-muted-foreground">
          Notes
        </label>
        <textarea
          id={`notes-${row.id}`}
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${controlClass({ sunken: true })} h-auto! resize-y py-2`}
        />
      </div>
      <div className="flex justify-end">
        <Button variant="primary" size="sm" type="submit">
          Save
        </Button>
      </div>
    </form>
  );
}
