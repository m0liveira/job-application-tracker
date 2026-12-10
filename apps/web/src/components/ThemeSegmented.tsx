import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { THEME_PREFS, useTheme, type ThemePref } from '../theme';
import { ICON } from './ui/icon';

export const THEME_META: Record<ThemePref, { label: string; Icon: LucideIcon }> = {
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
  system: { label: 'System', Icon: Monitor },
};

// Static class names for the thumb position (one per option).
const THUMB_POSITION = ['translate-x-0', 'translate-x-full', 'translate-x-[200%]'] as const;

/** Light / Dark / System as a segmented radio group; the thumb slides with translate (§6). */
export function ThemeSegmented() {
  const [pref, setPref] = useTheme();
  const index = THEME_PREFS.indexOf(pref);
  return (
    <div role="radiogroup" aria-label="Theme" className="relative grid w-full max-w-sm grid-cols-3 rounded-md border border-border bg-surface-sunken p-1">
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-sm border border-border bg-surface shadow-card transition-[translate] duration-(--ds-duration-base) ease-out ${THUMB_POSITION[index]}`}
      />
      {THEME_PREFS.map((value) => {
        const { label, Icon } = THEME_META[value];
        const checked = value === pref;
        return (
          <label
            key={value}
            className={`relative z-10 flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm text-sm font-medium transition-[color] duration-(--ds-duration-fast) ease-out has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring md:h-8 ${
              checked ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <input type="radio" name="theme" value={value} checked={checked} onChange={() => setPref(value)} className="sr-only" />
            <Icon {...ICON} />
            {label}
          </label>
        );
      })}
    </div>
  );
}
