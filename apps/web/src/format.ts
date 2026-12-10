import { todayISO } from '@jat/shared';

// UTC on both sides: an ISO date is a calendar day, not an instant (no time-zone drift).
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** A sheet date for the UI (§7): "2 Dec" this year, "2 Dec 2025" otherwise, "—" when blank. */
export function formatDay(iso: string, today: string = todayISO()): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (iso.slice(0, 4) === today.slice(0, 4) ? DAY_MONTH : DAY_MONTH_YEAR).format(date);
}
