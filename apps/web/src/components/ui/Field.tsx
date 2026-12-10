import type { ReactNode } from 'react';

/** Shared look of text inputs and selects (§5): 36 px, border-strong, radius md, global focus ring. */
export function controlClass({ sunken = false, invalid = false } = {}) {
  // Under 768 px: 44 px tall (touch target, §8) and 16 px text so iOS doesn't zoom on focus.
  return `h-11 min-w-0 rounded-md border px-(--input-padding-x) text-md text-foreground md:h-(--input-height) md:text-base placeholder:text-subtle-foreground transition-[border-color] duration-(--ds-duration-fast) ease-out disabled:cursor-not-allowed disabled:opacity-50 ${sunken ? 'bg-surface-sunken' : 'bg-surface'} ${invalid ? 'border-danger' : 'border-border-strong hover:border-subtle-foreground'}`;
}

export interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}

export const hintId = (id: string) => `${id}-hint`;
export const errorId = (id: string) => `${id}-error`;

/** Label above, control, then the error (or a hint) below, wired with aria-describedby by the control. */
export function Field({ id, label, hint, error, className = '', children }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId(id)} className="text-xs text-pretty text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId(id)} className="text-xs text-pretty text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function describedBy(id: string, { hint, error }: { hint?: ReactNode; error?: ReactNode }) {
  if (error) return errorId(id);
  if (hint) return hintId(id);
  return undefined;
}
