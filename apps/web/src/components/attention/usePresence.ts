import { useEffect, useRef, useState } from 'react';

export interface Presence<T> {
  key: string;
  item: T;
  /** Gone from `items`; still rendered while its exit animation plays. */
  leaving: boolean;
}

type Ghosts<T> = ReadonlyMap<string, { item: T; index: number }>;

/**
 * Keeps items that just left `items` rendered (at their old place, `leaving: true`) for `exitMs`,
 * so they can animate out. An item that comes back mid-exit (an edit rolled back) is simply
 * present again, and its CSS transition reverses. `exitMs = 0` removes at once.
 */
export function usePresence<T>(items: readonly T[], keyOf: (item: T) => string, exitMs: number): Presence<T>[] {
  const [prevItems, setPrevItems] = useState(items);
  const [ghosts, setGhosts] = useState<Ghosts<T>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Derived during render (not in an effect), so the leaving row is never committed as removed:
  // React keeps the same DOM node and its transition runs from the current state.
  if (items !== prevItems) {
    const keys = new Set(items.map(keyOf));
    const next = new Map(ghosts);
    for (const k of keys) next.delete(k);
    if (exitMs > 0) {
      prevItems.forEach((item, index) => {
        const k = keyOf(item);
        if (!keys.has(k)) next.set(k, { item, index });
      });
    }
    setPrevItems(items);
    setGhosts(next);
  }

  // One removal timer per ghost; a ghost that came back loses its timer.
  useEffect(() => {
    const t = timers.current;
    for (const [k, timer] of t) {
      if (!ghosts.has(k)) {
        clearTimeout(timer);
        t.delete(k);
      }
    }
    for (const k of ghosts.keys()) {
      if (t.has(k)) continue;
      t.set(
        k,
        setTimeout(() => {
          t.delete(k);
          setGhosts((current) => {
            const next = new Map(current);
            next.delete(k);
            return next;
          });
        }, exitMs),
      );
    }
  }, [ghosts, exitMs]);

  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach(clearTimeout);
      t.clear();
    };
  }, []);

  const result: Presence<T>[] = items.map((item) => ({ key: keyOf(item), item, leaving: false }));
  [...ghosts.entries()]
    .sort((a, b) => a[1].index - b[1].index)
    .forEach(([key, { item, index }]) => {
      if (!result.some((r) => r.key === key)) result.splice(Math.min(index, result.length), 0, { key, item, leaving: true });
    });
  return result;
}
