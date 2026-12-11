import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { LoaderCircle } from 'lucide-react';
import { ICON } from './icon';

/** Press feedback + hover colour, both 150 ms ease-out (§6). */
export const PRESSABLE =
  'cursor-pointer select-none transition-[scale,background-color,color,border-color] duration-(--ds-duration-fast) ease-out active:scale-(--button-press-scale) disabled:pointer-events-none disabled:opacity-50';

/** Grows the hit area to 44 px under 768 px without changing the visual size (§8). */
export const TOUCH_TARGET = 'relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 md:after:hidden';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary: 'border border-border-strong bg-surface text-foreground hover:bg-surface-sunken',
  ghost: 'text-muted-foreground hover:bg-surface-sunken hover:text-foreground',
  danger: 'text-danger hover:bg-danger-soft',
} as const;

const SIZES = {
  default: 'h-(--button-height) px-(--button-padding-x) text-base',
  sm: 'h-(--button-height-sm) px-3 text-sm',
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

/** Button look for links (e.g. a call to action that navigates): same press, hover and size as `Button`. */
export function buttonClass(variant: ButtonVariant = 'secondary', size: keyof typeof SIZES = 'default'): string {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap ${TOUCH_TARGET} ${PRESSABLE} ${VARIANTS[variant]} ${SIZES[size]}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
  loading?: boolean;
  /** Leading icon; the spinner takes its place while loading. */
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'secondary',
  size = 'default',
  loading = false,
  icon,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonClass(variant, size)} ${loading ? 'disabled:opacity-100' : ''} ${className}`}
    >
      {loading ? <LoaderCircle {...ICON} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; also shown as the tooltip. */
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Square, round, icon-only: 36 px, with a 44 px hit area under 768 px (§8 touch targets). */
export const ICON_BUTTON = `relative inline-flex size-9 shrink-0 items-center justify-center rounded-full after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 md:after:hidden ${PRESSABLE} ${VARIANTS.ghost}`;

export function IconButton({ label, className = '', children, ...rest }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={`${ICON_BUTTON} ${className}`}>
      {children}
    </button>
  );
}
