import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_QUERY).matches;
}

/** Live `prefers-reduced-motion: reduce`. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(REDUCED_QUERY);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Long enough for the section stagger (6 × 40 ms + 200 ms) and the 600 ms count-up to finish. */
const REVEAL_MS = 700;

/**
 * True for the one reveal after this mount's first load settles (§6 "First dashboard load"):
 * only when `initialLoad` was seen true and then flips to false. A later Refresh, or a mount
 * with data already loaded, never reveals. Drops back to false once the entrance is over, so
 * charts stop animating on later data changes.
 */
export function useFirstReveal(initialLoad: boolean): boolean {
  const sawLoading = useRef(initialLoad);
  const done = useRef(false);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    if (initialLoad) sawLoading.current = true;
    else if (sawLoading.current && !done.current) {
      done.current = true;
      setRevealing(true);
    }
  }, [initialLoad]);

  useEffect(() => {
    if (!revealing) return;
    const timer = setTimeout(() => setRevealing(false), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [revealing]);

  // Also true on the very render where the load lands, before the effect runs.
  return revealing || (sawLoading.current && !done.current && !initialLoad);
}

type Easing = (t: number) => number;

/** Solves a CSS cubic-bezier(x1, y1, x2, y2) for y at progress t. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const bez = (a: number, b: number, u: number) => 3 * a * u * (1 - u) ** 2 + 3 * b * u ** 2 * (1 - u) + u ** 3;
  return (t) => {
    let lo = 0;
    let hi = 1;
    let u = t;
    for (let i = 0; i < 20; i++) {
      u = (lo + hi) / 2;
      if (bez(x1, x2, u) < t) lo = u;
      else hi = u;
    }
    return bez(y1, y2, u);
  };
}

/** The `--ds-ease-out` token as a JS easing function (for the stat count-up, which CSS can't do). */
export function tokenEasing(name = '--ds-ease-out'): Easing {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  const nums = raw.match(/-?[\d.]+/g)?.map(Number);
  return nums?.length === 4 ? cubicBezier(nums[0]!, nums[1]!, nums[2]!, nums[3]!) : (t) => 1 - (1 - t) ** 3;
}

const COUNT_UP_MS = 600;

/** Counts from 0 up to `target` over 600 ms with the ease-out token when `active` turns on; otherwise `target`. */
export function useCountUp(target: number, active: boolean): number {
  const [value, setValue] = useState<number | null>(null);
  const targetRef = useRef(target);
  targetRef.current = target;

  // Layout effect: start from 0 before the first paint, so the final value never flashes first.
  useLayoutEffect(() => {
    if (!active || typeof requestAnimationFrame !== 'function') return;
    const ease = tokenEasing();
    const start = performance.now();
    setValue(0);
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      setValue(t < 1 ? targetRef.current * ease(t) : null);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setValue(null);
    };
  }, [active]);

  return value ?? target;
}
