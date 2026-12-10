export const SCHEMA_VERSION = 1;
export const SHEET_NAME = 'Applications';

export const STATUSES = ['Saved', 'Applied', 'Screening', 'Interviewing', 'Offer', 'Accepted', 'Rejected', 'Withdrawn'] as const;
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

export function advanceFurthest(current: Status | null, next: Status): Status {
  const nextIdx = PROGRESSION.indexOf(next);
  if (nextIdx === -1) return current ?? 'Applied'; // Rejected/Withdrawn never move it
  if (current === null) return next;
  return nextIdx > PROGRESSION.indexOf(current) ? next : current;
}
