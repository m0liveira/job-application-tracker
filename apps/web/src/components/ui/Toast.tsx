import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { TOUCH_TARGET } from './Button';
import { ICON } from './icon';

export interface ToastOptions {
  message: string;
  /** One action, e.g. Retry. Running it dismisses the toast. */
  action?: { label: string; onClick: () => void };
}

type ShowToast = (options: ToastOptions) => void;

interface ToastItem extends ToastOptions {
  id: number;
  leaving: boolean;
}

const DURATION_MS = 5000;
const EXIT_MS = 200; // §6: exit 200 ms after a 300 ms enter.
const MAX_VISIBLE = 3;
const GAP_PX = 8;

const ToastContext = createContext<ShowToast | null>(null);

/** `const toast = useToast(); toast({ message, action })`. Needs a ToastProvider above. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const [paused, setPaused] = useState(false);
  const nextId = useRef(1);
  const sectionRef = useRef<HTMLElement>(null);
  const hovered = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setToasts((list) => list.filter((t) => t.id !== id));
      setHeights(({ [id]: _, ...rest }) => rest);
    }, EXIT_MS);
    timers.current.add(timer);
  }, []);

  // A focused toast that leaves (keyboard Dismiss or Retry) never fires blur: resume unless the
  // pointer or focus is still inside the stack.
  useEffect(() => {
    if (!hovered.current && !sectionRef.current?.contains(document.activeElement)) setPaused(false);
  }, [toasts]);

  const show = useCallback<ShowToast>((options) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { ...options, id, leaving: false }].slice(-MAX_VISIBLE));
  }, []);

  const onHeight = useCallback((id: number, h: number) => {
    setHeights((prev) => (prev[id] === h ? prev : { ...prev, [id]: h }));
  }, []);

  // Newest at the bottom; older ones sit above it, offset with transform (§6: stacked toasts shift with transform).
  const offsets = useMemo(() => {
    const result: Record<number, number> = {};
    let y = 0;
    for (let i = toasts.length - 1; i >= 0; i--) {
      const t = toasts[i]!;
      result[t.id] = y;
      if (!t.leaving) y += (heights[t.id] ?? 0) + GAP_PX;
    }
    return result;
  }, [toasts, heights]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <section
        ref={sectionRef}
        aria-label="Notifications"
        onMouseEnter={() => {
          hovered.current = true;
          setPaused(true);
        }}
        onMouseLeave={() => {
          hovered.current = false;
          setPaused(false);
        }}
        onFocus={() => setPaused(true)}
        onBlur={(e) => {
          if (!hovered.current && !e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
        }}
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto max-w-90 sm:right-6 sm:bottom-6 sm:left-auto sm:mx-0 sm:w-90"
      >
        <ol aria-live="polite" className="relative">
          {toasts.map((t) => (
            <Toast
              key={t.id}
              item={t}
              offset={offsets[t.id] ?? 0}
              paused={paused}
              onDismiss={dismiss}
              onHeight={onHeight}
            />
          ))}
        </ol>
      </section>
    </ToastContext.Provider>
  );
}

interface ToastProps {
  item: ToastItem;
  offset: number;
  paused: boolean;
  onDismiss: (id: number) => void;
  onHeight: (id: number, h: number) => void;
}

function Toast({ item, offset, paused, onDismiss, onHeight }: ToastProps) {
  const ref = useRef<HTMLLIElement>(null);
  const remaining = useRef(DURATION_MS);
  const { id, leaving, message, action } = item;

  useLayoutEffect(() => {
    if (ref.current) onHeight(id, ref.current.offsetHeight);
  }, [id, message, onHeight]);

  // Auto-dismiss, paused while the stack is hovered or focused; resumes with the time left.
  useEffect(() => {
    if (paused || leaving) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, leaving, id, onDismiss]);

  return (
    <li
      ref={ref}
      style={{ transform: `translateY(-${offset}px)` }}
      className={`pointer-events-auto absolute inset-x-0 bottom-0 flex items-center gap-3 rounded-lg border border-border bg-surface-raised py-2 pr-2 pl-4 shadow-popover transition-[transform,translate,opacity] ease-drawer ${
        leaving
          ? 'translate-y-4 opacity-0 duration-(--ds-duration-base)'
          : 'translate-y-0 opacity-100 duration-(--ds-duration-slow) starting:translate-y-4 starting:opacity-0'
      }`}
      inert={leaving}
    >
      <p className="min-w-0 flex-1 py-1 text-sm text-pretty text-foreground">{message}</p>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onDismiss(id);
          }}
          className={`${TOUCH_TARGET} h-(--button-height-sm) shrink-0 cursor-pointer rounded-md px-2.5 text-sm font-medium text-primary transition-[background-color,scale] duration-(--ds-duration-fast) ease-out hover:bg-surface-sunken active:scale-(--button-press-scale)`}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss notification"
        title="Dismiss"
        onClick={() => onDismiss(id)}
        className={`${TOUCH_TARGET} inline-flex size-(--button-height-sm) shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,scale] duration-(--ds-duration-fast) ease-out hover:bg-surface-sunken hover:text-foreground active:scale-(--button-press-scale)`}
      >
        <X {...ICON} />
      </button>
    </li>
  );
}
