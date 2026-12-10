import { Diamond, Settings } from 'lucide-react';
import { ICON, IconButton } from './ui';

interface HeaderProps {
  title: string;
  source?: string;
  onSettings?: () => void;
}

export function Header({ title, source, onSettings }: HeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border pr-2 pl-4">
      <Diamond {...ICON} fill="currentColor" className="shrink-0 text-primary" />
      <h1 className="truncate text-md font-semibold tracking-tight">{title}</h1>
      <div className="ml-auto flex min-w-0 items-center gap-1">
        {source && (
          <span
            title={source}
            className="inline-flex h-(--badge-height) max-w-40 items-center truncate rounded-full border border-border bg-background px-(--badge-padding-x) text-xs font-medium text-muted-foreground"
          >
            <span className="truncate">{source}</span>
          </span>
        )}
        {onSettings && (
          <IconButton label="Change web app URL" onClick={onSettings}>
            <Settings {...ICON} />
          </IconButton>
        )}
      </div>
    </header>
  );
}
