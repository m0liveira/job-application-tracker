import { List } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

/** Placeholder until the applications list lands (Task 14). */
export function Applications() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Applications</h1>
      <Card>
        <EmptyState
          icon={List}
          title="Your applications will be listed here"
          description="Search, filter and update every application in your sheet."
        />
      </Card>
    </div>
  );
}
