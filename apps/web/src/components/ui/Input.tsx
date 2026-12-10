import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { controlClass, describedBy, Field } from './Field';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Use inside cards (§5: bg-surface-sunken). */
  sunken?: boolean;
  /** Text after the control, e.g. a unit ("days"). */
  suffix?: ReactNode;
  ref?: Ref<HTMLInputElement>;
  fieldClassName?: string;
  /** Width of the control itself (default full width). */
  inputWidth?: string;
}

export function Input({ label, hint, error, sunken, suffix, id, className = '', fieldClassName, inputWidth = 'w-full', ref, ...rest }: InputProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const control = (
    <input
      ref={ref}
      id={inputId}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(inputId, { hint, error })}
      {...rest}
      className={`${controlClass({ sunken, invalid: !!error })} ${inputWidth} ${className}`}
    />
  );
  return (
    <Field id={inputId} label={label} hint={hint} error={error} className={fieldClassName}>
      {suffix ? (
        <div className="flex items-center gap-2">
          {control}
          <span className="shrink-0 text-sm text-muted-foreground">{suffix}</span>
        </div>
      ) : (
        control
      )}
    </Field>
  );
}
