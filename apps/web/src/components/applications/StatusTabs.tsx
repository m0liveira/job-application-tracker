import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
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

interface Bar {
  x: number;
  width: number;
  visible: boolean;
  /** Slide only for a click: not on first placement, a resize, a count change or the arrow keys (§6 rule 5). */
  animate: boolean;
}

/**
 * All + one tab per status (§5 Status tabs). One underline slides to the clicked tab (translateX +
 * scaleX, 250 ms ease-in-out, like the nav tabs). Arrow keys, Home and End move and select instantly,
 * with one tab stop. Scrolls sideways on narrow screens, keeping the selected tab in view.
 */
export function StatusTabs({ idBase, value, counts, onChange }: StatusTabsProps) {
  const refs = useRef(new Map<StatusTab, HTMLButtonElement>());
  const byKeyboard = useRef(false);
  const [bar, setBar] = useState<Bar>({ x: 0, width: 0, visible: false, animate: false });

  // Read through a ref so `place` stays the same function: effects that only re-measure
  // (counts, resize) then don't re-run on a tab change and cancel its slide.
  const valueRef = useRef(value);
  valueRef.current = value;
  const place = useCallback((animate: boolean) => {
    const el = refs.current.get(valueRef.current);
    setBar((prev) =>
      el ? { x: el.offsetLeft, width: el.offsetWidth, visible: true, animate: animate && prev.visible } : { ...prev, visible: false },
    );
  }, []);

  useLayoutEffect(() => {
    place(!byKeyboard.current);
    byKeyboard.current = false;
    refs.current.get(value)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [place, value]);

  // A count gaining a digit widens its tab: follow without sliding.
  const countKey = Object.values(counts).join();
  useLayoutEffect(() => place(false), [place, countKey]);

  useLayoutEffect(() => {
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    void document.fonts?.ready.then(onResize); // Geist arrives after first paint
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.value === value);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    byKeyboard.current = true;
    const tab = TABS[(next + TABS.length) % TABS.length]!;
    onChange(tab.value);
    refs.current.get(tab.value)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Status"
      onKeyDown={onKeyDown}
      className="relative -mx-4 flex overflow-x-auto border-b border-border px-4 [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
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
              selected ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}{' '}
            <span
              className={`min-w-5 rounded-full px-1.5 text-center text-xs tabular transition-[background-color,color] duration-(--ds-duration-fast) ease-out ${
                selected ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-surface-sunken text-muted-foreground'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
      <span
        aria-hidden
        style={{ transform: `translateX(${bar.x}px) scaleX(${bar.width})` }}
        className={`pointer-events-none absolute bottom-0 left-0 h-0.5 w-px origin-left bg-primary ${bar.visible ? 'opacity-100' : 'opacity-0'} ${
          bar.animate ? 'transition-[transform,opacity] duration-250 ease-in-out' : ''
        }`}
      />
    </div>
  );
}
