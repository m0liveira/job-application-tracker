import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';

const TABS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/applications', label: 'Applications' },
] as const;

interface Bar {
  x: number;
  width: number;
  visible: boolean;
  /** False for the first placement and after resizes, so the bar only slides between tabs. */
  animate: boolean;
}

/** Text tabs with one underline element that slides between them (§6: translateX + scaleX, 250 ms ease-in-out). */
export function NavTabs() {
  const { pathname } = useLocation();
  const labels = useRef<Record<string, HTMLSpanElement | null>>({});
  const [bar, setBar] = useState<Bar>({ x: 0, width: 0, visible: false, animate: false });

  const place = useCallback(
    (animate: boolean) => {
      const el = labels.current[pathname];
      setBar((prev) =>
        el
          ? { x: el.offsetLeft, width: el.offsetWidth, visible: true, animate: animate && prev.visible }
          : { ...prev, visible: false, animate: false },
      );
    },
    [pathname],
  );

  useLayoutEffect(() => place(true), [place]);

  useLayoutEffect(() => {
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    // Geist arrives after first paint; re-measure once it has.
    void document.fonts?.ready.then(onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  return (
    <nav aria-label="Main" className="relative flex h-full items-stretch">
      {TABS.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            `flex items-center px-1.5 text-base font-medium transition-[color] duration-(--ds-duration-fast) ease-out focus-visible:-outline-offset-2 sm:px-3 ${
              isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`
          }
        >
          <span
            ref={(el) => {
              labels.current[to] = el;
            }}
          >
            {label}
          </span>
        </NavLink>
      ))}
      <span
        aria-hidden
        style={{ transform: `translateX(${bar.x}px) scaleX(${bar.width})` }}
        className={`absolute bottom-0 left-0 h-0.5 w-px origin-left bg-primary ${bar.visible ? 'opacity-100' : 'opacity-0'} ${
          bar.animate ? 'transition-[transform,opacity] duration-250 ease-in-out' : ''
        }`}
      />
    </nav>
  );
}
