import { useId, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { controlClass, describedBy, Field } from './Field';
import { ICON } from './icon';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: ReactNode;
  options: readonly SelectOption[];
  hint?: ReactNode;
  error?: ReactNode;
  sunken?: boolean;
  /** Keeps the label for screen readers only (toolbars). */
  hideLabel?: boolean;
  ref?: Ref<HTMLSelectElement>;
  fieldClassName?: string;
}

/** A native select (keyboard and mobile pickers for free) styled like Input, with a chevron. */
export function Select({ label, options, hint, error, sunken, hideLabel, id, className = '', fieldClassName, ref, ...rest }: SelectProps) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <Field
      id={selectId}
      label={hideLabel ? <span className="sr-only">{label}</span> : label}
      hint={hint}
      error={error}
      className={`${hideLabel ? '[&>label]:sr-only' : ''} ${fieldClassName ?? ''}`}
    >
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(selectId, { hint, error })}
          {...rest}
          className={`${controlClass({ sunken, invalid: !!error })} w-full cursor-pointer appearance-none pr-9 ${className}`}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown {...ICON} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground" />
      </div>
    </Field>
  );
}
