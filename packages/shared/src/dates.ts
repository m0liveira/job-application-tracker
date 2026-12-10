const DAY_MS = 86_400_000;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function parseUTC(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUTC(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Local-time date as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True only for a real calendar date written as YYYY-MM-DD (what the sheet stores). */
export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return formatUTC(parseUTC(s)) === s;
}

/** Whole days from one ISO date to another (UTC midnight, so DST-safe). 0 if either is not an ISO date. */
export function daysBetween(fromISO: string, toISO: string): number {
  if (!isISODate(fromISO) || !isISODate(toISO)) return 0;
  return Math.round((parseUTC(toISO).getTime() - parseUTC(fromISO).getTime()) / DAY_MS);
}

/** ISO 8601 week key such as '2026-W50'. */
export function isoWeekKey(iso: string): string {
  const date = parseUTC(iso);
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum); // Thursday of this week
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / DAY_MS + 1) / 7);
  return `${year}-W${pad(week)}`;
}

/** Last n ISO week keys, oldest first, ending with the current week. */
export function lastNWeekKeys(n: number, todayIso: string): string[] {
  const start = parseUTC(todayIso);
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(start.getTime() - i * 7 * DAY_MS);
    keys.push(isoWeekKey(formatUTC(d)));
  }
  return keys;
}
