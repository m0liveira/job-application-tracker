import { THEME_PREFS, useTheme } from '../../theme';
import { THEME_META } from '../ThemeSegmented';
import { IconButton } from '../ui/Button';
import { ICON } from '../ui/icon';

/** Cycles Light → Dark → System. The label names the current mode. */
export function ThemeToggle() {
  const [pref, setPref] = useTheme();
  const { label, Icon } = THEME_META[pref];
  const next = THEME_PREFS[(THEME_PREFS.indexOf(pref) + 1) % THEME_PREFS.length]!;
  return (
    <IconButton label={`Theme: ${label}`} title={`Theme: ${label}. Switch to ${THEME_META[next].label.toLowerCase()}.`} onClick={() => setPref(next)}>
      <Icon {...ICON} />
    </IconButton>
  );
}
