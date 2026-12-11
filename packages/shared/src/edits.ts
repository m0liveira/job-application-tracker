import { advanceFurthest, type Application, type EditableField, type Status } from './schema';

export type EditAction =
  | { kind: 'replyReceived' }
  | { kind: 'markApplied' }
  | { kind: 'setStatus'; status: Status }
  | { kind: 'setFollowUp'; date: string }
  | { kind: 'setText'; field: 'interview_stage' | 'notes'; value: string };

type Changes = Partial<Pick<Application, EditableField>>;

const NO_REPLY_STATUSES: readonly Status[] = ['Saved', 'Applied', 'Withdrawn', 'Ghosted'];

// Pure: turns a user action on a row into the field changes to persist.
export function planEdit(row: Application, action: EditAction, today: string): Changes {
  switch (action.kind) {
    case 'replyReceived':
      return row.reply_date ? {} : { reply_date: today };
    case 'markApplied':
      if (row.status !== 'Saved') throw new Error('Only Saved applications can be marked as applied');
      return { status: 'Applied', date_applied: today };
    case 'setStatus': {
      const needsReply = !NO_REPLY_STATUSES.includes(action.status) && !row.reply_date;
      return needsReply ? { status: action.status, reply_date: today } : { status: action.status };
    }
    case 'setFollowUp':
      return { follow_up_date: action.date };
    case 'setText':
      return { [action.field]: action.value } as Changes;
  }
}

// Optimistic UI: returns a new row with changes merged and furthest_status recomputed.
export function applyLocally(row: Application, changes: Partial<Application>): Application {
  const next: Application = { ...row, ...changes };
  if (changes.status !== undefined) {
    next.furthest_status = advanceFurthest(row.furthest_status, changes.status);
  }
  return next;
}
