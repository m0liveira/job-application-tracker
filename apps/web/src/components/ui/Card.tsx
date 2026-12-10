import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  /** Shown after the title in muted tabular figures, e.g. "Follow-ups due (2)". */
  count?: number;
  /** Right side of the title row. */
  action?: ReactNode;
  /** Lift on hover: only for cards that are themselves clickable (§6). */
  hoverable?: boolean;
  /** Heading level for the title. */
  as?: 'h2' | 'h3';
}

export function Card({ title, count, action, hoverable, as: Heading = 'h2', className = '', children, ...rest }: CardProps) {
  return (
    <section
      {...rest}
      className={`rounded-lg border border-border bg-surface p-(--card-padding) shadow-card ${hoverable ? 'transition-[box-shadow,translate] duration-(--ds-duration-base) ease-out hover:-translate-y-px hover:shadow-card-hover' : ''} ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex min-h-(--button-height-sm) items-center justify-between gap-3">
          {title && (
            <Heading className="text-md font-semibold tracking-tight">
              {title}
              {count !== undefined && <span className="ml-1.5 font-normal text-muted-foreground tabular">({count})</span>}
            </Heading>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
