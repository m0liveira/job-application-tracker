/** 2: adds the Ghosted status. */
export const SCHEMA_VERSION = 2;
export const SHEET_NAME = 'Applications';

export const STATUSES = ['Saved', 'Applied', 'Screening', 'Interviewing', 'Offer', 'Accepted', 'Rejected', 'Withdrawn', 'Ghosted'] as const;
export type Status = (typeof STATUSES)[number];

export const TERMINAL_STATUSES: readonly Status[] = ['Accepted', 'Rejected', 'Withdrawn'];
export const PROGRESSION: readonly Status[] = ['Saved', 'Applied', 'Screening', 'Interviewing', 'Offer', 'Accepted'];

export interface Application {
  id: string;
  company: string;
  role: string;
  link: string;
  source: string;
  location: string;
  salary_range: string;
  date_applied: string;
  status: Status;
  interview_stage: string;
  follow_up_date: string;
  reply_date: string;
  notes: string;
  furthest_status: Status;
}

export type NewApplication = Omit<Application, 'id' | 'furthest_status'>;

export const COLUMNS: readonly (keyof Application)[] = [
  'id', 'company', 'role', 'link', 'source', 'location', 'salary_range',
  'date_applied', 'status', 'interview_stage', 'follow_up_date', 'reply_date',
  'notes', 'furthest_status',
];

export const EDITABLE_FIELDS = ['status', 'interview_stage', 'follow_up_date', 'reply_date', 'notes', 'date_applied'] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];

export function parseStatus(raw: string): Status | null {
  const key = raw.trim().toLowerCase();
  return STATUSES.find((s) => s.toLowerCase() === key) ?? null;
}

/**
 * How far a status got. Ghosted sits just past Applied, outside PROGRESSION: it replaces
 * Applied, and any real progress (Screening on) replaces it. Rejected/Withdrawn are -1.
 */
function rank(status: Status): number {
  return status === 'Ghosted' ? PROGRESSION.indexOf('Applied') + 0.5 : PROGRESSION.indexOf(status);
}

export function advanceFurthest(current: Status | null, next: Status): Status {
  const nextRank = rank(next);
  if (nextRank === -1) return current ?? 'Applied'; // Rejected/Withdrawn never move it
  if (current === null) return next;
  return nextRank > rank(current) ? next : current;
}
