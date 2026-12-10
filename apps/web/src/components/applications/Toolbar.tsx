import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { STATUSES, type Status } from '@jat/shared';
import type { SortKey } from '../../data/filterRows';
import { ICON } from '../ui/icon';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

const STATUS_OPTIONS = [{ value: 'all', label: 'All statuses' }, ...STATUSES.map((s) => ({ value: s, label: s }))];
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'date_desc', label: 'Newest first' },
  { value: 'date_asc', label: 'Oldest first' },
  { value: 'company', label: 'Company A–Z' },
];

export interface ToolbarProps {
  search: string;
  status: Status | 'all';
  source: string;
  sort: SortKey;
  sources: string[];
  onSearch(value: string): void;
  onStatus(value: Status | 'all'): void;
  onSource(value: string): void;
  onSort(value: SortKey): void;
}

const isTyping = (el: Element | null) => el instanceof HTMLElement && (el.isContentEditable || el.matches('input, textarea, select'));

/** Search (with `/` to focus), status, source and sort (§5 Toolbar). Everything applies instantly (§6 rule 5). */
export function Toolbar({ search, status, source, sort, sources, onSearch, onStatus, onSource, onSort }: ToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (isTyping(document.activeElement) || isTyping(e.target as Element)) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div role="search" aria-label="Filter applications" className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
      <div className="group relative min-w-0 md:flex-1">
        <Input
          ref={searchRef}
          type="search"
          label="Search applications"
          fieldClassName="[&>label]:sr-only"
          placeholder="Search company or role"
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && search) {
              e.preventDefault();
              onSearch('');
            }
          }}
          className="pl-9 lg:pr-9 [&::-webkit-search-cancel-button]:cursor-pointer"
        />
        <Search {...ICON} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
        {!search && (
          <kbd
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-2.5 hidden h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-sm border border-border bg-surface-sunken font-mono text-xs text-muted-foreground group-focus-within:hidden lg:flex"
          >
            /
          </kbd>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 md:flex md:gap-3">
        <Select
          label="Status"
          hideLabel
          options={STATUS_OPTIONS}
          value={status}
          onChange={(e) => onStatus(e.target.value as Status | 'all')}
          fieldClassName="min-w-0 md:w-34 lg:w-38"
        />
        <Select
          label="Source"
          hideLabel
          options={[{ value: 'all', label: 'All sources' }, ...sources.map((s) => ({ value: s, label: s }))]}
          value={source}
          onChange={(e) => onSource(e.target.value)}
          fieldClassName="min-w-0 md:w-34 lg:w-38"
        />
        <Select
          label="Sort"
          hideLabel
          options={SORT_OPTIONS}
          value={sort}
          onChange={(e) => onSort(e.target.value as SortKey)}
          fieldClassName="col-span-2 min-w-0 md:w-34 lg:w-38"
        />
      </div>
    </div>
  );
}
