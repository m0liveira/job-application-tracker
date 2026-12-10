import { useRef, type KeyboardEvent } from 'react';
import { Bookmark } from 'lucide-react';
import type { Draft } from '../draft';
import { FieldRow, ICON, INPUT } from './ui';

type TextField = 'company' | 'role' | 'location' | 'salary_range';

const TEXT_FIELDS: { field: TextField; label: string; placeholder: string }[] = [
  { field: 'company', label: 'Company', placeholder: 'Add company' },
  { field: 'role', label: 'Role', placeholder: 'Add role' },
  { field: 'location', label: 'Location', placeholder: 'Add location' },
  { field: 'salary_range', label: 'Salary', placeholder: 'Add salary range' },
];

interface PreviewProps {
  draft: Draft;
  onEdit: (field: keyof Draft, value: string) => void;
  onToggle: () => void;
}

function StatusToggle({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  const option = (value: 'Applied' | 'Saved') => {
    const checked = (value === 'Saved') === saved;
    return (
      <label
        className={`relative z-10 flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-sm text-sm font-medium transition-[color] duration-(--ds-duration-fast) ease-out has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${checked ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
      >
        <input type="radio" name="status" value={value} checked={checked} onChange={onToggle} className="sr-only" />
        {value === 'Applied' ? (
          <span aria-hidden className="size-1.5 rounded-full bg-status-applied-fg" />
        ) : (
          <Bookmark {...ICON} size={14} />
        )}
        {value}
      </label>
    );
  };
  return (
    <div role="radiogroup" aria-label="Status" className="relative grid grid-cols-2 rounded-md border border-border bg-background p-1">
      {/* Thumb: one element slid with translate, so the toggle reads as cause -> effect (§6). */}
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-var(--spacing))] rounded-sm border border-border bg-surface shadow-card transition-[translate] duration-(--ds-duration-base) ease-out ${saved ? 'translate-x-full' : 'translate-x-0'}`}
      />
      {option('Applied')}
      {option('Saved')}
    </div>
  );
}

export function Preview({ draft, onEdit, onToggle }: PreviewProps) {
  const applied = draft.status !== 'Saved';
  // Keep showing the last date while the field collapses, instead of an empty input.
  const lastDate = useRef(draft.date_applied);
  if (draft.date_applied) lastDate.current = draft.date_applied;

  const submitOnModEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <div className="flex animate-fade-in flex-col">
      <StatusToggle saved={!applied} onToggle={onToggle} />

      {TEXT_FIELDS.map(({ field, label, placeholder }) => (
        <div key={field} className="mt-3">
          <FieldRow id={`f-${field}`} label={label}>
            <input
              id={`f-${field}`}
              className={INPUT}
              value={draft[field]}
              placeholder={placeholder}
              title={draft[field] || undefined}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => onEdit(field, e.target.value)}
            />
          </FieldRow>
        </div>
      ))}

      {/* Applied date collapses when the job is only Saved (§6: opacity + grid rows 0fr -> 1fr). */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-(--ds-duration-base) ease-out ${applied ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-clip [overflow-clip-margin:--spacing(1)]" inert={!applied}>
          <div className="pt-3">
            <FieldRow id="f-date" label="Applied on">
              <input
                id="f-date"
                type="date"
                required={applied}
                className={`${INPUT} tabular`}
                value={applied ? draft.date_applied : lastDate.current}
                onChange={(e) => onEdit('date_applied', e.target.value)}
              />
            </FieldRow>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <FieldRow id="f-link" label="Link">
          {/* Text, not type=url: a half-typed address must not block Save with a browser popup. */}
          <input
            id="f-link"
            className={`${INPUT} text-sm`}
            value={draft.link}
            placeholder="Add link"
            title={draft.link || undefined}
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onEdit('link', e.target.value)}
          />
        </FieldRow>
      </div>

      <div className="mt-3">
        <FieldRow id="f-source" label="Source">
          <input
            id="f-source"
            className={INPUT}
            value={draft.source}
            placeholder="Add source"
            title={draft.source || undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onEdit('source', e.target.value)}
          />
        </FieldRow>
      </div>

      <div className="mt-3">
        <FieldRow id="f-notes" label="Notes" align="start">
          <textarea
            id="f-notes"
            rows={2}
            className={`${INPUT} h-auto resize-none py-2`}
            value={draft.notes}
            placeholder="Optional"
            aria-describedby="f-notes-hint"
            onChange={(e) => onEdit('notes', e.target.value)}
            onKeyDown={submitOnModEnter}
          />
        </FieldRow>
        <p id="f-notes-hint" className="sr-only">
          Press Control and Enter to save.
        </p>
      </div>
    </div>
  );
}
