import { PROGRESSION, TERMINAL_STATUSES } from './schema';
import type { Application, Status } from './schema';
import { daysBetween, isoWeekKey, lastNWeekKeys } from './dates';

export interface Stats {
  total: number;
  responded: number;
  responseRate: number | null;
  medianDaysToReply: number | null;
  ghosted: number;
  activeInterviews: number;
  perWeek: { week: string; count: number }[];
  pipeline: { stage: Status; count: number }[];
  rejected: number;
  withdrawn: number;
  bySource: { source: string; total: number; responded: number; rate: number }[];
}

const APPLIED_INDEX = PROGRESSION.indexOf('Applied');
const MIN_SOURCE_COUNT = 3;
const WEEKS = 12;

const isBlank = (s: string | undefined | null): boolean => !s || !s.trim();

/** Index of furthest_status in PROGRESSION; blank or invalid counts as reaching Applied. */
function furthestIndex(row: Application): number {
  return Math.max(PROGRESSION.indexOf(row.furthest_status), APPLIED_INDEX);
}

export function isResponded(row: Application): boolean {
  return (
    !isBlank(row.reply_date) ||
    row.status === 'Rejected' ||
    PROGRESSION.indexOf(row.furthest_status) > APPLIED_INDEX
  );
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeStats(rows: Application[], opts: { today: string; ghostedAfterDays: number }): Stats {
  const active = rows.filter((r) => r.status !== 'Saved');
  const total = active.length;
  const responded = active.filter(isResponded).length;

  const replyDays = active
    .filter((r) => !isBlank(r.date_applied) && !isBlank(r.reply_date))
    .map((r) => daysBetween(r.date_applied, r.reply_date))
    .filter((n) => Number.isFinite(n));

  const ghosted = active.filter(
    (r) =>
      r.status === 'Applied' &&
      isBlank(r.reply_date) &&
      !isBlank(r.date_applied) &&
      daysBetween(r.date_applied, opts.today) > opts.ghostedAfterDays,
  ).length;

  const weekCounts = new Map(lastNWeekKeys(WEEKS, opts.today).map((w) => [w, 0]));
  for (const r of active) {
    if (isBlank(r.date_applied)) continue;
    const key = isoWeekKey(r.date_applied);
    if (weekCounts.has(key)) weekCounts.set(key, weekCounts.get(key)! + 1);
  }

  const pipeline = PROGRESSION.slice(APPLIED_INDEX).map((stage) => {
    const idx = PROGRESSION.indexOf(stage);
    return { stage, count: active.filter((r) => furthestIndex(r) >= idx).length };
  });

  const sources = new Map<string, { total: number; responded: number }>();
  for (const r of active) {
    const e = sources.get(r.source) ?? { total: 0, responded: 0 };
    e.total++;
    if (isResponded(r)) e.responded++;
    sources.set(r.source, e);
  }
  const bySource = [...sources.entries()]
    .filter(([, v]) => v.total >= MIN_SOURCE_COUNT)
    .map(([source, v]) => ({ source, total: v.total, responded: v.responded, rate: v.responded / v.total }))
    .sort((a, b) => b.total - a.total || a.source.localeCompare(b.source));

  return {
    total,
    responded,
    responseRate: total ? responded / total : null,
    medianDaysToReply: median(replyDays),
    ghosted,
    activeInterviews: active.filter((r) => r.status === 'Screening' || r.status === 'Interviewing').length,
    perWeek: [...weekCounts].map(([week, count]) => ({ week, count })),
    pipeline,
    rejected: active.filter((r) => r.status === 'Rejected').length,
    withdrawn: active.filter((r) => r.status === 'Withdrawn').length,
    bySource,
  };
}

export function followUpsDue(rows: Application[], today: string): Application[] {
  return rows
    .filter((r) => !TERMINAL_STATUSES.includes(r.status) && !isBlank(r.follow_up_date) && r.follow_up_date <= today)
    .sort((a, b) => a.follow_up_date.localeCompare(b.follow_up_date));
}

export function awaitingReply(rows: Application[]): Application[] {
  return rows
    .filter((r) => r.status === 'Applied' && isBlank(r.reply_date) && !isBlank(r.date_applied))
    .sort((a, b) => a.date_applied.localeCompare(b.date_applied));
}

export function savedToApply(rows: Application[]): Application[] {
  return rows.filter((r) => r.status === 'Saved').reverse();
}

export function daysWaiting(row: Application, today: string): number {
  return daysBetween(row.date_applied, today);
}
