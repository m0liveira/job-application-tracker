import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Reveal-on-scroll for a home section (`reveal` utility in styles.css). A section already on
 * screen at mount is left alone (the hero entrance covers the first view); one below the fold
 * starts hidden and rises in the first time it scrolls into view, then is never hidden again.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [hidden, setHidden] = useState(false);

  // Layout effect: hide before the first paint, so a section never flashes visible, then hidden.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setHidden(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHidden(false);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return { ref, 'data-reveal': hidden ? 'hidden' : undefined } as const;
}

/** Jumps to a home section: smooth unless reduced motion, then moves focus to its heading. */
export function jumpTo(id: string, reduced: boolean): void {
  const heading = document.getElementById(id);
  if (!heading) return;
  heading.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  heading.focus({ preventScroll: true });
}
