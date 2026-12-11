import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { STATUSES, type Status } from '@jat/shared';

export type StatusTab = Status | 'all';

const TABS: { value: StatusTab; label: string }[] = [{ value: 'all', label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: s }))];

export const statusTabId = (base: string, value: StatusTab) => `${base}-tab-${value}`;

export interface StatusTabsProps {
  /** Prefix for the tab ids; the panel is `${idBase}-panel`. */
  idBase: string;
  value: StatusTab;
  /** Rows per tab after search and source, so each count matches what the tab shows. */
  counts: Record<StatusTab, number>;
  onChange(value: StatusTab): void;
}

/**
 * All + one tab per status (§5 Status tabs). Switching is instant (§6 rule 5): no sliding
 * indicator, only the hover colour eases. Arrow keys, Home and End move and select, with one tab stop.
 * Scrolls sideways on narrow screens, keeping the selected tab in view.
 */
export function StatusTabs({ idBase, value, counts, onChange }: StatusTabsProps) {
  const refs = useRef(new Map<StatusTab, HTMLButtonElement>());

  useLayoutEffect(() => {
    refs.current.get(value)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [value]);

  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.value === value);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = TABS[(next + TABS.length) % TABS.length]!;
    onChange(tab.value);
    refs.current.get(tab.value)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Status"
      onKeyDown={onKeyDown}
      className="-mx-4 flex overflow-x-auto border-b border-border px-4 [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {TABS.map((t) => {
        const selected = t.value === value;
        const count = counts[t.value];
        return (
          <button
            key={t.value}
            ref={(el) => {
              if (el) refs.current.set(t.value, el);
              else refs.current.delete(t.value);
            }}
            type="button"
            role="tab"
            id={statusTabId(idBase, t.value)}
            aria-selected={selected}
            aria-controls={`${idBase}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={`relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-[color] duration-(--ds-duration-fast) ease-out focus-visible:-outline-offset-2 ${
              selected
                ? 'text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}{' '}
            <span
              className={`min-w-5 rounded-full px-1.5 text-center text-xs tabular ${
                selected ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-surface-sunken text-muted-foreground'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
