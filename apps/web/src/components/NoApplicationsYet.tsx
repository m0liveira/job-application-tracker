import { Puzzle } from 'lucide-react';
import { EmptyState } from './ui/EmptyState';

/** Zero rows in the sheet: points to the browser extension (dashboard and applications list). */
export function NoApplicationsYet() {
  return (
    <EmptyState
      icon={Puzzle}
      title="Save your first application with the browser extension"
      description="Open a job posting, click the Job Tracker extension and save it. It lands in your sheet and shows up here."
    />
  );
}
