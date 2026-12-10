import { LayoutDashboard } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

/** Placeholder until the dashboard lands (Task 13). */
export function Dashboard() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
      <Card>
        <EmptyState
          icon={LayoutDashboard}
          title="Your dashboard is on its way"
          description="Follow-ups, stats and charts from your sheet will show up here."
        />
      </Card>
    </div>
  );
}
