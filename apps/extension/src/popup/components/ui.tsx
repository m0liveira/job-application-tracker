import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

export const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

const PRESS =
  'transition-[scale,background-color,color,border-color] duration-(--ds-duration-fast) ease-out active:scale-(--button-press-scale)';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary: 'border border-border-strong bg-surface text-foreground hover:bg-surface-sunken',
  ghost: 'text-muted-foreground hover:bg-surface-sunken hover:text-foreground',
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'secondary', loading = false, icon, className = '', children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex h-(--button-height) shrink-0 cursor-pointer select-none items-center justify-center gap-2 rounded-md px-(--button-padding-x) text-base font-medium whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 ${PRESS} ${VARIANTS[variant]} ${loading ? 'disabled:opacity-100' : ''} ${className}`}
    >
      {loading ? <LoaderCircle {...ICON} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full ${PRESS} ${VARIANTS.ghost} ${className}`}
    >
      {children}
    </button>
  );
}

export const INPUT =
  'h-(--input-height) w-full min-w-0 rounded-md border border-border-strong bg-surface px-(--input-padding-x) text-base text-foreground placeholder:text-subtle-foreground';

/** A form row: label on the left, control on the right (popup sketch, design-system §4). */
export function FieldRow({ id, label, children, align = 'center' }: { id: string; label: string; children: ReactNode; align?: 'center' | 'start' }) {
  return (
    <div className={`grid grid-cols-[--spacing(20)_minmax(0,1fr)] gap-x-3 ${align === 'start' ? 'items-start' : 'items-center'}`}>
      <label htmlFor={id} className={`text-sm font-medium text-muted-foreground ${align === 'start' ? 'pt-2' : ''}`}>
        {label}
      </label>
      {children}
    </div>
  );
}
