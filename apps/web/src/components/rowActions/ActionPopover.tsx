import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface ActionPopoverProps {
  title: string;
  /** Closes; `returnFocus` sends focus back to the row's ⋯ trigger (Esc, Save, Cancel). */
  onClose: (returnFocus: boolean) => void;
  children: ReactNode;
}

/**
 * A small non-modal dialog under the row's ⋯ trigger (§5 RowActions): surface-raised, radius lg,
 * scales in from the trigger's corner (§6 Menu / popover, 150 ms). Focus moves to the first
 * control; Esc closes and returns focus; a click outside closes.
 */
export function ActionPopover({ title, onClose, children }: ActionPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'bottom' | 'top'>('bottom');
  const titleId = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    const anchor = el?.parentElement;
    if (!el || !anchor) return;
    const t = anchor.getBoundingClientRect();
    const h = el.offsetHeight;
    setSide(t.bottom + h + 8 > window.innerHeight && t.top - h - 8 > 0 ? 'top' : 'bottom');
    el.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) onClose(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        // Tabbing out of the popover closes it; focus stays where the user sent it.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) onClose(false);
      }}
      className={`absolute right-0 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface-raised p-3 text-left shadow-popover transition-[opacity,scale] duration-(--ds-duration-fast) ease-out starting:scale-96 starting:opacity-0 ${
        side === 'bottom' ? 'top-full mt-1 origin-top-right' : 'bottom-full mb-1 origin-bottom-right'
      }`}
    >
      <h3 id={titleId} className="mb-2 px-1 text-sm font-semibold tracking-tight">{title}</h3>
      {children}
    </div>
  );
}
