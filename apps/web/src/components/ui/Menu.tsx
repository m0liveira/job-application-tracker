import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ICON } from './icon';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  icon?: LucideIcon;
  tone?: 'danger';
  disabled?: boolean;
}

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  id: string;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'aria-controls': string;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}

export interface MenuProps {
  /** Accessible name of the menu. */
  label: string;
  items: readonly MenuItem[];
  /** Which edge of the trigger the menu lines up with. */
  align?: 'start' | 'end';
  /** Renders the trigger; spread the props onto a button. */
  children: (props: MenuTriggerProps) => ReactNode;
}

const EXIT_MS = 100; // §6: exit faster than the 150 ms enter.

/**
 * A menu button (WAI-ARIA pattern): arrow keys, Home/End, Enter/Space, Esc and Tab;
 * focus returns to the trigger. Scales in from the trigger's corner.
 */
export function Menu({ label, items, align = 'end', children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(0);
  const [side, setSide] = useState<'bottom' | 'top'>('bottom');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const exitTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  const triggerId = `${id}-trigger`;
  const menuId = `${id}-menu`;

  const enabled = items.flatMap((item, i) => (item.disabled ? [] : [i]));

  const show = (index: number) => {
    clearTimeout(exitTimer.current);
    setActive(index);
    setMounted(true);
    setOpen(true);
  };

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(() => setMounted(false), EXIT_MS);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => () => clearTimeout(exitTimer.current), []);

  // Open upwards when there is no room below.
  useLayoutEffect(() => {
    if (!open || !menuRef.current || !triggerRef.current) return;
    const t = triggerRef.current.getBoundingClientRect();
    const h = menuRef.current.offsetHeight;
    setSide(t.bottom + h + 8 > window.innerHeight && t.top - h - 8 > 0 ? 'top' : 'bottom');
  }, [open]);

  useEffect(() => {
    if (open) itemRefs.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, close]);

  const move = (delta: 1 | -1) => {
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(active);
    setActive(enabled[(pos + delta + enabled.length) % enabled.length]!);
  };

  const select = (item: MenuItem) => {
    if (item.disabled) return;
    close(true);
    item.onSelect();
  };

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        break;
      case 'Home':
        e.preventDefault();
        if (enabled.length) setActive(enabled[0]!);
        break;
      case 'End':
        e.preventDefault();
        if (enabled.length) setActive(enabled[enabled.length - 1]!);
        break;
      case 'Escape':
        e.preventDefault();
        close(true);
        break;
      case 'Tab':
        // Let focus move on to the next element after the trigger.
        close(false);
        break;
    }
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show(e.key === 'ArrowDown' ? (enabled[0] ?? 0) : (enabled[enabled.length - 1] ?? 0));
    }
  };

  const position = `${side === 'bottom' ? 'top-full mt-1' : 'bottom-full mb-1'} ${align === 'end' ? 'right-0' : 'left-0'}`;
  const origin = `${side === 'bottom' ? 'origin-top' : 'origin-bottom'}${align === 'end' ? '-right' : '-left'}`;

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      {children({
        ref: triggerRef,
        id: triggerId,
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': menuId,
        onClick: () => (open ? close(true) : show(enabled[0] ?? 0)),
        onKeyDown: onTriggerKeyDown,
      })}
      {mounted && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          aria-hidden={!open || undefined}
          inert={!open}
          onKeyDown={onMenuKeyDown}
          className={`absolute z-50 flex min-w-48 flex-col rounded-lg border border-border bg-surface-raised p-1 shadow-popover transition-[opacity,scale] ease-out ${position} ${origin} ${
            open
              ? 'scale-100 opacity-100 duration-(--ds-duration-fast) starting:scale-96 starting:opacity-0'
              : 'scale-96 opacity-0 duration-(--ds-duration-instant)'
          }`}
        >
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              // No background transition: the highlight follows the arrow keys instantly (§6 rule 5).
              <button
                key={item.label}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={item.disabled || undefined}
                onClick={() => select(item)}
                onPointerMove={() => !item.disabled && active !== i && setActive(i)}
                className={`flex h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2.5 text-left text-base whitespace-nowrap focus-visible:-outline-offset-2 focus-visible:bg-surface-sunken md:h-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${
                  i === active && open ? 'bg-surface-sunken' : ''
                } ${item.tone === 'danger' ? 'text-danger' : 'text-foreground'}`}
              >
                {Icon && <Icon {...ICON} className={item.tone === 'danger' ? '' : 'text-muted-foreground'} />}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
