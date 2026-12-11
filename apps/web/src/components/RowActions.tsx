import { useCallback, useRef, useState } from 'react';
import { ArrowRightLeft, CalendarClock, Ellipsis, MailCheck, NotebookPen, PanelTopOpen, Send } from 'lucide-react';
import type { Application, EditAction } from '@jat/shared';
import { IconButton } from './ui/Button';
import { ICON } from './ui/icon';
import { Menu, type MenuItem } from './ui/Menu';
import { canEdit } from '../data/useApplications';
import { useOpenDetails } from './details/detailsContext';
import { ActionPopover } from './rowActions/ActionPopover';
import { FollowUpPanel, ReplyPanel, StageNotesPanel, StatusPanel, type PanelProps } from './rowActions/Panels';

export interface RowActionsProps {
  row: Application;
  onEdit(action: EditAction): void;
}

const PANELS = {
  reply: { title: 'Reply received — new status?', Panel: ReplyPanel },
  status: { title: 'Change status', Panel: StatusPanel },
  followUp: { title: 'Set follow-up', Panel: FollowUpPanel },
  text: { title: 'Edit stage & notes', Panel: StageNotesPanel },
} satisfies Record<string, { title: string; Panel: (p: PanelProps) => unknown }>;

type PanelKey = keyof typeof PANELS;

/** The ⋯ menu on a row (§5 RowActions). Panels open as a small popover under the trigger. Reused by Task 14. */
export function RowActions({ row, onEdit }: RowActionsProps) {
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const name = row.company || 'untitled application';
  const openDetails = useOpenDetails();

  const close = useCallback((returnFocus: boolean) => {
    setPanel(null);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const items: MenuItem[] = [
    // The keyboard and screen reader way in to the details (a click anywhere on the row works too).
    ...(openDetails ? [{ label: 'View details', icon: PanelTopOpen, onSelect: () => openDetails(row.id) }] : []),
    {
      label: 'Reply received…',
      icon: MailCheck,
      disabled: !!row.reply_date || row.status === 'Saved',
      onSelect: () => setPanel('reply'),
    },
    { label: 'Change status…', icon: ArrowRightLeft, onSelect: () => setPanel('status') },
    { label: 'Set follow-up…', icon: CalendarClock, onSelect: () => setPanel('followUp') },
    { label: 'Edit stage & notes…', icon: NotebookPen, onSelect: () => setPanel('text') },
    ...(row.status === 'Saved' ? [{ label: 'Mark as applied', icon: Send, onSelect: () => onEdit({ kind: 'markApplied' }) }] : []),
  ];

  const open = panel && PANELS[panel];

  if (!canEdit(row)) {
    // A row typed or pasted in the sheet has no id of its own yet: editing it could hit another row.
    return (
      <IconButton label={`Actions for ${name} unavailable until you refresh`} disabled>
        <Ellipsis {...ICON} />
      </IconButton>
    );
  }

  return (
    <div className="relative inline-flex">
      <Menu label={`Actions for ${name}`} items={items}>
        {({ ref, ...props }) => (
          <IconButton
            {...props}
            label={`Actions for ${name}`}
            ref={(el) => {
              triggerRef.current = el;
              if (typeof ref === 'function') ref(el);
              else if (ref) ref.current = el;
            }}
          >
            <Ellipsis {...ICON} />
          </IconButton>
        )}
      </Menu>
      {open && (
        <ActionPopover title={open.title} onClose={close}>
          <open.Panel row={row} onEdit={onEdit} done={() => close(true)} />
        </ActionPopover>
      )}
    </div>
  );
}
